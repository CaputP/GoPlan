import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:goplan/core/network/api_client.dart';
import 'package:goplan/features/auth/auth_api.dart';
import 'package:goplan/features/verification/verification_api.dart';

import 'fixtures/profile_preview.dart';
import 'fixtures/verification_preview.dart';

ApiException rateLimit(int seconds) => ApiException.fromResponse(
  Response<Object?>(
    requestOptions: RequestOptions(),
    statusCode: 429,
    headers: Headers.fromMap({
      'Retry-After': [seconds.toString()],
    }),
    data: const {
      'error': {'code': 'RATE_LIMITED'},
    },
  ),
);

VerificationPreviewApi renewalApi() {
  final now = DateTime.utc(2026, 12, 18, 15);
  return VerificationPreviewApi(
    now: now,
    university: VerificationSummary(
      status: 'approved',
      approval: VerificationApproval(
        id: 'c0000000-0000-4000-8000-000000000003',
        method: 'institutional_email',
        decidedAt: DateTime.utc(2026, 7, 7, 15),
        expiresAt: now.add(const Duration(days: 20)),
      ),
      renewalAvailableAt: now.subtract(const Duration(days: 10)),
    ),
  );
}

Future<void> press(WidgetTester tester, String label) async {
  final control = find.text(label);
  await tester.ensureVisible(control);
  await tester.tap(control);
  await tester.pumpAndSettle();
}

Future<void> pressTooltip(WidgetTester tester, String label) async {
  final control = find.byTooltip(label);
  await tester.ensureVisible(control);
  await tester.tap(control);
  await tester.pumpAndSettle();
}

Future<void> enter(WidgetTester tester, String label, String value) async {
  final field = find.byKey(ValueKey(label));
  await tester.ensureVisible(field);
  await tester.enterText(field, value);
  await tester.testTextInput.receiveAction(TextInputAction.done);
  await tester.pumpAndSettle();
}

Future<void> openVerifications(
  WidgetTester tester,
  VerificationPreviewApi api, {
  PreviewStorage? storage,
  String environment = 'test',
}) async {
  await tester.pumpWidget(
    verificationPreview(
      api,
      storage ?? PreviewStorage(),
      environment: environment,
    ),
  );
  await tester.pumpAndSettle();
  await press(tester, 'Verificaciones');
  expect(find.text('Verifica tu identidad'), findsOneWidget);
}

