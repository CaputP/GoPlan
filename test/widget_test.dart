import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:goplan/app/app_router.dart';
import 'package:goplan/app/goplan_app.dart';
import 'package:goplan/core/config/app_config.dart';
import 'package:goplan/core/network/network_providers.dart';

/// Holds requests open so each service can complete independently.
class FakeApi {
  final requests = <(RequestOptions, RequestInterceptorHandler)>[];

  Dio create() {
    final dio = Dio(BaseOptions(baseUrl: 'https://example.test/v1/'));
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          requests.add((options, handler));
        },
      ),
    );
    return dio;
  }

  (RequestOptions, RequestInterceptorHandler) request(
    String endpoint, {
    int attempt = 0,
  }) => requests
      .where((r) => r.$1.uri.path == '/v1/$endpoint')
      .elementAt(attempt);

  void succeed(String endpoint, {int attempt = 0}) {
    final (options, handler) = request(endpoint, attempt: attempt);
    handler.resolve(
      Response<Object?>(
        requestOptions: options,
        statusCode: 200,
        data: endpoint == 'health'
            ? {'status': 'ok', 'service': 'goplan-api'}
            : {'status': 'ready', 'database': 'up'},
      ),
    );
  }

  void fail(String endpoint, {int? statusCode, int attempt = 0}) {
    final (options, handler) = request(endpoint, attempt: attempt);
    handler.reject(
      DioException(
        requestOptions: options,
        type: statusCode == null
            ? DioExceptionType.connectionError
            : DioExceptionType.badResponse,
        response: statusCode == null
            ? null
            : Response<Object?>(
                requestOptions: options,
                statusCode: statusCode,
                data: {'status': 'not_ready', 'database': 'down'},
              ),
      ),
    );
  }
}

Future<ProviderContainer> mountApp(
  WidgetTester tester,
  FakeApi fake, {
  String environment = 'test',
}) async {
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        appConfigProvider.overrideWithValue(
          AppConfig.parse(
            appEnv: environment,
            apiBaseUrl: 'https://example.test/v1',
          ),
        ),
        dioProvider.overrideWith((ref) {
          final dio = fake.create();
          ref.onDispose(() => dio.close(force: true));
          return dio;
        }),
      ],
      child: const GoPlanApp(),
    ),
  );
  await tester.pumpAndSettle();
  return ProviderScope.containerOf(tester.element(find.byType(GoPlanApp)));
}

Future<void> openDiagnostics(WidgetTester tester) async {
  await tester.tap(find.text('Abrir diagnóstico'));
  await tester.pumpAndSettle();
}

Future<void> waitForRequests(
  WidgetTester tester,
  FakeApi fake,
  int count,
) async {
  for (var tick = 0; tick < 20 && fake.requests.length < count; tick++) {
    await tester.pump(const Duration(milliseconds: 10));
  }
  expect(fake.requests, hasLength(count));
}

FilledButton checkButton(WidgetTester tester, String text) =>
    tester.widget<FilledButton>(find.widgetWithText(FilledButton, text));

