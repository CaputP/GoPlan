import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:goplan/app/goplan_app.dart';
import 'package:goplan/core/network/api_client.dart';
import 'package:goplan/features/auth/auth_api.dart';
import 'package:goplan/features/auth/auth_controller.dart';
import 'package:goplan/features/profile/profile_image_picker.dart';
import 'package:goplan/features/profile/profile_widgets.dart';

import 'fixtures/profile_preview.dart';

Finder field(String label) => find.descendant(
  of: find.ancestor(of: find.text(label), matching: find.byType(ProfileField)),
  matching: find.byType(TextField),
);

Future<void> press(WidgetTester tester, String label) async {
  final control = find.text(label);
  await tester.ensureVisible(control);
  await tester.tap(control);
  await tester.pumpAndSettle();
}

Future<void> enter(WidgetTester tester, String label, String value) async {
  final input = field(label);
  await tester.ensureVisible(input);
  await tester.enterText(input, value);
  await tester.testTextInput.receiveAction(TextInputAction.done);
  await tester.pumpAndSettle();
}

ProviderContainer scopeOf(WidgetTester tester) =>
    ProviderScope.containerOf(tester.element(find.byType(GoPlanApp)));

void main() {
  setUpAll(() async {
    await (FontLoader(
      'Inter',
    )..addFont(rootBundle.load('assets/fonts/Inter.ttf'))).load();
  });

  test('photo media classification permits only declared byte signatures', () {
    expect(
      imageContentType(Uint8List.fromList([0xff, 0xd8, 0xff, 0xe0])),
      'image/jpeg',
    );
    expect(
      imageContentType(Uint8List.fromList([137, 80, 78, 71, 13, 10, 26, 10])),
      'image/png',
    );
    expect(
      imageContentType(
        Uint8List.fromList([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80]),
      ),
      'image/webp',
    );
    expect(
      imageContentType(Uint8List.fromList([71, 73, 70, 56, 57, 97])),
      isNull,
    );
    expect(imageContentType(Uint8List.fromList([0xff, 0xd8])), isNull);
    expect(imageContentType(Uint8List(0)), isNull);
  });

  testWidgets(
    'photo picker cancellation, invalid selection and upload failure preserve profile',
    (tester) async {
      final api = PreviewApi(user: previewWithoutPhoto);
      final picker = PreviewPhotoPicker();
      await tester.pumpWidget(
        profilePreview(api, PreviewStorage(), picker: picker),
      );
      await tester.pumpAndSettle();
      expect(find.text('Fotografía pendiente'), findsOneWidget);
      await press(tester, 'Elegir fotografía');
      expect(find.text('Guardar fotografía'), findsNothing);
      expect(api.photoUploads, 0);

      picker.failure = const FormatException('fixture');
      await press(tester, 'Elegir fotografía');
      expect(
        find.text('Selecciona una imagen JPEG, PNG o WebP de hasta 3 MB.'),
        findsOneWidget,
      );
      expect(api.photoUploads, 0);

      picker.failure = null;
      picker.selection = PickedProfilePhoto(
        (await api.readPhoto(previewToken))!,
        'image/jpeg',
      );
      await press(tester, 'Elegir fotografía');
      expect(find.text('Guardar fotografía'), findsOneWidget);
      expect(api.photoUploads, 0);

      api.uploadFailure = const ApiException(ApiFailure.http, statusCode: 415);
      await press(tester, 'Guardar fotografía');
      expect(api.user.photoRef, isNull);
      expect(
        find.text('Selecciona una imagen JPEG, PNG o WebP.'),
        findsOneWidget,
      );
      expect(find.text('Guardar fotografía'), findsOneWidget);
      api.uploadFailure = null;
      await press(tester, 'Guardar fotografía');
      expect(api.photoUploads, 2);
      expect(api.user.photoRef, previewUser.photoRef);
      expect(api.user.profileComplete, isFalse);
      expect(find.text('Fotografía guardada.'), findsOneWidget);
      expect(find.text('Guardar fotografía'), findsNothing);
    },
  );

  testWidgets(
    'server names prefill onboarding and edited names survive restore',
    (tester) async {
      final user = AuthUser.fromJson({
        'id': previewUser.id,
        'administrativeStatus': 'enabled',
        'profileComplete': false,
        'googlePhotoAvailable': false,
        'profile': {
          'loginEmail': previewUser.loginEmail,
          'givenNames': 'Nombre sintético',
          'familyNames': 'Apellido sintético',
          'photoRef': null,
          'universityId': null,
          'universityName': null,
          'career': null,
          'birthDate': null,
          'semester': null,
          'bio': null,
        },
        'verifications': {
          'university': {'effectiveStatus': 'not_started'},
          'age': {'effectiveStatus': 'not_started'},
        },
      });
      final api = PreviewApi(user: user);
      final storage = PreviewStorage();
      await tester.pumpWidget(profilePreview(api, storage));
      await tester.pumpAndSettle();

      String? value(String label) =>
          tester.widget<TextField>(field(label)).controller?.text;

      expect(find.text('Cuéntanos sobre ti'), findsOneWidget);
      expect(value('Nombres *'), 'Nombre sintético');
      expect(value('Apellidos *'), 'Apellido sintético');
      expect(api.patches, isEmpty);
      await enter(tester, 'Nombres *', 'Nombre editado');
      await enter(tester, 'Apellidos *', 'Apellido editado');

      // A same-account revalidation must keep unsaved input until the user
      // explicitly submits it.
      await scopeOf(tester).read(authProvider.notifier).restore();
      await tester.pumpAndSettle();
      expect(value('Nombres *'), 'Nombre editado');
      expect(value('Apellidos *'), 'Apellido editado');
      expect(api.patches, isEmpty);
      await press(tester, 'Guardar avance');
      expect(api.patches.single, {
        'givenNames': 'Nombre editado',
        'familyNames': 'Apellido editado',
      });
      expect(api.user.profileComplete, isFalse);

      await tester.pumpWidget(const SizedBox());
      await tester.pumpAndSettle();
      await tester.pumpWidget(profilePreview(api, storage));
      await tester.pumpAndSettle();
      expect(find.text('Cuéntanos sobre ti'), findsOneWidget);
      expect(value('Nombres *'), 'Nombre editado');
      expect(value('Apellidos *'), 'Apellido editado');
      expect(api.patches, hasLength(1));
    },
  );

  testWidgets(
    'QA-M1-064 validates field errors, retains and restores a draft',
    (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(390, 844);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.view.resetPhysicalSize);
      final storage = PreviewStorage();
      final api = PreviewApi();
      await tester.pumpWidget(profilePreview(api, storage));
      await tester.pumpAndSettle();
      expect(find.text('Cuéntanos sobre ti'), findsOneWidget);
      expect(
        tester.widget<TextField>(field('Correo de acceso')).readOnly,
        isTrue,
      );
      await press(tester, 'Continuar');
      expect(
        find.text('Introduce una fecha válida (AAAA-MM-DD).'),
        findsOneWidget,
      );
      expect(api.patches, isEmpty);

      api.updateFailure = const ApiException(
        ApiFailure.http,
        statusCode: 400,
        fieldErrors: {'birthDate': 'INVALID_DATE'},
      );
      await enter(tester, 'Fecha de nacimiento *', '2004-05-20');
      await press(tester, 'Continuar');
      expect(
        find.text('Introduce una fecha de nacimiento válida.'),
        findsOneWidget,
      );
      expect(
        tester
            .widget<TextField>(field('Fecha de nacimiento *'))
            .controller
            ?.text,
        '2004-05-20',
      );
      expect(api.user.profileComplete, isFalse);

      api.updateFailure = null;
      await press(tester, 'Continuar');
      expect(find.text('Tu vida universitaria'), findsOneWidget);
      expect(api.user.birthDate, '2004-05-20');
      expect(api.user.profileComplete, isFalse);

      // Destroy the app and create another provider scope retaining only the
      // stored session and server fixture; the route and fields come from /me.
      final previousMeRequests = api.meRequests;
      await tester.pumpWidget(const SizedBox());
      await tester.pumpAndSettle();
      await tester.pumpWidget(profilePreview(api, storage));
      await tester.pumpAndSettle();
      expect(api.meRequests, previousMeRequests + 1);
      expect(find.text('Tu vida universitaria'), findsOneWidget);
      expect(
        tester.widget<TextField>(field('Carrera *')).controller?.text,
        previewUser.career,
      );
      await press(tester, 'Guardar perfil');
      expect(
        find.text('Selecciona una universidad habilitada.'),
        findsOneWidget,
      );
      await press(tester, 'Cargar más universidades');
      final universitySelector = find.byType(DropdownButton<String>);
      await tester.ensureVisible(universitySelector);
      await tester.tap(universitySelector);
      await tester.pumpAndSettle();
      await press(tester, secondUniversity.name);
      await press(tester, 'Guardar perfil');
      expect(find.text('Mi perfil'), findsOneWidget);
      expect(find.text('Sin verificar'), findsNWidgets(2));
      expect(api.user.profileComplete, isTrue);
      expect(api.user.semester, isNull);
      expect(api.user.bio, isNull);
      expect(find.text(previewUser.loginEmail), findsNothing);

      await press(tester, 'Editar perfil');
      expect(find.text('Editar perfil'), findsOneWidget);
      await enter(tester, 'Carrera *', 'Ingeniería Informática');
      await enter(tester, 'Biografía (opcional)', 'Dato de prueba');
      await press(tester, 'Guardar cambios');
      expect(find.text('Mi perfil'), findsOneWidget);
      expect(find.text('Ingeniería Informática'), findsOneWidget);
      expect(api.user.bio, 'Dato de prueba');
      await press(tester, 'Cerrar sesión');
      expect(storage.current, isNull);
      expect(find.text(previewUser.loginEmail), findsNothing);
      expect(find.text('Continuar con Google'), findsOneWidget);
    },
  );

  testWidgets('ambiguous write requires a /me check before manual retry', (
    tester,
  ) async {
    final api = PreviewApi();
    await tester.pumpWidget(profilePreview(api, PreviewStorage()));
    await tester.pumpAndSettle();
    await enter(tester, 'Fecha de nacimiento *', '2004-05-20');
    api.updateFailure = const ApiException(ApiFailure.timeout);
    await press(tester, 'Continuar');
    expect(api.patches, hasLength(1));
    expect(find.text('Consultar perfil guardado'), findsOneWidget);
    expect(
      tester
          .widget<FilledButton>(find.widgetWithText(FilledButton, 'Continuar'))
          .onPressed,
      isNull,
    );
    final meRequests = api.meRequests;
    await press(tester, 'Consultar perfil guardado');
    expect(api.meRequests, meRequests + 1);
    expect(api.patches, hasLength(1));
    api.updateFailure = null;
    await press(tester, 'Continuar');
    expect(find.text('Tu vida universitaria'), findsOneWidget);
  });

  testWidgets('protected requests cannot publish a user after logout', (
    tester,
  ) async {
    final api = PreviewApi();
    final storage = PreviewStorage();
    await tester.pumpWidget(profilePreview(api, storage));
    await tester.pumpAndSettle();
    final scope = scopeOf(tester);
    final auth = scope.read(authProvider.notifier);
    final response = Completer<AuthUser>();
    final stale = auth.withProfileSession(
      previewUser.id,
      (_) => response.future,
    );
    final expectation = expectLater(
      stale,
      throwsA(
        isA<ApiException>().having(
          (error) => error.failure,
          'failure',
          ApiFailure.cancelled,
        ),
      ),
    );
    await tester.pump();
    await auth.logout();
    response.complete(previewUser);
    await expectation;
    await tester.pumpAndSettle();
    expect(scope.read(authProvider).phase, AuthPhase.signedOut);
    expect(find.text(previewUser.loginEmail), findsNothing);
  });
}
