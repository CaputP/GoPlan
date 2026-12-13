import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../../core/network/api_client.dart';

final sessionTokenPattern = RegExp(r'^[A-Za-z0-9_-]{43}$');

class AuthUser {
  const AuthUser({required this.id, required this.loginEmail});

  factory AuthUser.fromJson(Object? value) {
    if (value
        case {
          'id': final String id,
          'administrativeStatus': 'enabled',
          'profile': {'loginEmail': final String email},
        }
        when id.isNotEmpty && email.isNotEmpty) {
      return AuthUser(id: id, loginEmail: email);
    }
    throw const ApiException(ApiFailure.invalidResponse);
  }

  final String id;
  final String loginEmail;
}

typedef AuthExchange = ({String token, AuthUser user});

abstract interface class AuthApi {
  Future<AuthExchange> exchange(String googleIdToken);
  Future<AuthUser> me(String token);
  Future<void> logout(String token);
}

class DioAuthApi implements AuthApi {
  const DioAuthApi(this._dio, this._backend);

  final Dio _dio;
  final Uri _backend;

  @override
  Future<AuthExchange> exchange(String googleIdToken) async {
    final data = await _request(
      'v1/auth/google',
      method: 'POST',
      data: {'idToken': googleIdToken},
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

  Future<Object?> _request(
    String path, {
    required String method,
    Map<String, String>? data,
    String? token,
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
      final response = await _dio.requestUri<Object?>(
        _backend.resolve(path),
        data: data,
        options: Options(
          method: method,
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
