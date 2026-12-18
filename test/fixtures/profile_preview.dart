import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:goplan/app/goplan_app.dart';
import 'package:goplan/core/config/app_config.dart';
import 'package:goplan/core/network/api_client.dart';
import 'package:goplan/core/network/network_providers.dart';
import 'package:goplan/features/auth/auth_api.dart';
import 'package:goplan/features/auth/auth_controller.dart';
import 'package:goplan/features/auth/session_storage.dart';
import 'package:goplan/features/profile/profile_image_picker.dart';

// Entry point for local Android screenshots with synthetic data. The normal
// application entry point never imports this file or uses these providers.
const previewBackend = 'https://preview.example.test/';
const previewToken = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const previewUniversity = UniversityOption(
  id: 'b0000000-0000-4000-8000-000000000001',
  name: 'Universidad Sintética A',
);
const secondUniversity = UniversityOption(
  id: 'b0000000-0000-4000-8000-000000000002',
  name: 'Universidad Sintética B',
);
const previewUser = AuthUser(
  id: 'a0000000-0000-4000-8000-000000000001',
  loginEmail: 'alex@ejemplo.test',
  givenNames: 'Alex',
  familyNames: 'Ejemplo',
  career: 'Ingeniería de Sistemas',
  photoRef: 'photo:e0000000-0000-4000-8000-000000000001',
  googlePhotoAvailable: true,
);

const previewWithoutPhoto = AuthUser(
  id: 'a0000000-0000-4000-8000-000000000001',
  loginEmail: 'alex@ejemplo.test',
  givenNames: 'Alex',
  familyNames: 'Ejemplo',
  birthDate: '2004-05-20',
  career: 'Ingeniería de Sistemas',
  googlePhotoAvailable: true,
);

class PreviewPhotoPicker implements ProfilePhotoPicker {
  PickedProfilePhoto? selection;
  FormatException? failure;

  @override
  Future<PickedProfilePhoto?> choose() async {
    if (failure != null) throw failure!;
    return selection;
  }
}

class PreviewStorage implements SessionStorage {
  PreviewStorage({
    this.current = (token: previewToken, backend: previewBackend),
  });

  StoredSession? current;

  @override
  Future<StoredSession?> read() async => current;

  @override
  Future<void> save(StoredSession session) async => current = session;

  @override
  Future<void> clear() async => current = null;
}

class PreviewApi implements AuthApi, ProfileApi {
  PreviewApi({this.user = previewUser});

  AuthUser user;
  ApiException? updateFailure;
  ApiException? uploadFailure;
  int photoUploads = 0;
  final patches = <Map<String, Object?>>[];
  int meRequests = 0;

  void _checkToken(String token) {
    if (token != previewToken) {
      throw const ApiException(ApiFailure.http, statusCode: 401);
    }
  }

  @override
  Future<String> challenge(String verifierDigest) async =>
      throw const ApiException(ApiFailure.http, statusCode: 503);

  @override
  Future<AuthExchange> exchange(String googleIdToken, String verifier) async =>
      throw const ApiException(ApiFailure.http, statusCode: 503);

  @override
  Future<AuthUser> me(String token) async {
    _checkToken(token);
    meRequests++;
    return user;
  }

  @override
  Future<void> logout(String token) async => _checkToken(token);

  @override
  Future<AuthUser> updateProfile(
    String token,
    Map<String, Object?> patch,
  ) async {
    _checkToken(token);
    patches.add(Map.of(patch));
    if (updateFailure != null) throw updateFailure!;
    return _apply(patch);
  }

  AuthUser _apply(Map<String, Object?> patch) {
    final givenNames = patch['givenNames'] as String? ?? user.givenNames;
    final familyNames = patch['familyNames'] as String? ?? user.familyNames;
    final birthDate = patch['birthDate'] as String? ?? user.birthDate;
    final career = patch['career'] as String? ?? user.career;
    final universityId = patch['universityId'] as String? ?? user.universityId;
    final universityName = switch (universityId) {
      null => null,
      final id when id == previewUniversity.id => previewUniversity.name,
      final id when id == secondUniversity.id => secondUniversity.name,
      _ => user.universityName,
    };
    final photoRef = patch['photoRef'] as String? ?? user.photoRef;
    user = AuthUser(
      id: user.id,
      loginEmail: user.loginEmail,
      profileComplete: [
        givenNames,
        familyNames,
        birthDate,
        career,
        universityId,
        photoRef,
      ].every((field) => field != null),
      givenNames: givenNames,
      familyNames: familyNames,
      birthDate: birthDate,
      career: career,
      universityId: universityId,
      universityName: universityName,
      photoRef: photoRef,
      googlePhotoAvailable: user.googlePhotoAvailable,
      bio: patch.containsKey('bio') ? patch['bio'] as String? : user.bio,
    );
    return user;
  }

