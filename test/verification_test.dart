import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:goplan/core/network/api_client.dart';
import 'package:goplan/features/auth/auth_api.dart';
import 'package:goplan/features/verification/verification_api.dart';

import 'fixtures/profile_preview.dart';
import 'fixtures/verification_preview.dart';

class _ResumeApi extends VerificationPreviewApi {
  bool delayRestore = false;
  int sessionChecks = 0;

  @override
  Future<AuthUser> me(String token) async {
    sessionChecks++;
    if (delayRestore) {
      await Future<void>.delayed(const Duration(milliseconds: 250));
    }
    return super.me(token);
  }
}

Future<void> returnFromBackground(WidgetTester tester) async {
  tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
  tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
  tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
  await tester.pump(const Duration(seconds: 5));
  tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
  tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
  tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
  await tester.pumpAndSettle();
}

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

Future<UniversityChallengeReceipt> startEmail(VerificationPreviewApi api) =>
    api.issueUniversityCode(
      previewToken,
      syntheticEmail,
      expectedVerificationId: null,
    );

Future<void> cancelEmail(WidgetTester tester) async {
  await press(tester, 'Cancelar solicitud de correo');
  await press(tester, 'Confirmar cancelación');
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
      final receipt = await startEmail(api);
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
      expect(api.expectedIds, [null, receipt.verificationId]);
    },
  );

  test(
    'preview rejects a different mailbox on resend until cancellation',
    () async {
      final api = VerificationPreviewApi();
      final first = await startEmail(api);
      api.serverTime = api.serverTime.add(const Duration(seconds: 60));
      final original = api.university;
      const corrected = 'corregido@students.universidad-a.example';
      for (final email in [
        corrected,
        'alex+otra@students.universidad-a.example',
        'a.lex@students.universidad-a.example',
      ]) {
        await expectLater(
          api.issueUniversityCode(
            previewToken,
            email,
            expectedVerificationId: first.verificationId,
          ),
          throwsA(
            isA<ApiException>()
                .having((error) => error.statusCode, 'status', 409)
                .having((error) => error.code, 'code', 'VERIFICATION_PENDING'),
          ),
        );
        expect(api.university, same(original));
        expect(api.lastEmail, syntheticEmail);
      }

      final resend = await api.issueUniversityCode(
        previewToken,
        syntheticEmail.toUpperCase(),
        expectedVerificationId: first.verificationId,
      );
      expect(resend.verificationId, first.verificationId);
      expect(resend.challengeId, isNot(first.challengeId));
      await api.cancelUniversityRequest(previewToken, first.verificationId);
      api.serverTime = api.serverTime.add(const Duration(seconds: 60));
      final next = await api.issueUniversityCode(
        previewToken,
        corrected,
        expectedVerificationId: null,
      );
      expect(next.verificationId, isNot(first.verificationId));
      expect(api.lastEmail, corrected);
    },
  );

  testWidgets(
    'the resend field retains keyboard focus and input across ticks',
    (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(360, 800);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetViewInsets);
      final api = VerificationPreviewApi();
      await startEmail(api);
      api.serverTime = api.serverTime.add(const Duration(seconds: 61));
      api.issueFailure = rateLimit(4);
      await openVerifications(tester, api);
      await enter(tester, 'Correo institucional', syntheticEmail);
      await press(tester, 'Solicitar un nuevo código');
      final email = find.byKey(const ValueKey('Correo institucional'));
      await tester.ensureVisible(email);
      await tester.tap(email);
      await tester.pump();
      tester.view.viewInsets = const FakeViewPadding(bottom: 300);
      await tester.pumpAndSettle();
      expect(find.textContaining('Reenviar en '), findsOneWidget);
      for (final text in ['a', 'alex', 'alex@', syntheticEmail]) {
        tester.testTextInput.updateEditingValue(
          TextEditingValue(
            text: text,
            selection: TextSelection.collapsed(offset: text.length),
          ),
        );
        await tester.pump(const Duration(seconds: 1));
        final editable = tester.widget<EditableText>(
          find.descendant(of: email, matching: find.byType(EditableText)),
        );
        expect(editable.focusNode.hasFocus, isTrue);
        expect(editable.controller.text, text);
        expect(tester.testTextInput.isVisible, isTrue);
      }
      expect(find.text('Solicitar un nuevo código'), findsOneWidget);
      expect(api.issues, 2);
    },
  );

  testWidgets('a rejected address change keeps the original OTP usable', (
    tester,
  ) async {
    final api = VerificationPreviewApi();
    final first = await startEmail(api);
    api.serverTime = api.serverTime.add(const Duration(seconds: 61));
    await openVerifications(tester, api);
    await enter(
      tester,
      'Correo institucional',
      'corregido@students.universidad-a.example',
    );
    await press(tester, 'Solicitar un nuevo código');
    expect(find.text('Ya hay una solicitud en curso.'), findsOneWidget);
    expect(api.university.challenge!.id, first.challengeId);
    expect(find.text('Cancelar solicitud de correo'), findsOneWidget);
    await enter(tester, 'Código de seis dígitos', testOnlyOtp);
    await press(tester, 'Confirmar código');
    expect(find.text('Aprobada'), findsOneWidget);
  });

  testWidgets('limited resend still allows confirming the current OTP', (
    tester,
  ) async {
    final api = VerificationPreviewApi();
    await startEmail(api);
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
    await startEmail(api);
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
    'only explicit cancellation clears the fields and allows a new email after the account wait',
    (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(320, 640);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.view.resetPhysicalSize);
      final api = VerificationPreviewApi();
      final receipt = await startEmail(api);
      await openVerifications(tester, api);
      await enter(tester, 'Correo institucional', syntheticEmail);
      await enter(tester, 'Código de seis dígitos', testOnlyOtp);
      await press(tester, 'Cancelar solicitud de correo');
      expect(find.textContaining('dejarán de funcionar'), findsOneWidget);
      await press(tester, 'Volver');
      expect(api.cancellations, isEmpty);
      expect(find.text(testOnlyOtp), findsOneWidget);
      expect(find.text('Solicitar revisión manual'), findsNothing);

      await cancelEmail(tester);
      expect(api.cancellations, [receipt.verificationId]);
      expect(find.textContaining('Ya no hay una solicitud'), findsOneWidget);
      expect(find.text(syntheticEmail), findsNothing);
      expect(find.text('Confirmar código'), findsNothing);
      expect(find.text('Solicitar revisión manual'), findsOneWidget);
      expect(api.manualRequests, 0);
      final issue = find.widgetWithText(FilledButton, 'Solicitar código');
      expect(tester.widget<FilledButton>(issue).onPressed, isNull);
      api.serverTime = api.serverTime.add(const Duration(seconds: 59));
      await pressTooltip(tester, 'Actualizar estado');
      expect(tester.widget<FilledButton>(issue).onPressed, isNull);
      api.serverTime = api.serverTime.add(const Duration(seconds: 1));
      await pressTooltip(tester, 'Actualizar estado');
      const corrected = 'corregido@students.universidad-a.example';
      await enter(tester, 'Correo institucional', corrected);
      await press(tester, 'Solicitar código');
      expect(api.expectedIds, [null, null]);
      expect(api.lastEmail, corrected);
      expect(api.university.pending!.id, isNot(receipt.verificationId));
      expect(find.text('Confirmar código'), findsOneWidget);
      expect(find.text(testOnlyOtp), findsNothing);
    },
  );

  testWidgets(
    'expired code can be cancelled and manual review must be requested separately',
    (tester) async {
      final api = VerificationPreviewApi();
      await startEmail(api);
      api.serverTime = api.serverTime.add(const Duration(minutes: 10));
      await openVerifications(tester, api);
      expect(find.textContaining('El código venció'), findsOneWidget);
      expect(find.text('Confirmar código'), findsNothing);
      await cancelEmail(tester);
      expect(api.manualRequests, 0);
      await press(tester, 'Solicitar revisión manual');
      await press(tester, 'Confirmar solicitud');
      expect(api.manualRequests, 1);
      expect(
        find.textContaining('Solicitud de revisión pendiente'),
        findsOneWidget,
      );
      expect(find.text('Cancelar solicitud de correo'), findsNothing);
    },
  );

  testWidgets(
    'cancelling renewal preserves approval and the longer issue quota',
    (tester) async {
      final api = renewalApi();
      await startEmail(api);
      api.serverTime = api.serverTime.add(const Duration(seconds: 61));
      api.issueFailure = rateLimit(120);
      await openVerifications(tester, api);
      final validity = tester
          .widget<Text>(find.textContaining('Vigencia hasta'))
          .data!;
      await enter(tester, 'Correo institucional', syntheticEmail);
      await press(tester, 'Solicitar un nuevo código');
      await cancelEmail(tester);
      expect(find.text('Aprobada'), findsOneWidget);
      expect(find.text(validity), findsOneWidget);
      expect(find.textContaining('Renovación pendiente'), findsNothing);
      final issue = find.widgetWithText(FilledButton, 'Solicitar código');
      expect(tester.widget<FilledButton>(issue).onPressed, isNull);
      await tester.pump(const Duration(seconds: 60));
      expect(tester.widget<FilledButton>(issue).onPressed, isNull);
      await press(tester, 'Solicitar revisión manual');
      await press(tester, 'Confirmar solicitud');
      expect(api.manualRequests, 1);
      expect(find.textContaining('Renovación pendiente'), findsOneWidget);
    },
  );

  testWidgets(
    'uncommitted cancellation timeout keeps the pending form and never replays the POST',
    (tester) async {
      final api = VerificationPreviewApi()
        ..cancelFailure = const ApiException(ApiFailure.timeout);
      final receipt = await startEmail(api);
      await openVerifications(tester, api);
      await enter(tester, 'Correo institucional', syntheticEmail);
      final reads = api.reads;
      await cancelEmail(tester);
      expect(api.reads, reads + 1);
      expect(api.cancellations, [receipt.verificationId]);
      expect(find.text(syntheticEmail), findsOneWidget);
      expect(find.text('Confirmar código'), findsOneWidget);
      expect(find.text('Solicitar revisión manual'), findsNothing);
      expect(find.textContaining('Ya no hay una solicitud'), findsNothing);
    },
  );

  testWidgets(
    'lost committed cancellation waits for a successful GET before switching methods',
    (tester) async {
      final api = VerificationPreviewApi()
        ..cancelFailure = const ApiException(ApiFailure.timeout)
        ..cancelCommitsBeforeFailure = true;
      final receipt = await startEmail(api);
      await openVerifications(tester, api);
      await enter(tester, 'Correo institucional', syntheticEmail);
      api.readFailure = const ApiException(ApiFailure.connection);
      await cancelEmail(tester);
      expect(find.text('Solicitar revisión manual'), findsNothing);
      expect(find.text('Solicitar código'), findsNothing);
      expect(
        tester
            .widget<OutlinedButton>(
              find.widgetWithText(
                OutlinedButton,
                'Cancelar solicitud de correo',
              ),
            )
            .onPressed,
        isNull,
      );
      api.readFailure = null;
      await press(tester, 'Consultar estado');
      expect(api.cancellations, [receipt.verificationId]);
      expect(find.text(syntheticEmail), findsNothing);
      expect(find.text('Solicitar revisión manual'), findsOneWidget);
      expect(find.text('Cancelar solicitud de correo'), findsNothing);
    },
  );

  testWidgets(
    'a stale cancellation dialog cannot cancel another request after resume',
    (tester) async {
      final api = _ResumeApi();
      await startEmail(api);
      await openVerifications(tester, api);
      await press(tester, 'Cancelar solicitud de correo');
      api.university = const VerificationSummary(status: 'not_started');
      final replacement = await startEmail(api);
      api.delayRestore = true;
      await returnFromBackground(tester);
      if (find.text('Confirmar cancelación').evaluate().isNotEmpty) {
        await press(tester, 'Confirmar cancelación');
      }
      expect(api.cancellations, isEmpty);
      expect(api.university.pending!.id, replacement.verificationId);
    },
  );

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

  testWidgets('revalidating the same account retains independent OTP waits', (
    tester,
  ) async {
    final api = _ResumeApi();
    await api.issueUniversityCode(
      previewToken,
      syntheticEmail,
      expectedVerificationId: null,
    );
    api.serverTime = api.serverTime.add(const Duration(seconds: 61));
    api.issueFailure = rateLimit(90);
    api.confirmFailure = rateLimit(30);
    await openVerifications(tester, api);
    await enter(tester, 'Correo institucional', syntheticEmail);
    await press(tester, 'Solicitar un nuevo código');
    await enter(tester, 'Código de seis dígitos', testOnlyOtp);
    await press(tester, 'Confirmar código');
    final reads = api.reads;
    final restores = api.sessionChecks;
    api.delayRestore = true;
    await returnFromBackground(tester);
    expect(api.sessionChecks, restores + 1);
    expect(api.reads, reads + 1);
    final confirm = find.widgetWithText(FilledButton, 'Confirmar código');
    expect(tester.widget<FilledButton>(confirm).onPressed, isNull);
    expect(find.textContaining('Reenviar en'), findsOneWidget);
    await tester.pump(const Duration(seconds: 25));
    expect(tester.widget<FilledButton>(confirm).onPressed, isNotNull);
    expect(find.textContaining('Reenviar en'), findsOneWidget);
    await tester.pump(const Duration(seconds: 60));
    expect(find.text('Solicitar un nuevo código'), findsOneWidget);
    expect(api.issues, 2);
    expect(api.confirmations, 1);
  });

  testWidgets('a fast resume reconciles an expired OTP with the server', (
    tester,
  ) async {
    final api = VerificationPreviewApi();
    await api.issueUniversityCode(
      previewToken,
      syntheticEmail,
      expectedVerificationId: null,
    );
    await openVerifications(tester, api);
    final pending = api.university.pending;
    expect(find.text('Confirmar código'), findsOneWidget);
    final reads = api.reads;
    api.serverTime = api.serverTime.add(const Duration(minutes: 11));
    api.university = VerificationSummary(status: 'pending', pending: pending);
    await returnFromBackground(tester);
    expect(api.reads, reads + 1);
    expect(find.text('Confirmar código'), findsNothing);
    expect(find.text('Cancelar solicitud de correo'), findsOneWidget);
    expect(api.issues, 1);
  });

  testWidgets('a different account never inherits the previous wait', (
    tester,
  ) async {
    final api = _ResumeApi()..issueFailure = rateLimit(120);
    await openVerifications(tester, api);
    await press(tester, 'Verificar universidad');
    await enter(tester, 'Correo institucional', syntheticEmail);
    await press(tester, 'Solicitar código');
    final issue = find.widgetWithText(FilledButton, 'Solicitar código');
    expect(tester.widget<FilledButton>(issue).onPressed, isNull);
    api.delayRestore = true;
    api.user = const AuthUser(
      id: 'a0000000-0000-4000-8000-000000000002',
      loginEmail: 'segunda@ejemplo.test',
      profileComplete: true,
      universityId: 'b0000000-0000-4000-8000-000000000001',
      universityName: 'Universidad Sintética A',
    );
    await returnFromBackground(tester);
    await press(tester, 'Verificar universidad');
    expect(tester.widget<FilledButton>(issue).onPressed, isNotNull);
    expect(find.text(syntheticEmail), findsNothing);
  });

  test(
    'a 204 cancellation and subsequent GET preserve the account deadline',
    () async {
      final dio = Dio();
      addTearDown(() => dio.close(force: true));
      const id = 'c0000000-0000-4000-8000-000000000001';
      const empty = {
        'effectiveStatus': 'not_started',
        'activeApproval': null,
        'pendingRequest': null,
        'lastRejection': null,
      };
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            if (request.method == 'POST') {
              expect(
                request.uri.path,
                '/v1/verifications/university/requests/$id/cancel',
              );
              expect(request.data, isEmpty);
              handler.resolve(
                Response<Object?>(requestOptions: request, statusCode: 204),
              );
              return;
            }
            expect(request.uri.path, '/v1/me/verifications');
            handler.resolve(
              Response<Object?>(
                requestOptions: request,
                statusCode: 200,
                data: const {
                  'university': {
                    ...empty,
                    'activeChallenge': null,
                    'renewalAvailableAt': null,
                    'issueAvailableAt': '2026-12-21T15:01:00.000Z',
                  },
                  'age': empty,
                  'serverTime': '2026-12-21T15:00:43.000Z',
                },
              ),
            );
          },
        ),
      );
      final api = DioAuthApi(dio, Uri.parse('https://goplan.example/'));
      await api.cancelUniversityRequest(previewToken, id);
      final result = await api.ownVerifications(previewToken);
      expect(result.university.pending, isNull);
      expect(result.university.challenge, isNull);
      expect(
        result.university.issueAvailableAt!.difference(result.serverTime),
        const Duration(seconds: 17),
      );
    },
  );

  test('malformed verification metadata fails closed', () {
    expect(
      () => OwnVerifications.fromJson({
        'university': {
          'effectiveStatus': 'approved',
          'activeApproval': null,
          'activeChallenge': null,
          'issueAvailableAt': null,
          'renewalAvailableAt': null,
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
      await startEmail(api);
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
      const verification = 'c0000000-0000-4000-8000-000000000001';
      const challenge = 'c0000000-0000-4000-8000-000000000002';
      final denied = isA<ApiException>().having(
        (e) => e.statusCode,
        'status',
        302,
      );
      await expectLater(api.ownVerifications(previewToken), throwsA(denied));
      await expectLater(
        api.issueUniversityCode(
          previewToken,
          syntheticEmail,
          expectedVerificationId: null,
        ),
        throwsA(denied),
      );
      await expectLater(
        api.issueUniversityCode(
          previewToken,
          syntheticEmail,
          expectedVerificationId: verification,
        ),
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
        api.cancelUniversityRequest(previewToken, verification),
        throwsA(denied),
      );
      await expectLater(
        api.cancelUniversityRequest(previewToken, '../profile'),
        throwsA(isA<ApiException>()),
      );
      await expectLater(
        api.issueUniversityCode(
          previewToken,
          syntheticEmail,
          expectedVerificationId: 'invalid',
        ),
        throwsA(isA<ApiException>()),
      );
      await expectLater(
        api.confirmUniversityCode(previewToken, '../profile', testOnlyOtp),
        throwsA(isA<ApiException>()),
      );
      expect(received.map((r) => r.uri.path), [
        '/gateway/v1/me/verifications',
        '/gateway/v1/verifications/university/challenges',
        '/gateway/v1/verifications/university/challenges',
        '/gateway/v1/verifications/university/challenges/$challenge/confirm',
        '/gateway/v1/verifications/university/manual',
        '/gateway/v1/verifications/university/requests/$verification/cancel',
      ]);
      expect(received[1].data, {
        'institutionalEmail': syntheticEmail,
        'expectedVerificationId': null,
      });
      expect(received[2].data, {
        'institutionalEmail': syntheticEmail,
        'expectedVerificationId': verification,
      });
      expect(received.last.method, 'POST');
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
