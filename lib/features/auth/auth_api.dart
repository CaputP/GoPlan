import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../../core/network/api_client.dart';
import '../verification/verification_api.dart';

final sessionTokenPattern = RegExp(r'^[A-Za-z0-9_-]{43}$');
final _challengeNoncePattern = RegExp(r'^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$');

class AuthUser {
  const AuthUser({
    required this.id,
    required this.loginEmail,
    this.profileComplete = false,
    this.googlePhotoAvailable = false,
    this.givenNames,
    this.familyNames,
    this.photoRef,
    this.universityId,
    this.universityName,
    this.career,
    this.birthDate,
    this.semester,
    this.bio,
    this.universityStatus = 'not_started',
    this.ageStatus = 'not_started',
  });

  factory AuthUser.fromJson(Object? value) {
    if (value
        case {
          'id': final String id,
          'administrativeStatus': 'enabled',
          'profileComplete': final bool complete,
          'googlePhotoAvailable': final bool googlePhotoAvailable,
          'profile': {
            'loginEmail': final String email,
            'givenNames': final String? givenNames,
            'familyNames': final String? familyNames,
            'photoRef': final String? photoRef,
            'universityId': final String? universityId,
            'universityName': final String? universityName,
            'career': final String? career,
            'birthDate': final String? birthDate,
            'semester': final int? semester,
            'bio': final String? bio,
          },
          'verifications': {
            'university': {'effectiveStatus': final String universityStatus},
            'age': {'effectiveStatus': final String ageStatus},
          },
        }
        when id.isNotEmpty && email.isNotEmpty) {
      return AuthUser(
        id: id,
        loginEmail: email,
        profileComplete: complete,
        googlePhotoAvailable: googlePhotoAvailable,
        givenNames: givenNames,
        familyNames: familyNames,
        photoRef: photoRef,
        universityId: universityId,
        universityName: universityName,
        career: career,
        birthDate: birthDate,
        semester: semester,
        bio: bio,
        universityStatus: universityStatus,
        ageStatus: ageStatus,
      );
    }
    throw const ApiException(ApiFailure.invalidResponse);
  }

  final String id;
  final String loginEmail;
  final bool profileComplete;
  final bool googlePhotoAvailable;
  final String? givenNames;
  final String? familyNames;
  final String? photoRef;
  final String? universityId;
  final String? universityName;
  final String? career;
  final String? birthDate;
  final int? semester;
  final String? bio;
  final String universityStatus;
  final String ageStatus;

  String get displayName =>
      [givenNames, familyNames].whereType<String>().join(' ');

  AuthUser withVerificationStatuses(OwnVerifications verifications) => AuthUser(
    id: id,
    loginEmail: loginEmail,
    profileComplete: profileComplete,
    googlePhotoAvailable: googlePhotoAvailable,
    givenNames: givenNames,
    familyNames: familyNames,
    photoRef: photoRef,
    universityId: universityId,
    universityName: universityName,
    career: career,
    birthDate: birthDate,
    semester: semester,
    bio: bio,
    universityStatus: verifications.university.status,
    ageStatus: verifications.age.status,
  );
}

typedef AuthExchange = ({String token, AuthUser user});

abstract interface class AuthApi {
  Future<String> challenge(String verifierDigest);
  Future<AuthExchange> exchange(String googleIdToken, String verifier);
  Future<AuthUser> me(String token);
  Future<void> logout(String token);
}

class UniversityOption {
  const UniversityOption({required this.id, required this.name});

  final String id;
  final String name;
}

class UniversityPage {
  const UniversityPage({required this.items, this.nextCursor});

  factory UniversityPage.fromJson(Object? json) {
    if (json case {
      'items': final List<Object?> items,
      'nextCursor': final String? nextCursor,
    }) {
      final universities = <UniversityOption>[];
      final ids = <String>{};
      for (final value in items) {
        if (value case {'id': final String id, 'name': final String name}
            when id.isNotEmpty && name.trim().isNotEmpty && ids.add(id)) {
          universities.add(UniversityOption(id: id, name: name));
        } else {
          throw const ApiException(ApiFailure.invalidResponse);
        }
      }
      if (nextCursor == null || nextCursor.isNotEmpty) {
        return UniversityPage(items: universities, nextCursor: nextCursor);
      }
    }
    throw const ApiException(ApiFailure.invalidResponse);
  }

