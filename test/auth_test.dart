import 'dart:async';
import 'dart:convert';
import 'dart:ui' show SemanticsAction;

import 'package:crypto/crypto.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:goplan/app/goplan_app.dart';
import 'package:goplan/core/config/app_config.dart';
import 'package:goplan/core/network/api_client.dart';
import 'package:goplan/core/network/network_providers.dart';
import 'package:goplan/features/auth/auth_api.dart';
import 'package:goplan/features/auth/auth_controller.dart';
import 'package:goplan/features/auth/google_identity_source.dart';
import 'package:goplan/features/auth/session_storage.dart';

const apiBase = 'https://goplan.example/gateway/';
const ada = AuthUser(id: 'fixture-ada', loginEmail: 'ada@example.test');
const luis = AuthUser(id: 'fixture-luis', loginEmail: 'luis@example.test');
final token = List.filled(43, 'A').join();

class MemoryStorage implements SessionStorage {
  MemoryStorage([this.current]);

  StoredSession? current;
  bool failRead = false;

  @override
  Future<StoredSession?> read() async {
    if (failRead) throw const FormatException('fixture');
    return current;
  }

  @override
  Future<void> clear() async => current = null;

  @override
  Future<void> save(StoredSession session) async => current = session;
}

class SyntheticGoogle implements GoogleIdentitySource {
  String? idToken = 'synthetic-google-id-token';
  final nonces = <String>[];

  @override
  bool get available => true;

  @override
  Future<String?> requestIdToken(String nonce) async {
    nonces.add(nonce);
    return idToken;
  }
}

class SyntheticApi implements AuthApi {
  final received = <String>[];
  final verifierDigests = <String>[];
  final verifiers = <String>[];
  AuthUser user = ada;
  ApiException? challengeFailure;
  ApiException? meFailure;
  ApiException? exchangeFailure;
  ApiException? logoutFailure;
  MemoryStorage? storage;
  Completer<void>? waitForChallenge;

  @override
  Future<String> challenge(String verifierDigest) async {
    received.add('challenge');
    verifierDigests.add(verifierDigest);
    await waitForChallenge?.future;
    final failure = challengeFailure;
    if (failure != null) throw failure;
    return verifierDigest;
  }

  @override
  Future<AuthExchange> exchange(String googleIdToken, String verifier) async {
    received.add('exchange:$googleIdToken');
    verifiers.add(verifier);
    final failure = exchangeFailure;
    if (failure != null) throw failure;
    return (token: token, user: user);
  }

  @override
  Future<AuthUser> me(String sessionToken) async {
    received.add('me:$sessionToken');
    final failure = meFailure;
    if (failure != null) throw failure;
    return user;
  }

  @override
  Future<void> logout(String sessionToken) async {
    received.add('logout:$sessionToken');
    expect(storage?.current, isNull);
    final failure = logoutFailure;
    if (failure != null) throw failure;
  }
}

ProviderContainer createScope(
  MemoryStorage storage,
  SyntheticApi api, [
  SyntheticGoogle? google,
]) => ProviderContainer.test(
  overrides: [
    appConfigProvider.overrideWithValue(
      AppConfig.parse(appEnv: 'test', apiBaseUrl: apiBase),
    ),
    sessionStorageProvider.overrideWithValue(storage),
    authApiProvider.overrideWithValue(api),
    if (google != null) googleIdentitySourceProvider.overrideWithValue(google),
  ],
);

Future<AuthState> settled(ProviderContainer scope) async {
  final result = Completer<AuthState>();
  final subscription = scope.listen(authProvider, (_, state) {
    if (state.phase != AuthPhase.checking && !result.isCompleted) {
      result.complete(state);
    }
  }, fireImmediately: true);
  try {
    return await result.future;
  } finally {
    subscription.close();
  }
}