void main() {
  setUpAll(() async {
    await (FontLoader(
      'Inter',
    )..addFont(rootBundle.load('assets/fonts/Inter.ttf'))).load();
  });

  testWidgets(
    'university OTP validates input, wrong code, approval and age independence',
    (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(320, 640);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.view.resetPhysicalSize);
      final api = VerificationPreviewApi();
      await openVerifications(tester, api);
      expect(find.text('Mayoría de edad'), findsWidgets);
      await press(tester, 'Verificar universidad');
      await enter(tester, 'Correo institucional', 'not-an-email');
      await press(tester, 'Solicitar código');
      expect(api.issues, 0);
      expect(
        find.text('Ingresa un correo institucional válido.'),
        findsOneWidget,
      );

      await enter(tester, 'Correo institucional', 'alex@universidad.test');
      await press(tester, 'Solicitar código');
      expect(api.issues, 0);
      expect(find.textContaining('dominio .example'), findsOneWidget);

      await enter(tester, 'Correo institucional', syntheticEmail);
      await press(tester, 'Solicitar código');
      expect(api.issues, 1);
      expect(find.textContaining('Reenviar en '), findsOneWidget);
      await enter(tester, 'Código de seis dígitos', '123');
      await press(tester, 'Confirmar código');
      expect(api.confirmations, 0);
      expect(find.text('Ingresa los seis dígitos.'), findsOneWidget);

      await enter(tester, 'Código de seis dígitos', '123455');
      await press(tester, 'Confirmar código');
      expect(api.confirmations, 1);
      expect(
        find.text('Código incorrecto. Revisa el código recibido.'),
        findsOneWidget,
      );
      await enter(tester, 'Código de seis dígitos', testOnlyOtp);
      await press(tester, 'Confirmar código');
      expect(api.confirmations, 2);
      expect(find.text('Aprobada'), findsOneWidget);
      expect(find.text('Sin iniciar'), findsOneWidget);
      expect(
        find.textContaining('funciones sociales siguen restringidas'),
        findsOneWidget,
      );
      await pressTooltip(tester, 'Volver al perfil');
      expect(find.text('Aprobada'), findsOneWidget);
      expect(find.text('Sin verificar'), findsOneWidget);
    },
  );

  testWidgets('ambiguous OTP write reconciles GET without replaying POST', (
    tester,
  ) async {
    final api = VerificationPreviewApi();
    await openVerifications(tester, api);
    await press(tester, 'Verificar universidad');
    await enter(tester, 'Correo institucional', syntheticEmail);
    api.issueFailure = const ApiException(ApiFailure.timeout);
    api.issueCommitsBeforeFailure = true;
    api.readFailure = const ApiException(ApiFailure.connection);
    await press(tester, 'Solicitar código');
    expect(api.issues, 1);
    expect(find.textContaining('Todavía no podemos confirmar'), findsOneWidget);
    api.readFailure = null;
    await press(tester, 'Consultar estado');
    expect(api.issues, 1);
    expect(
      find.textContaining('resultado de entrega aún no está confirmado'),
      findsOneWidget,
    );
    expect(find.text('Confirmar código'), findsOneWidget);
  });

  testWidgets(
    'server restores pending challenge without retaining email; resend uses server time',
    (tester) async {
      final api = VerificationPreviewApi();
      await api.issueUniversityCode(previewToken, syntheticEmail);
      await openVerifications(tester, api);
      expect(find.text('Confirmar código'), findsOneWidget);
      final emailField = tester.widget<TextField>(
        find.byKey(const ValueKey('Correo institucional')),
      );
      expect(emailField.controller!.text, isEmpty);
      expect(find.textContaining('Reenviar en'), findsOneWidget);
      api.serverTime = api.serverTime.add(const Duration(seconds: 61));
      await pressTooltip(tester, 'Actualizar estado');
      expect(find.text('Solicitar un nuevo código'), findsOneWidget);
      await enter(tester, 'Correo institucional', syntheticEmail);
      await press(tester, 'Solicitar un nuevo código');
      expect(api.issues, 2);
    },
  );

  testWidgets('limited resend still allows confirming the current OTP', (
    tester,
  ) async {
    final api = VerificationPreviewApi();
    await api.issueUniversityCode(previewToken, syntheticEmail);
    api.serverTime = api.serverTime.add(const Duration(seconds: 61));
    api.issueFailure = rateLimit(120);
    await openVerifications(tester, api);
    await enter(tester, 'Correo institucional', syntheticEmail);
    await enter(tester, 'Código de seis dígitos', testOnlyOtp);
    await press(tester, 'Solicitar un nuevo código');
    expect(api.issues, 2);
    final resend = find.widgetWithText(FilledButton, 'Reenviar en 120 s');
    expect(tester.widget<FilledButton>(resend).onPressed, isNull);
    await press(tester, 'Confirmar código');
    expect(api.confirmations, 1);
    expect(find.text('Aprobada'), findsOneWidget);
    expect(find.textContaining('Reenviar en'), findsNothing);
  });

  testWidgets('confirmation cooldown survives an allowed resend', (
    tester,
  ) async {
    final api = VerificationPreviewApi();
    await api.issueUniversityCode(previewToken, syntheticEmail);
    api.serverTime = api.serverTime.add(const Duration(seconds: 61));
    api.confirmFailure = rateLimit(15);
    final initialId = api.university.challenge!.id;
    await openVerifications(tester, api);
    await enter(tester, 'Código de seis dígitos', testOnlyOtp);
    await press(tester, 'Confirmar código');
    final confirm = find.widgetWithText(FilledButton, 'Confirmar código');
    expect(find.text('Confirmaciones en pausa por 15 s.'), findsOneWidget);
    expect(tester.widget<FilledButton>(confirm).onPressed, isNull);
    await enter(tester, 'Correo institucional', syntheticEmail);
    await press(tester, 'Solicitar un nuevo código');
    expect(api.issues, 2);
    expect(api.university.challenge!.id, isNot(initialId));
    expect(tester.widget<FilledButton>(confirm).onPressed, isNull);
    await tester.pump(const Duration(seconds: 15));
    expect(tester.widget<FilledButton>(confirm).onPressed, isNotNull);
    expect(api.confirmations, 1);
    api.confirmFailure = null;
    await enter(tester, 'Código de seis dígitos', testOnlyOtp);
    await press(tester, 'Confirmar código');
    expect(find.text('Aprobada'), findsOneWidget);
  });

  testWidgets(
    'returning from profile keeps the wait without keeping the email',
    (tester) async {
      final api = VerificationPreviewApi()..issueFailure = rateLimit(60);
      await openVerifications(tester, api);
      await press(tester, 'Verificar universidad');
      await enter(tester, 'Correo institucional', syntheticEmail);
      await press(tester, 'Solicitar código');
      await pressTooltip(tester, 'Volver al perfil');
      await tester.pump(const Duration(seconds: 5));
      await press(tester, 'Verificaciones');
      await press(tester, 'Verificar universidad');
      expect(find.text(syntheticEmail), findsNothing);
      final issue = find.widgetWithText(FilledButton, 'Solicitar código');
      expect(tester.widget<FilledButton>(issue).onPressed, isNull);
      await tester.pump(const Duration(seconds: 55));
      expect(tester.widget<FilledButton>(issue).onPressed, isNotNull);
      expect(api.issues, 1);
    },
  );

  testWidgets('manual and issue Retry-After expire independently', (
    tester,
  ) async {
    final api = VerificationPreviewApi()
      ..issueFailure = rateLimit(30)
      ..manualFailure = rateLimit(10);
    await openVerifications(tester, api);
    await press(tester, 'Verificar universidad');
    await enter(tester, 'Correo institucional', syntheticEmail);
    await press(tester, 'Solicitar código');
    final issue = find.widgetWithText(FilledButton, 'Solicitar código');
    final manual = find.widgetWithText(
      OutlinedButton,
      'Solicitar revisión manual',
    );
    expect(tester.widget<FilledButton>(issue).onPressed, isNull);
    expect(tester.widget<OutlinedButton>(manual).onPressed, isNotNull);
    await press(tester, 'Solicitar revisión manual');
    await press(tester, 'Confirmar solicitud');
    expect(tester.widget<OutlinedButton>(manual).onPressed, isNull);
    expect(find.text('Podrás solicitar la revisión en 10 s.'), findsOneWidget);
    await tester.pump(const Duration(seconds: 10));
    expect(tester.widget<OutlinedButton>(manual).onPressed, isNotNull);
    expect(tester.widget<FilledButton>(issue).onPressed, isNull);
    await tester.pump(const Duration(seconds: 20));
    expect(tester.widget<FilledButton>(issue).onPressed, isNotNull);
    expect(api.issues, 1);
    expect(api.manualRequests, 1);
  });

  testWidgets('renewal keeps rejected email and error after reconciliation', (
    tester,
  ) async {
    final api = renewalApi()
      ..issueFailure = const ApiException(
        ApiFailure.http,
        statusCode: 403,
        code: 'DOMAIN_NOT_ELIGIBLE',
      );
    const rejected = 'alex@otra.example';
    await openVerifications(tester, api);
    await press(tester, 'Renovar verificación');
    await enter(tester, 'Correo institucional', rejected);
    final reads = api.reads;
    await press(tester, 'Solicitar código');
    expect(api.reads, reads + 1);
    expect(find.text('Aprobada'), findsOneWidget);
    expect(find.text(rejected), findsOneWidget);
    expect(
      find.text('Este dominio no está habilitado para tu universidad.'),
      findsOneWidget,
    );
    await pressTooltip(tester, 'Actualizar estado');
    expect(find.text(rejected), findsOneWidget);
    expect(find.text('Solicitar revisión manual'), findsOneWidget);
    api.issueFailure = null;
    await enter(tester, 'Correo institucional', syntheticEmail);
    await press(tester, 'Solicitar código');
    expect(api.issues, 2);
    expect(find.textContaining('Este dominio'), findsNothing);
    expect(find.text('Confirmar código'), findsOneWidget);
    expect(find.textContaining('Renovación pendiente'), findsOneWidget);
  });

  testWidgets(
    'manual renewal preserves valid approval and prevents duplicate requests',
    (tester) async {
      final api = renewalApi();
      final now = api.serverTime;
      await openVerifications(tester, api);
      await press(tester, 'Renovar verificación');
      await press(tester, 'Solicitar revisión manual');
      await press(tester, 'Confirmar solicitud');
      expect(api.manualRequests, 1);
      expect(find.text('Aprobada'), findsOneWidget);
      expect(find.textContaining('Renovación pendiente'), findsOneWidget);
      expect(find.text('Solicitar revisión manual'), findsNothing);
      api.serverTime = now.add(const Duration(days: 20));
      await pressTooltip(tester, 'Actualizar estado');
      expect(find.text('Vencida'), findsOneWidget);
      expect(
        find.textContaining('Solicitud de revisión pendiente'),
        findsOneWidget,
      );
    },
  );

  test('malformed verification metadata fails closed', () {
    expect(
      () => OwnVerifications.fromJson({
        'university': {
          'effectiveStatus': 'approved',
          'activeApproval': null,
          'pendingRequest': null,
          'lastRejection': null,
        },
        'age': {
          'effectiveStatus': 'not_started',
          'activeApproval': null,
          'pendingRequest': null,
          'lastRejection': null,
        },
        'serverTime': '2030-01-01T00:00:00.000Z',
      }),
      throwsA(isA<ApiException>()),
    );
  });

  testWidgets(
    'production disables university requests before collecting email',
    (tester) async {
      final api = VerificationPreviewApi();
      await openVerifications(tester, api, environment: 'production');
      final action = find.widgetWithText(
        OutlinedButton,
        'Verificar universidad',
      );
      expect(tester.widget<OutlinedButton>(action).onPressed, isNull);
      expect(find.byKey(const ValueKey('Correo institucional')), findsNothing);
      expect(
        find.textContaining('disponible durante las pruebas sintéticas'),
        findsOneWidget,
      );
      expect(api.issues, 0);
      expect(api.manualRequests, 0);
    },
  );

  testWidgets(
    'dispatching blocks OTP confirmation until delivery status is refreshed',
    (tester) async {
      final api = VerificationPreviewApi();
      await api.issueUniversityCode(previewToken, syntheticEmail);
      final pending = api.university.pending;
      final challenge = api.university.challenge!;
      api.university = VerificationSummary(
        status: 'pending',
        pending: pending,
        challenge: UniversityActiveChallenge(
          id: challenge.id,
          expiresAt: challenge.expiresAt,
          resendAvailableAt: challenge.resendAvailableAt,
          deliveryStatus: 'dispatching',
        ),
      );
      await openVerifications(tester, api);
      expect(find.textContaining('envío sigue en trámite'), findsOneWidget);
      final confirm = find.widgetWithText(FilledButton, 'Confirmar código');
      expect(tester.widget<FilledButton>(confirm).onPressed, isNull);
      api.university = VerificationSummary(
        status: 'pending',
        pending: pending,
        challenge: challenge,
      );
      await pressTooltip(tester, 'Actualizar estado');
      expect(tester.widget<FilledButton>(confirm).onPressed, isNotNull);
      expect(api.confirmations, 0);
    },
  );

  test(
    'verification requests use only configured host and never follow redirects',
    () async {
      final dio = Dio(BaseOptions(baseUrl: 'https://unrelated.example/'));
      addTearDown(() => dio.close(force: true));
      final received = <RequestOptions>[];
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            received.add(request);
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
      final api = DioAuthApi(dio, Uri.parse('https://goplan.example/gateway/'));
      const challenge = 'c0000000-0000-4000-8000-000000000002';
      final denied = isA<ApiException>().having(
        (e) => e.statusCode,
        'status',
        302,
      );
      await expectLater(api.ownVerifications(previewToken), throwsA(denied));
      await expectLater(
        api.issueUniversityCode(previewToken, syntheticEmail),
        throwsA(denied),
      );
      await expectLater(
        api.confirmUniversityCode(previewToken, challenge, testOnlyOtp),
        throwsA(denied),
      );
      await expectLater(
        api.requestUniversityReview(previewToken),
        throwsA(denied),
      );
      await expectLater(
        api.confirmUniversityCode(previewToken, '../profile', testOnlyOtp),
        throwsA(isA<ApiException>()),
      );
      expect(received.map((r) => r.uri.path), [
        '/gateway/v1/me/verifications',
        '/gateway/v1/verifications/university/challenges',
        '/gateway/v1/verifications/university/challenges/$challenge/confirm',
        '/gateway/v1/verifications/university/manual',
      ]);
      expect(received.map((r) => r.uri.host), everyElement('goplan.example'));
      expect(
        received.map((r) => r.headers['Authorization']),
        everyElement('Bearer $previewToken'),
      );
      expect(received.map((r) => r.followRedirects), everyElement(false));
      expect(received.last.data, <String, Object?>{});
      expect(dio.options.headers['Authorization'], isNull);
    },
  );
}