  final List<UniversityOption> items;
  final String? nextCursor;
}

abstract interface class ProfileApi {
  Future<AuthUser> updateProfile(String token, Map<String, Object?> patch);
  Future<UniversityPage> universities(String token, {String? cursor});
  Future<AuthUser> uploadPhoto(String token, Uint8List bytes, String mimeType);
  Future<AuthUser> useGooglePhoto(String token);
  Future<Uint8List?> readPhoto(String token);
}

class DioAuthApi implements AuthApi, ProfileApi, VerificationApi {
  const DioAuthApi(this._dio, this._backend);

  final Dio _dio;
  final Uri _backend;

  @override
  Future<String> challenge(String verifierDigest) async {
    final data = await _request(
      'v1/auth/google/challenge',
      method: 'POST',
      data: {'verifierDigest': verifierDigest},
      expectedStatus: 201,
    );
    if (data
        case {'nonce': final String nonce, 'expiresAt': final String expiresAt}
        when nonce.length == 43 &&
            _challengeNoncePattern.hasMatch(nonce) &&
            DateTime.tryParse(expiresAt)?.isUtc == true) {
      return nonce;
    }
    throw const ApiException(ApiFailure.invalidResponse);
  }

  @override
  Future<AuthExchange> exchange(String googleIdToken, String verifier) async {
    final data = await _request(
      'v1/auth/google',
      method: 'POST',
      data: {'idToken': googleIdToken, 'verifier': verifier},
    );
    if (data
        case {
          'accessToken': final String token,
          'tokenType': 'Bearer',
          'sessionScope': 'normal',
          'me': final Object? user,
        }
        when sessionTokenPattern.hasMatch(token)) {
      return (token: token, user: AuthUser.fromJson(user));
    }
    throw const ApiException(ApiFailure.invalidResponse);
  }

  @override
  Future<AuthUser> me(String token) async =>
      AuthUser.fromJson(await _request('v1/me', method: 'GET', token: token));

  @override
  Future<void> logout(String token) async {
    await _request(
      'v1/auth/logout',
      method: 'POST',
      token: token,
      expectedStatus: 204,
    );
  }

  @override
  Future<AuthUser> updateProfile(
    String token,
    Map<String, Object?> patch,
  ) async => AuthUser.fromJson(
    await _request('v1/me/profile', method: 'PATCH', token: token, data: patch),
  );

  @override
  Future<UniversityPage> universities(String token, {String? cursor}) async =>
      UniversityPage.fromJson(
        await _request(
          'v1/universities',
          method: 'GET',
          token: token,
          queryParameters: {'limit': '20', 'cursor': ?cursor},
        ),
      );

  @override
  Future<AuthUser> uploadPhoto(
    String token,
    Uint8List bytes,
    String mimeType,
  ) async => AuthUser.fromJson(
    await _request(
      'v1/me/profile/photo',
      method: 'PUT',
      token: token,
      data: bytes,
      contentType: mimeType,
    ),
  );

  @override
  Future<AuthUser> useGooglePhoto(String token) async => AuthUser.fromJson(
    await _request('v1/me/profile/photo/google', method: 'POST', token: token),
  );

  @override
  Future<Uint8List?> readPhoto(String token) async {
    try {
      final data = await _request(
        'v1/me/profile/photo',
        method: 'GET',
        token: token,
        responseType: ResponseType.bytes,
      );
      if (data is List<int> &&
          data.length >= 3 &&
          data.length <= 1024 * 1024 &&
          data[0] == 0xff &&
          data[1] == 0xd8 &&
          data[2] == 0xff) {
        return Uint8List.fromList(data);
      }
      throw const ApiException(ApiFailure.invalidResponse);
    } on ApiException catch (error) {
      if (error.statusCode == 404) return null;
      rethrow;
    }
  }