  @override
  Future<UniversityPage> universities(String token, {String? cursor}) async {
    _checkToken(token);
    return cursor == null
        ? const UniversityPage(items: [previewUniversity], nextCursor: 'second')
        : const UniversityPage(items: [secondUniversity]);
  }

  @override
  Future<AuthUser> uploadPhoto(
    String token,
    Uint8List bytes,
    String mimeType,
  ) async {
    _checkToken(token);
    photoUploads++;
    if (uploadFailure != null) throw uploadFailure!;
    return _apply({'photoRef': previewUser.photoRef});
  }

  @override
  Future<AuthUser> useGooglePhoto(String token) async {
    _checkToken(token);
    return _apply({'photoRef': previewUser.photoRef});
  }

  @override
  Future<Uint8List?> readPhoto(String token) async {
    _checkToken(token);
    return base64Decode(
      '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0a'
      'HBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIy'
      'MjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCABgAGADASIA'
      'AhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQA'
      'AAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3'
      'ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWm'
      'p6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEA'
      'AwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSEx'
      'BhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElK'
      'U1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3'
      'uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDzeiii'
      'vTNAooooAKKKKACiiigAooooAKKKKACiiigAooooA2PDvh658Q3/AJER2QpzLKRkIP8AE9hXq2ne'
      'EdE02ILHYxzOBzJOodj+fA/DFVPANklp4VgkA/eXDNK5/HA/QCunreEUlcTZk3nhjRb6IpNptuOM'
      'Bo0CMPxGK8w8V+E5fD0yyxM0tjIcI56qf7rf4969lrL8R2Sah4evrdwDmFmX2YDIP5inKKaEmeE0'
      'UUVzlBRRRQAUUUUAFFFFAHr/AMPtQS78Mx24P721Yo49iSQf1x+FdXXg+ia3d6Dfi6tSDkYeNvuu'
      'voa9P07x9ol7EPPma0lxykqnH4MOP5VtCatZiaOprI8Uagmm+HL2dzhmjMcY9WYYH+P4VTvPHOgW'
      'kRZbzz3xwkKkk/j0/WvNPEvie68RXSl18q2jP7qEHOPc+ppymkgSMOiiisBhRRRQAUUUUAFFFd54'
      'H8HpfKuq6lHmAH9xCw4fH8R9vbv/ADaTbsBiaH4N1XW1EyILe2PSabIDf7o6n+XvXY23wx01EH2q'
      '9upX7+XtQH8ME/rXcAYGB0orZU0hXOKn+GekOp8m6vI27ZZWH5Y/rXK6z4B1XS42mgK3sC9TECHA'
      '9Sv+Ga9foocIsVz51or0/wAbeD47qGXVdOj23K/NNEo4kHcgf3v5/WvMKxlFplBRRRSAKKKKANLQ'
      'dLbWdatrEEhZGy7Dso5P6V7tHGkUaxxqFRAFVQOAB2rzX4X2ivf392R80Uaxr/wIkn/0H9a9Mram'
      'tLiYUUUVoIKKKKACvGfG2jjSPEMhjULb3P72MDoM9R+B/QivZq4b4nWivo9pd/xxT7PwYHP6qKio'
      'roaPLqKKKwGFFFFAHpPwtK/ZtSX+IPGT9MN/9evQa8s+Gd8IdaubNjgXMW4e7L/9YtXqdb0/hJYU'
      'UUVYBRRRQAVyXxGKjwrg9TOgH15rra4D4n3oW0sbAHl3MzD0AGB/6EfyqZ/CCPNKKKK5yj//2Q==',
    );
  }
}

Widget profilePreview(
  PreviewApi api,
  PreviewStorage storage, {
  ProfilePhotoPicker? picker,
}) => ProviderScope(
  overrides: [
    appConfigProvider.overrideWithValue(
      AppConfig.parse(appEnv: 'test', apiBaseUrl: previewBackend),
    ),
    authApiProvider.overrideWithValue(api),
    profileApiProvider.overrideWithValue(api),
    sessionStorageProvider.overrideWithValue(storage),
    if (picker != null) profilePhotoPickerProvider.overrideWithValue(picker),
  ],
  child: const GoPlanApp(),
);

void main() => runApp(profilePreview(PreviewApi(), PreviewStorage()));
