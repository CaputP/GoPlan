import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:crypto/crypto.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../../core/network/api_client.dart';
import '../../core/network/network_providers.dart';
import 'auth_api.dart';
import 'google_identity_source.dart';
import 'session_storage.dart';
import '../verification/verification_api.dart';

enum AuthPhase { checking, signedOut, signedIn, restoreUnavailable }

enum AuthNotice {
  googleUnavailable('El acceso con Google está pendiente de validación.'),
  invalidGoogleCredential(
    'Google no confirmó el acceso. Intenta iniciar sesión de nuevo.',
  ),
  expired('La sesión venció. Vuelve a iniciar sesión.'),
  accountUnavailable('La cuenta no está disponible.'),
  rateLimited('Demasiados intentos. Espera antes de reintentar.'),
  network('No se pudo comprobar el acceso. Revisa tu conexión y reintenta.'),
  invalidResponse('No se pudo verificar la respuesta del servicio.'),
  storage('No se pudo acceder al almacenamiento seguro.'),
  logoutUnconfirmed('Sesión local cerrada. No se confirmó el cierre remoto.');

  const AuthNotice(this.message);

  final String message;
}

class AuthState {
  const AuthState.checking() : this._(AuthPhase.checking);
  const AuthState.signedOut([AuthNotice? notice])
    : this._(AuthPhase.signedOut, notice: notice);
  const AuthState.signedIn(AuthUser user)
    : this._(AuthPhase.signedIn, user: user);
  const AuthState.restoreUnavailable(AuthNotice notice)
    : this._(AuthPhase.restoreUnavailable, notice: notice);

  const AuthState._(this.phase, {this.user, this.notice});

  final AuthPhase phase;
  final AuthUser? user;
  final AuthNotice? notice;
}

final authApiProvider = Provider<AuthApi>(
  (ref) => DioAuthApi(
    ref.watch(dioProvider),
    ref.watch(appConfigProvider).apiBaseUrl,
  ),
);

final profileApiProvider = Provider<ProfileApi>(
  (ref) => DioAuthApi(
    ref.watch(dioProvider),
    ref.watch(appConfigProvider).apiBaseUrl,
  ),
);

final verificationApiProvider = Provider<VerificationApi>(
  (ref) => DioAuthApi(
    ref.watch(dioProvider),
    ref.watch(appConfigProvider).apiBaseUrl,
  ),
);

final sessionStorageProvider = Provider<SessionStorage>(
  (ref) => const SecureSessionStorage(
    FlutterSecureStorage(
      aOptions: AndroidOptions(storageNamespace: 'goplan_auth_session'),
      iOptions: IOSOptions(
        accessibility: KeychainAccessibility.unlocked_this_device,
      ),
      mOptions: MacOsOptions(
        accessibility: KeychainAccessibility.unlocked_this_device,
      ),
    ),
  ),
);

final googleIdentitySourceProvider = Provider<GoogleIdentitySource>(
  (ref) => GoogleIdentitySource.fromConfig(ref.watch(appConfigProvider)),
);

final authProvider = NotifierProvider<AuthController, AuthState>(
  AuthController.new,
);

class AuthController extends Notifier<AuthState> {
  bool _busy = false;
  int _sessionGeneration = 0;
  Timer? _exchangeCooldown;
  Timer? _restoreCooldown;

  @override
  AuthState build() {
    ref.onDispose(() {
      _exchangeCooldown?.cancel();
      _restoreCooldown?.cancel();
    });
    unawaited(
      Future<void>.microtask(() async {
        if (ref.mounted) await restore();
      }),
    );
    return const AuthState.checking();
  }

  String get _backend => ref.read(appConfigProvider).apiBaseUrl.toString();

  Future<void> restore() async {
    if (_restoreCooldown?.isActive ?? false) return;
    await _run(() async {
      final storage = ref.read(sessionStorageProvider);
      final api = ref.read(authApiProvider);
      final backend = _backend;
      try {
        final stored = await storage.read();
        if (stored == null) return const AuthState.signedOut();
        if (stored.backend != backend ||
            !sessionTokenPattern.hasMatch(stored.token)) {
          await storage.clear();
          return const AuthState.signedOut(AuthNotice.expired);
        }
        try {
          return AuthState.signedIn(await api.me(stored.token));
        } on ApiException catch (error) {
          if (error.statusCode == 401) {
            await storage.clear();
            return const AuthState.signedOut(AuthNotice.expired);
          }
          final retryAfter = error.retryAfter;
          if (retryAfter != null && ref.mounted) {
            _restoreCooldown = Timer(retryAfter, () {});
          }
          return AuthState.restoreUnavailable(_apiNotice(error));
        }
      } on FormatException {
        return _clearSession(
          storage,
          const AuthState.signedOut(AuthNotice.expired),
        );
      } on Exception {
        return const AuthState.restoreUnavailable(AuthNotice.storage);
      }
    });
  }

  void revalidateOnResume() {
    if (state.phase == AuthPhase.signedIn) unawaited(restore());
  }

