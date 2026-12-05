import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:goplan/app/app_router.dart';
import 'package:goplan/app/goplan_app.dart';
import 'package:goplan/core/config/app_config.dart';
import 'package:goplan/core/network/network_providers.dart';

void main() {
  testWidgets('navigates from home to diagnostics and back', (tester) async {
    await tester.pumpWidget(const ProviderScope(child: GoPlanApp()));
    await tester.pumpAndSettle();

    expect(find.text('GoPlan', findRichText: true), findsOneWidget);
    expect(find.text('Base móvil'), findsOneWidget);
    await tester.tap(find.text('Abrir diagnóstico'));
    await tester.pumpAndSettle();

    expect(find.widgetWithText(AppBar, 'Diagnóstico técnico'), findsOneWidget);
    expect(find.text('Comprobar API'), findsOneWidget);
    await tester.tap(find.byType(BackButton));
    await tester.pumpAndSettle();

    expect(find.text('Base móvil'), findsOneWidget);
  });

  testWidgets('unknown paths recover through the home action', (tester) async {
    await tester.pumpWidget(const ProviderScope(child: GoPlanApp()));
    final scope = ProviderScope.containerOf(
      tester.element(find.byType(GoPlanApp)),
    );
    scope.read(routerProvider).go('/unknown');
    await tester.pumpAndSettle();

    expect(find.text('Página no disponible'), findsOneWidget);
    await tester.tap(find.text('Volver al inicio'));
    await tester.pumpAndSettle();
    expect(find.text('Base móvil'), findsOneWidget);
  });

  testWidgets('diagnostics uses injected HTTP configuration when requested', (
    tester,
  ) async {
    var calls = 0;
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          appConfigProvider.overrideWithValue(
            AppConfig.parse(
              appEnv: 'test',
              apiBaseUrl: 'https://example.test/v1',
            ),
          ),
          dioProvider.overrideWith((ref) {
            final dio = Dio(
              BaseOptions(
                baseUrl: ref.watch(appConfigProvider).apiBaseUrl.toString(),
              ),
            );
            ref.onDispose(dio.close);
            dio.interceptors.add(
              InterceptorsWrapper(
                onRequest: (request, handler) {
                  calls += 1;
                  expect(
                    request.uri.toString(),
                    'https://example.test/v1/health',
                  );
                  handler.resolve(
                    Response(
                      requestOptions: request,
                      statusCode: 200,
                      data: {'status': 'ok', 'service': 'goplan-api'},
                    ),
                  );
                },
              ),
            );
            return dio;
          }),
        ],
        child: const GoPlanApp(),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Abrir diagnóstico'));
    await tester.pumpAndSettle();

    expect(find.text('Entorno: test'), findsOneWidget);
    expect(calls, 0);
    await tester.tap(find.text('Comprobar API'));
    await tester.pumpAndSettle();

    expect(calls, 1);
    expect(find.text('API disponible.'), findsOneWidget);
  });
}