  @override
  Future<OwnVerifications> ownVerifications(String token) async =>
      OwnVerifications.fromJson(
        await _request('v1/me/verifications', method: 'GET', token: token),
      );

  @override
  Future<UniversityChallengeReceipt> issueUniversityCode(
    String token,
    String institutionalEmail, {
    required String? expectedVerificationId,
  }) async {
    if (expectedVerificationId != null &&
        !verificationIdPattern.hasMatch(expectedVerificationId)) {
      throw const ApiException(ApiFailure.http, statusCode: 400);
    }
    return UniversityChallengeReceipt.fromJson(
      await _request(
        'v1/verifications/university/challenges',
        method: 'POST',
        token: token,
        data: {
          'institutionalEmail': institutionalEmail,
          'expectedVerificationId': expectedVerificationId,
        },
        expectedStatus: 202,
      ),
    );
  }

  @override
  Future<void> cancelUniversityRequest(
    String token,
    String verificationId,
  ) async {
    if (!verificationIdPattern.hasMatch(verificationId)) {
      throw const ApiException(ApiFailure.http, statusCode: 400);
    }
    await _request(
      'v1/verifications/university/requests/$verificationId/cancel',
      method: 'POST',
      token: token,
      data: <String, Object?>{},
      expectedStatus: 204,
    );
  }

  @override
  Future<void> confirmUniversityCode(
    String token,
    String challengeId,
    String code,
  ) async {
    if (!verificationIdPattern.hasMatch(challengeId) ||
        !RegExp(r'^\d{6}$').hasMatch(code)) {
      throw const ApiException(ApiFailure.http, statusCode: 400);
    }
    final data = await _request(
      'v1/verifications/university/challenges/$challengeId/confirm',
      method: 'POST',
      token: token,
      data: {'code': code},
    );
    if (data case {
      'verification': {'type': 'university'},
      'summary': final Object? summary,
    }) {
      VerificationSummary.fromJson(summary, university: true);
      return;
    }
    throw const ApiException(ApiFailure.invalidResponse);
  }

  @override
  Future<void> requestUniversityReview(String token) async {
    final data = await _request(
      'v1/verifications/university/manual',
      method: 'POST',
      token: token,
      data: <String, Object?>{},
      expectedStatus: 201,
    );
    if (data
        case {
          'id': final String id,
          'type': 'university',
          'method': 'manual',
          'status': 'pending',
        }
        when verificationIdPattern.hasMatch(id)) {
      return;
    }
    throw const ApiException(ApiFailure.invalidResponse);
  }

  Future<Object?> _request(
    String path, {
    required String method,
    Object? data,
    String? token,
    Map<String, Object?>? queryParameters,
    String? contentType,
    ResponseType? responseType,
    int expectedStatus = 200,
  }) async {
    // Dio's browser transport follows redirects through XMLHttpRequest.
    if (kIsWeb) throw const ApiException(ApiFailure.connection);
    if (token != null && !sessionTokenPattern.hasMatch(token)) {
      throw const ApiException(ApiFailure.http, statusCode: 401);
    }
    try {
      // Fixed relative paths always resolve against the configured GoPlan API.
      // Credentials are request-local and redirects are refused for this flow.
      final target = _backend.resolve(path);
      final response = await _dio.requestUri<Object?>(
        queryParameters == null
            ? target
            : target.replace(queryParameters: queryParameters),
        data: data,
        options: Options(
          method: method,
          contentType: contentType,
          responseType: responseType,
          followRedirects: false,
          maxRedirects: 0,
          headers: {if (token != null) 'Authorization': 'Bearer $token'},
        ),
      );
      if (response.statusCode != expectedStatus) {
        throw ApiException.fromResponse(response);
      }
      return response.data;
    } on DioException catch (error) {
      throw ApiException.fromDio(error);
    }
  }
}