  Future<void> signIn() async {
    if (state.phase != AuthPhase.signedOut ||
        (_exchangeCooldown?.isActive ?? false)) {
      return;
    }
    await _run(() async {
      final source = ref.read(googleIdentitySourceProvider);
      final api = ref.read(authApiProvider);
      final storage = ref.read(sessionStorageProvider);
      final backend = _backend;
      try {
        if (!source.available) throw const GoogleIdentityUnavailable();
        final random = Random.secure();
        final verifier = _base64Url(
          List.generate(32, (_) => random.nextInt(256)),
        );
        final digest = _base64Url(sha256.convert(ascii.encode(verifier)).bytes);
        final nonce = await api.challenge(digest);
        if (!ref.mounted) return const AuthState.signedOut();
        final idToken = await source.requestIdToken(nonce);
        if (idToken == null || !ref.mounted) return const AuthState.signedOut();
        final result = await api.exchange(idToken, verifier);
        try {
          await storage.save((token: result.token, backend: backend));
        } on Exception {
          await _tryLogout(api, result.token);
          return await _clearSession(
            storage,
            const AuthState.signedOut(AuthNotice.storage),
          );
        }
        return AuthState.signedIn(result.user);
      } on GoogleIdentityUnavailable {
        return const AuthState.signedOut(AuthNotice.googleUnavailable);
      } on ApiException catch (error) {
        final retryAfter = error.retryAfter;
        if (retryAfter != null && ref.mounted) {
          _exchangeCooldown = Timer(retryAfter, () {});
        }
        return AuthState.signedOut(_apiNotice(error));
      } on Exception {
        return const AuthState.signedOut(AuthNotice.googleUnavailable);
      }
    });
  }

  Future<void> logout() => _run(() async {
    final storage = ref.read(sessionStorageProvider);
    final backend = _backend;
    final api = ref.read(authApiProvider);
    StoredSession? stored;
    var readFailed = false;
    try {
      stored = await storage.read();
    } on Exception {
      readFailed = true;
    }
    final cleared = await _clearSession(storage, const AuthState.signedOut());
    final remoteFailed =
        stored != null &&
        stored.backend == backend &&
        sessionTokenPattern.hasMatch(stored.token) &&
        !await _tryLogout(api, stored.token);
    if ((readFailed || remoteFailed) && cleared.phase == AuthPhase.signedOut) {
      return const AuthState.signedOut(AuthNotice.logoutUnconfirmed);
    }
    return cleared;
  });

  /// The credential stays in secure storage; a request for an old session
  /// cannot publish a response after logout, a restore, or an account change.
  Future<T> withProfileSession<T>(
    String userId,
    Future<T> Function(String token) operation,
  ) async {
    final generation = _sessionGeneration;
    bool isCurrent() =>
        ref.mounted &&
        !_busy &&
        generation == _sessionGeneration &&
        state.phase == AuthPhase.signedIn &&
        state.user?.id == userId;

    void requireCurrent() {
      if (!isCurrent()) throw const ApiException(ApiFailure.cancelled);
    }

    final storage = ref.read(sessionStorageProvider);
    try {
      requireCurrent();
      final stored = await storage.read();
      requireCurrent();
      if (stored == null ||
          stored.backend != _backend ||
          !sessionTokenPattern.hasMatch(stored.token)) {
        throw const ApiException(ApiFailure.http, statusCode: 401);
      }

      final result = await operation(stored.token);
      requireCurrent();
      if (result is AuthUser) {
        if (result.id != userId) {
          throw const ApiException(ApiFailure.invalidResponse);
        }
        state = AuthState.signedIn(result);
      } else if (result is OwnVerifications) {
        final user = state.user!;
        if (user.universityStatus != result.university.status ||
            user.ageStatus != result.age.status) {
          state = AuthState.signedIn(user.withVerificationStatuses(result));
        }
      }
      return result;
    } on ApiException catch (error) {
      if (!isCurrent()) {
        throw const ApiException(ApiFailure.cancelled);
      }
      if (error.statusCode == 401) {
        await _run(
          () => _clearSession(
            storage,
            const AuthState.signedOut(AuthNotice.expired),
          ),
        );
      }
      rethrow;
    } on Exception {
      requireCurrent();
      throw const ApiException(ApiFailure.unknown);
    }
  }

  Future<void> _run(Future<AuthState> Function() action) async {
    if (_busy) return;
    _busy = true;
    _sessionGeneration++;
    state = const AuthState.checking();
    try {
      final next = await action();
      if (ref.mounted) state = next;
    } finally {
      _busy = false;
    }
  }

  Future<AuthState> _clearSession(
    SessionStorage storage,
    AuthState next,
  ) async {
    try {
      await storage.clear();
      return next;
    } on Exception {
      return const AuthState.restoreUnavailable(AuthNotice.storage);
    }
  }

  Future<bool> _tryLogout(AuthApi api, String token) async {
    try {
      await api.logout(token);
      return true;
    } on ApiException {
      return false;
    }
  }

  AuthNotice _apiNotice(ApiException error) => switch (error.statusCode) {
    401 => AuthNotice.invalidGoogleCredential,
    403 || 409 => AuthNotice.accountUnavailable,
    429 => AuthNotice.rateLimited,
    _ =>
      error.failure == ApiFailure.invalidResponse
          ? AuthNotice.invalidResponse
          : AuthNotice.network,
  };

  String _base64Url(List<int> bytes) =>
      base64Url.encode(bytes).split('=').first;
}