void main() {
  for (final environment in ['development', 'test']) {
    testWidgets('manual diagnostics and navigation in $environment', (
      tester,
    ) async {
      final fake = FakeApi();
      await mountApp(tester, fake, environment: environment);
      expect(find.text('GoPlan', findRichText: true), findsOneWidget);
      expect(find.text('Base móvil'), findsOneWidget);
      expect(find.text('Diagnóstico técnico'), findsOneWidget);
      expect(fake.requests, isEmpty);
      await openDiagnostics(tester);
      expect(
        find.widgetWithText(AppBar, 'Diagnóstico técnico'),
        findsOneWidget,
      );
      expect(find.text('Comprobar servicios'), findsOneWidget);
      expect(fake.requests, isEmpty);
      await tester.tap(find.byType(BackButton));
      await tester.pumpAndSettle();
      expect(find.text('Base móvil'), findsOneWidget);
      expect(fake.requests, isEmpty);
    });
  }

  testWidgets('unknown paths recover through the home action', (tester) async {
    final fake = FakeApi();
    final scope = await mountApp(tester, fake);
    scope.read(routerProvider).go('/unknown');
    await tester.pumpAndSettle();
    expect(find.text('Página no disponible'), findsOneWidget);
    await tester.tap(find.text('Volver al inicio'));
    await tester.pumpAndSettle();
    expect(find.text('Base móvil'), findsOneWidget);
    expect(fake.requests, isEmpty);
  });

  testWidgets('production hides diagnostics and rejects direct access', (
    tester,
  ) async {
    final fake = FakeApi();
    final scope = await mountApp(tester, fake, environment: 'production');
    expect(find.text('Abrir diagnóstico'), findsNothing);
    expect(find.text('Diagnóstico técnico'), findsNothing);
    scope.read(routerProvider).go('/diagnostico');
    await tester.pumpAndSettle();
    expect(find.text('Página no disponible'), findsOneWidget);
    expect(find.text('Comprobar servicios'), findsNothing);
    expect(fake.requests, isEmpty);
    await tester.tap(find.text('Volver al inicio'));
    await tester.pumpAndSettle();
    expect(find.text('Base móvil'), findsOneWidget);
    expect(find.text('Abrir diagnóstico'), findsNothing);
    expect(fake.requests, isEmpty);
  });

  testWidgets('loads both services concurrently with independent results', (
    tester,
  ) async {
    final fake = FakeApi();
    await mountApp(tester, fake);
    await openDiagnostics(tester);
    expect(fake.requests, isEmpty);
    await tester.tap(find.text('Comprobar servicios'));
    await waitForRequests(tester, fake, 2);
    expect(
      fake.requests.map((r) => r.$1.uri.toString()),
      unorderedEquals([
        'https://example.test/v1/health',
        'https://example.test/v1/ready',
      ]),
    );
    expect(find.text('Consultando /health…'), findsOneWidget);
    expect(find.text('Consultando /ready…'), findsOneWidget);
    expect(checkButton(tester, 'Comprobar servicios').onPressed, isNull);
    // Readiness completes first without waiting for liveness.
    fake.succeed('ready');
    await tester.pumpAndSettle();
    expect(find.text('PostGIS disponible.'), findsOneWidget);
    expect(find.text('Consultando /health…'), findsOneWidget);
    expect(checkButton(tester, 'Comprobar servicios').onPressed, isNull);
    fake.succeed('health');
    await tester.pumpAndSettle();
    expect(find.text('API disponible.'), findsOneWidget);
    expect(find.text('PostGIS disponible.'), findsOneWidget);
    expect(checkButton(tester, 'Reintentar').onPressed, isNotNull);
    expect(fake.requests, hasLength(2));
  });

  testWidgets('readiness 503 preserves API success and recovers on retry', (
    tester,
  ) async {
    final fake = FakeApi();
    await mountApp(tester, fake);
    await openDiagnostics(tester);
    await tester.tap(find.text('Comprobar servicios'));
    await waitForRequests(tester, fake, 2);
    fake.succeed('health');
    fake.fail('ready', statusCode: 503);
    await tester.pumpAndSettle();
    expect(find.text('API disponible.'), findsOneWidget);
    expect(find.text('PostGIS no disponible.'), findsOneWidget);
    await tester.pump(const Duration(seconds: 30));
    expect(fake.requests, hasLength(2));
    await tester.tap(find.text('Reintentar'));
    await waitForRequests(tester, fake, 4);
    expect(find.text('Consultando /health…'), findsOneWidget);
    expect(find.text('Consultando /ready…'), findsOneWidget);
    expect(checkButton(tester, 'Comprobar servicios').onPressed, isNull);
    fake.succeed('health', attempt: 1);
    fake.succeed('ready', attempt: 1);
    await tester.pumpAndSettle();
    expect(find.text('API disponible.'), findsOneWidget);
    expect(find.text('PostGIS disponible.'), findsOneWidget);
    expect(find.text('PostGIS no disponible.'), findsNothing);
    expect(checkButton(tester, 'Reintentar').onPressed, isNotNull);
    expect(fake.requests, hasLength(4));
  });

  testWidgets('connection failures do not claim the database is down', (
    tester,
  ) async {
    final fake = FakeApi();
    await mountApp(tester, fake);
    await openDiagnostics(tester);
    await tester.tap(find.text('Comprobar servicios'));
    await waitForRequests(tester, fake, 2);
    fake.fail('health');
    fake.fail('ready');
    await tester.pumpAndSettle();
    expect(find.text('No se pudo conectar con la API.'), findsOneWidget);
    expect(find.text('No se pudo comprobar PostGIS.'), findsOneWidget);
    expect(find.text('PostGIS no disponible.'), findsNothing);
    expect(checkButton(tester, 'Reintentar').onPressed, isNotNull);
    await tester.pump(const Duration(seconds: 30));
    expect(fake.requests, hasLength(2));
  });
}
