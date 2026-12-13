import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:goplan/app/app_router.dart';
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

  @override
  bool get available => true;

  @override
  Future<String?> requestIdToken() async => idToken;
}

class SyntheticApi implements AuthApi {
  final received = <String>[];
  AuthUser user = ada;
  ApiException? meFailure;
  ApiException? exchangeFailure;
  ApiException? logoutFailure;
  MemoryStorage? storage;

  @override
  Future<AuthExchange> exchange(String googleIdToken) async {
    received.add('exchange:$googleIdToken');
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
      expect(api.received, hasLength(1));
      await Future<void>.delayed(const Duration(seconds: 1));
      expect(api.received, hasLength(1));
      await controller.signIn();
      expect(api.received, hasLength(2));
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
    'a public client ID does not enable the production composition',
    () async {
      const clientId = '123-fixture.apps.googleusercontent.com';
      final config = AppConfig.parse(
        appEnv: 'production',
        apiBaseUrl: apiBase,
        googleOAuthWebClientId: clientId,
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

  test('Google cancellation leaves no session and sends no request', () async {
    final storage = MemoryStorage();
    final api = SyntheticApi();
    final scope = createScope(storage, api, SyntheticGoogle()..idToken = null);
    await settled(scope);
    await scope.read(authProvider.notifier).signIn();
    expect(scope.read(authProvider).phase, AuthPhase.signedOut);
    expect(scope.read(authProvider).notice, isNull);
    expect(storage.current, isNull);
    expect(api.received, isEmpty);
  });

  test(
    'ambiguous login timeout never retries the exchange automatically',
    () async {
      final storage = MemoryStorage();
      final api = SyntheticApi()
        ..exchangeFailure = const ApiException(ApiFailure.timeout);
      final scope = createScope(storage, api, SyntheticGoogle());
      await settled(scope);
      await scope.read(authProvider.notifier).signIn();
      expect(scope.read(authProvider).phase, AuthPhase.signedOut);
      expect(scope.read(authProvider).notice, AuthNotice.network);
      expect(storage.current, isNull);
      expect(api.received, ['exchange:synthetic-google-id-token']);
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
        'exchange:synthetic-google-id-token',
        'logout:$token',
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
    await expectLater(
      api.exchange('fixture-google-id-token'),
      throwsA(redirect),
    );
    await expectLater(api.me(token), throwsA(redirect));
    await expectLater(api.logout(token), throwsA(redirect));
    expect(requests.map((r) => r.uri.toString()), [
      '${apiBase}v1/auth/google',
      '${apiBase}v1/me',
      '${apiBase}v1/auth/logout',
    ]);
    expect(requests.map((r) => r.followRedirects), everyElement(isFalse));
    expect(requests.first.data, {'idToken': 'fixture-google-id-token'});
    expect(requests.first.headers['Authorization'], isNull);
    expect(
      requests.skip(1).map((r) => r.headers['Authorization']),
      everyElement('Bearer $token'),
    );
    expect(dio.options.headers['Authorization'], isNull);
  });

  testWidgets(
    'protected route redirects to access and responds to sign-in and logout',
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
      scope.read(routerProvider).go('/cuenta');
      await tester.pumpAndSettle();
      final login = find.text('Continuar con Google');
      expect(login, findsOneWidget);
      await tester.ensureVisible(login);
      await tester.tap(login);
      await tester.pumpAndSettle();
      expect(find.text(ada.loginEmail), findsOneWidget);

      await tester.tap(find.text('Cerrar sesión'));
      await tester.pumpAndSettle();
      expect(find.text(ada.loginEmail), findsNothing);
      expect(login, findsOneWidget);
    },
  );
}