void main() {
  setUpAll(() async {
    await (FontLoader(
      'Inter',
    )..addFont(rootBundle.load('assets/fonts/Inter.ttf'))).load();
    await (FontLoader(
      'Google Sans',
    )..addFont(rootBundle.load('assets/fonts/GoogleSans-Medium.ttf'))).load();
  });

  test(
    '429 Retry-After gates manual sign-in without sending automatic POST',
    () async {
      final response = Response<Object?>(
        requestOptions: RequestOptions(path: '/v1/auth/google'),
        statusCode: 429,
        headers: Headers.fromMap({
          'retry-after': ['1'],
        }),
      );
      final api = SyntheticApi()
        ..exchangeFailure = ApiException.fromResponse(response);
      final scope = createScope(MemoryStorage(), api, SyntheticGoogle());
      await settled(scope);
      final controller = scope.read(authProvider.notifier);
      await controller.signIn();
      expect(scope.read(authProvider).notice, AuthNotice.rateLimited);
      api.exchangeFailure = null;
      await controller.signIn();
      expect(api.received, hasLength(2));
      await Future<void>.delayed(const Duration(seconds: 1));
      expect(api.received, hasLength(2));
      await controller.signIn();
      expect(api.received, hasLength(4));
      expect(scope.read(authProvider).user, ada);
    },
  );

  test(
    'local logout reports unchecked remote result when storage read fails',
    () async {
      final storage = MemoryStorage((token: token, backend: apiBase));
      final api = SyntheticApi();
      final scope = createScope(storage, api);
      expect((await settled(scope)).user, ada);
      storage.failRead = true;
      await scope.read(authProvider.notifier).logout();
      expect(storage.current, isNull);
      expect(scope.read(authProvider).user, isNull);
      expect(scope.read(authProvider).notice, AuthNotice.logoutUnconfirmed);
      expect(api.received, ['me:$token']);
    },
  );
  test(
    'the production composition rejects even explicit OAuth opt-in',
    () async {
      const clientId = '123-fixture.apps.googleusercontent.com';
      final config = AppConfig.parse(
        appEnv: 'production',
        apiBaseUrl: 'https://localhost:3000',
        googleOAuthWebClientId: clientId,
        googleOAuthEnabled: true,
      );
      expect(config.googleOAuthWebClientId, clientId);
      final api = SyntheticApi();
      final scope = ProviderContainer.test(
        overrides: [
          appConfigProvider.overrideWithValue(config),
          sessionStorageProvider.overrideWithValue(MemoryStorage()),
          authApiProvider.overrideWithValue(api),
        ],
      );
      await settled(scope);
      expect(scope.read(googleIdentitySourceProvider).available, isFalse);
      await scope.read(authProvider.notifier).signIn();
      expect(scope.read(authProvider).notice, AuthNotice.googleUnavailable);
      expect(api.received, isEmpty);
    },
  );

  test('native OAuth requires Android debug and explicit local opt-in', () {
    final cases = [
      (
        'development',
        'http://localhost:3000',
        true,
        TargetPlatform.android,
        true,
      ),
      (
        'development',
        'http://localhost:3000',
        false,
        TargetPlatform.android,
        false,
      ),
      ('development', 'http://localhost:3000', true, TargetPlatform.iOS, false),
      (
        'development',
        'https://example.test',
        true,
        TargetPlatform.android,
        false,
      ),
      ('test', 'http://localhost:3000', true, TargetPlatform.android, false),
    ];
    addTearDown(() => debugDefaultTargetPlatformOverride = null);
    for (final (env, url, enabled, platform, available) in cases) {
      debugDefaultTargetPlatformOverride = platform;
      final source = GoogleIdentitySource.fromConfig(
        AppConfig.parse(
          appEnv: env,
          apiBaseUrl: url,
          googleOAuthEnabled: enabled,
          googleOAuthWebClientId: '123-fixture.apps.googleusercontent.com',
        ),
      );
      expect(
        source.available,
        available,
        reason: '$env $url $enabled $platform',
      );
    }
    debugDefaultTargetPlatformOverride = TargetPlatform.android;
    final missingClient = AppConfig.parse(
      appEnv: 'development',
      googleOAuthEnabled: true,
    );
    expect(GoogleIdentitySource.fromConfig(missingClient).available, isFalse);
  });

  test(
    'Google cancellation sends only a challenge and leaves no session',
    () async {
      final storage = MemoryStorage();
      final api = SyntheticApi();
      final scope = createScope(
        storage,
        api,
        SyntheticGoogle()..idToken = null,
      );
      await settled(scope);
      await scope.read(authProvider.notifier).signIn();
      expect(scope.read(authProvider).phase, AuthPhase.signedOut);
      expect(scope.read(authProvider).notice, isNull);
      expect(storage.current, isNull);
      expect(api.received, ['challenge']);
      expect(api.verifiers, isEmpty);
    },
  );

  test(
    'ambiguous login timeout requires a new verifier and nonce on manual retry',
    () async {
      final storage = MemoryStorage();
      final api = SyntheticApi()
        ..exchangeFailure = const ApiException(ApiFailure.timeout);
      final google = SyntheticGoogle();
      final scope = createScope(storage, api, google);
      await settled(scope);
      await scope.read(authProvider.notifier).signIn();
      expect(scope.read(authProvider).phase, AuthPhase.signedOut);
      expect(scope.read(authProvider).notice, AuthNotice.network);
      expect(storage.current, isNull);
      expect(api.received, ['challenge', 'exchange:synthetic-google-id-token']);

      api.exchangeFailure = null;
      await scope.read(authProvider.notifier).signIn();
      expect(scope.read(authProvider).user, ada);
      expect(api.verifierDigests.toSet(), hasLength(2));
      expect(api.verifiers.toSet(), hasLength(2));
      expect(google.nonces, api.verifierDigests);
      for (final (index, verifier) in api.verifiers.indexed) {
        expect(verifier, hasLength(43));
        expect(base64Url.decode(base64Url.normalize(verifier)), hasLength(32));
        final digest = sha256.convert(ascii.encode(verifier)).bytes;
        expect(
          api.verifierDigests[index],
          base64Url.encode(digest).split('=').first,
        );
      }
    },
  );

  test('an unavailable challenge never opens Credential Manager', () async {
    final google = SyntheticGoogle();
    final api = SyntheticApi()
      ..challengeFailure = const ApiException(ApiFailure.http, statusCode: 503);
    final scope = createScope(MemoryStorage(), api, google);
    await settled(scope);
    await scope.read(authProvider.notifier).signIn();
    expect(scope.read(authProvider).notice, AuthNotice.network);
    expect(api.received, ['challenge']);
    expect(google.nonces, isEmpty);
  });

  test(
    'simultaneous taps share neither a second challenge nor exchange',
    () async {
      final gate = Completer<void>();
      final google = SyntheticGoogle();
      final api = SyntheticApi()..waitForChallenge = gate;
      final scope = createScope(MemoryStorage(), api, google);
      await settled(scope);
      final controller = scope.read(authProvider.notifier);
      final signIn = controller.signIn();
      await controller.signIn();
      expect(api.received, ['challenge']);
      gate.complete();
      await signIn;
      expect(api.received, ['challenge', 'exchange:synthetic-google-id-token']);
      expect(google.nonces, hasLength(1));
    },
  );

  for (final (status, notice) in [
    (403, AuthNotice.accountUnavailable),
    (503, AuthNotice.network),
  ]) {
    test(
      'restore handles HTTP $status without discarding the credential',
      () async {
        final storage = MemoryStorage((token: token, backend: apiBase));
        final api = SyntheticApi()
          ..meFailure = ApiException(ApiFailure.http, statusCode: status);
        final scope = createScope(storage, api);
        final unavailable = await settled(scope);
        expect(unavailable.phase, AuthPhase.restoreUnavailable);
        expect(unavailable.notice, notice);
        expect(unavailable.user, isNull);
        expect(storage.current?.token, token);
        expect(api.received, ['me:$token']);
        api.meFailure = null;
        await scope.read(authProvider.notifier).restore();
        expect(scope.read(authProvider).user, ada);
      },
    );
  }

  test(
    'restore asks /me and removes a session the server rejects with 401',
    () async {
      final storage = MemoryStorage((token: token, backend: apiBase));
      final api = SyntheticApi();
      final scope = createScope(storage, api);
      expect((await settled(scope)).user, ada);
      expect(api.received, ['me:$token']);

      api.meFailure = const ApiException(ApiFailure.http, statusCode: 401);
      scope.read(authProvider.notifier).revalidateOnResume();
      expect(scope.read(authProvider).user, isNull);
      final invalidated = await settled(scope);
      expect(invalidated.phase, AuthPhase.signedOut);
      expect(invalidated.notice, AuthNotice.expired);
      expect(storage.current, isNull);
    },
  );

  test(
    'restore timeout hides prior user and a manual retry rechecks the API',
    () async {
      final storage = MemoryStorage((token: token, backend: apiBase));
      final api = SyntheticApi()
        ..meFailure = const ApiException(ApiFailure.timeout);
      final scope = createScope(storage, api);
      expect((await settled(scope)).phase, AuthPhase.restoreUnavailable);
      expect(scope.read(authProvider).user, isNull);
      expect(storage.current?.token, token);
      api.meFailure = null;
      await scope.read(authProvider.notifier).restore();
      expect(scope.read(authProvider).user, ada);
      expect(api.received, ['me:$token', 'me:$token']);
    },
  );

  test(
    'stored token bound to another backend is removed without a request',
    () async {
      final storage = MemoryStorage((
        token: token,
        backend: 'https://old-goplan.example/',
      ));
      final api = SyntheticApi();
      final scope = createScope(storage, api);
      expect((await settled(scope)).phase, AuthPhase.signedOut);
      expect(storage.current, isNull);
      expect(api.received, isEmpty);
    },
  );

  test(
    'logout drops prior data and local credentials even if remote fails',
    () async {
      final storage = MemoryStorage();
      final api = SyntheticApi()
        ..storage = storage
        ..logoutFailure = const ApiException(ApiFailure.http, statusCode: 503);
      final scope = createScope(storage, api, SyntheticGoogle());
      await settled(scope);
      final controller = scope.read(authProvider.notifier);
      await controller.signIn();
      expect(scope.read(authProvider).user, ada);
      expect(storage.current, (token: token, backend: apiBase));
      await controller.logout();
      expect(scope.read(authProvider).user, isNull);
      expect(scope.read(authProvider).notice, AuthNotice.logoutUnconfirmed);
      expect(storage.current, isNull);
      api.user = luis;
      await controller.signIn();
      expect(scope.read(authProvider).user, luis);
      expect(api.received, [
        'challenge',
        'exchange:synthetic-google-id-token',
        'logout:$token',
        'challenge',
        'exchange:synthetic-google-id-token',
      ]);
    },
  );

  test('auth requests are scoped to GoPlan and reject any redirect', () async {
    final dio = Dio(BaseOptions(baseUrl: 'https://unrelated.example/'));
    addTearDown(() => dio.close(force: true));
    final requests = <RequestOptions>[];
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (request, handler) {
          requests.add(request);
          handler.resolve(
            Response<Object?>(
              requestOptions: request,
              statusCode: 302,
              headers: Headers.fromMap({
                'location': ['https://unrelated.example/'],
              }),
            ),
          );
        },
      ),
    );
    final api = DioAuthApi(dio, Uri.parse(apiBase));
    final redirect = isA<ApiException>().having(
      (error) => error.statusCode,
      'status',
      302,
    );
    await expectLater(api.challenge(token), throwsA(redirect));
    await expectLater(
      api.exchange('fixture-google-id-token', token),
      throwsA(redirect),
    );
    await expectLater(api.me(token), throwsA(redirect));
    await expectLater(api.logout(token), throwsA(redirect));
    expect(requests.map((r) => r.uri.toString()), [
      '${apiBase}v1/auth/google/challenge',
      '${apiBase}v1/auth/google',
      '${apiBase}v1/me',
      '${apiBase}v1/auth/logout',
    ]);
    expect(requests.map((r) => r.followRedirects), everyElement(isFalse));
    expect(requests[0].data, {'verifierDigest': token});
    expect(requests[1].data, {
      'idToken': 'fixture-google-id-token',
      'verifier': token,
    });
    expect(
      requests.take(2).map((r) => r.headers['Authorization']),
      everyElement(isNull),
    );
    expect(
      requests.skip(2).map((r) => r.headers['Authorization']),
      everyElement('Bearer $token'),
    );
    expect(dio.options.headers['Authorization'], isNull);
  });

  test(
    'challenge requires a 201 response with a canonical nonce and UTC expiry',
    () async {
      final dio = Dio();
      addTearDown(() => dio.close(force: true));
      Object? response = {
        'nonce': token,
        'expiresAt': '2026-12-13T12:05:00.000Z',
      };
      var status = 201;
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            handler.resolve(
              Response<Object?>(
                requestOptions: request,
                data: response,
                statusCode: status,
              ),
            );
          },
        ),
      );
      final api = DioAuthApi(dio, Uri.parse(apiBase));
      expect(await api.challenge(token), token);
      for (final data in [
        {
          'nonce': '${token.substring(1)}B',
          'expiresAt': '2026-12-13T12:05:00.000Z',
        },
        {'nonce': token},
        {'nonce': token, 'expiresAt': 'tomorrow'},
      ]) {
        response = data;
        await expectLater(
          api.challenge(token),
          throwsA(
            isA<ApiException>().having(
              (error) => error.failure,
              'failure',
              ApiFailure.invalidResponse,
            ),
          ),
        );
      }
      status = 200;
      await expectLater(api.challenge(token), throwsA(isA<ApiException>()));
    },
  );

  testWidgets(
    'Android bridge forwards the nonce and sanitizes platform errors',
    (tester) async {
      const channel = MethodChannel('pe.goplan.app/google_identity');
      const webClientId = '123-fixture.apps.googleusercontent.com';
      final messenger = tester.binding.defaultBinaryMessenger;
      addTearDown(() => messenger.setMockMethodCallHandler(channel, null));
      messenger.setMockMethodCallHandler(channel, (call) async {
        expect(call.method, 'requestIdToken');
        expect(call.arguments, {'serverClientId': webClientId, 'nonce': token});
        return 'synthetic-google-id-token';
      });
      const source = AndroidGoogleIdentitySource(webClientId);
      expect(await source.requestIdToken(token), 'synthetic-google-id-token');
      messenger.setMockMethodCallHandler(channel, (_) async => null);
      expect(await source.requestIdToken(token), isNull);
      messenger.setMockMethodCallHandler(channel, (_) async {
        throw PlatformException(
          code: 'fixture-error',
          details: 'synthetic-token',
        );
      });
      await expectLater(
        source.requestIdToken(token),
        throwsA(isA<GoogleIdentityUnavailable>()),
      );
    },
  );

  testWidgets(
    'account button preserves navigation through sign-in and logout',
    (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(390, 844);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.view.resetPhysicalSize);
      final storage = MemoryStorage();
      final api = SyntheticApi()..storage = storage;
      final scope = createScope(storage, api, SyntheticGoogle());
      await tester.pumpWidget(
        UncontrolledProviderScope(container: scope, child: const GoPlanApp()),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Mi cuenta'));
      await tester.pumpAndSettle();
      final login = find.text('Continuar con Google');
      expect(login, findsOneWidget);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(find.text('Base móvil'), findsOneWidget);

      await tester.tap(find.text('Mi cuenta'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(login);
      await tester.tap(login);
      await tester.pumpAndSettle();
      expect(find.text(ada.loginEmail), findsOneWidget);

      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(find.text('Base móvil'), findsOneWidget);
      await tester.tap(find.text('Mi cuenta'));
      await tester.pumpAndSettle();
      expect(find.text(ada.loginEmail), findsOneWidget);
      expect(api.verifiers, hasLength(1));

      await tester.ensureVisible(find.text('Cerrar sesión'));
      await tester.tap(find.text('Cerrar sesión'));
      await tester.pumpAndSettle();
      expect(find.text(ada.loginEmail), findsNothing);
      expect(login, findsOneWidget);

      await tester.ensureVisible(login);
      await tester.tap(login);
      await tester.pumpAndSettle();
      expect(find.text(ada.loginEmail), findsOneWidget);
      expect(api.verifiers, hasLength(2));
      expect(api.verifiers.first, isNot(api.verifiers.last));
    },
  );

  for (final size in [
    const Size(320, 640),
    const Size(390, 844),
    const Size(480, 900),
  ]) {
    testWidgets('welcome remains accessible at ${size.width} dp', (
      tester,
    ) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = size;
      tester.view.padding = const FakeViewPadding(top: 24, bottom: 24);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetPadding);
      addTearDown(tester.view.resetViewInsets);
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      final api = SyntheticApi();
      final scope = createScope(MemoryStorage(), api, SyntheticGoogle());
      await tester.pumpWidget(
        UncontrolledProviderScope(container: scope, child: const GoPlanApp()),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Mi cuenta'));
      await tester.pumpAndSettle();

      expect(
        find.text('Encuentra a los que faltan. Haz el plan.'),
        findsOneWidget,
      );
      expect(
        find.text('18 años o más · Verificación requerida'),
        findsOneWidget,
      );
      expect(find.text('Demostración local · datos ficticios'), findsNothing);
      final action = find.widgetWithText(FilledButton, 'Continuar con Google');
      expect(action.hitTestable(), findsOneWidget);
      expect(tester.getSize(action).height, greaterThanOrEqualTo(52));
      final buttonSemantics = find.bySemanticsLabel('Continuar con Google');
      expect(buttonSemantics, findsOneWidget);
      expect(
        tester
            .getSemantics(buttonSemantics)
            .getSemanticsData()
            .hasAction(SemanticsAction.tap),
        isTrue,
      );

      tester.platformDispatcher.textScaleFactorTestValue = 1.3;
      tester.view.viewInsets = const FakeViewPadding(bottom: 240);
      await tester.pumpAndSettle();
      await tester.ensureVisible(action);
      await tester.pumpAndSettle();
      expect(action.hitTestable(), findsOneWidget);
      expect(
        tester.getRect(action).bottom,
        lessThanOrEqualTo(size.height - 240),
      );
      expect(tester.takeException(), isNull);
      expect(api.received, isEmpty);
    });
  }

  testWidgets(
    'welcome keeps cancellation, loading and request errors visible',
    (tester) async {
      final google = SyntheticGoogle()..idToken = null;
      final storage = MemoryStorage();
      final challenge = Completer<void>();
      final api = SyntheticApi()..waitForChallenge = challenge;
      final scope = createScope(storage, api, google);
      await tester.pumpWidget(
        UncontrolledProviderScope(container: scope, child: const GoPlanApp()),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Mi cuenta'));
      await tester.pumpAndSettle();

      final action = find.text('Continuar con Google');
      await tester.ensureVisible(action);
      await tester.tap(action);
      await tester.pumpAndSettle();
      final checking = find.widgetWithText(FilledButton, 'Comprobando sesión…');
      expect(tester.widget<FilledButton>(checking).onPressed, isNull);
      expect(action, findsNothing);
      challenge.complete();
      await tester.pumpAndSettle();
      expect(action, findsOneWidget);
      expect(api.received, ['challenge']);
      expect(storage.current, isNull);

      for (final (status, notice) in [
        (503, AuthNotice.network),
        (429, AuthNotice.rateLimited),
      ]) {
        api.challengeFailure = ApiException.fromResponse(
          Response<Object?>(
            requestOptions: RequestOptions(),
            statusCode: status,
          ),
        );
        await tester.ensureVisible(action);
        await tester.tap(action);
        await tester.pumpAndSettle();
        expect(find.text(notice.message), findsOneWidget);
        expect(storage.current, isNull);
      }
      expect(google.nonces, hasLength(1));
    },
  );
}
