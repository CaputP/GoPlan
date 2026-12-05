import 'package:dio/dio.dart';

enum ApiFailure {
  timeout,
  connection,
  cancelled,
  http,
  invalidResponse,
  unknown,
}

class ApiException implements Exception {
  const ApiException(this.failure, {this.statusCode});

  factory ApiException.fromDio(DioException error) => switch (error.type) {
    DioExceptionType.connectionTimeout ||
    DioExceptionType.sendTimeout ||
    DioExceptionType.receiveTimeout => const ApiException(ApiFailure.timeout),
    DioExceptionType.connectionError || DioExceptionType.badCertificate =>
      const ApiException(ApiFailure.connection),
    DioExceptionType.cancel => const ApiException(ApiFailure.cancelled),
    DioExceptionType.badResponse => ApiException(
      ApiFailure.http,
      statusCode: error.response?.statusCode,
    ),
    DioExceptionType.unknown when error.error is FormatException =>
      const ApiException(ApiFailure.invalidResponse),
    DioExceptionType.unknown => const ApiException(ApiFailure.unknown),
    _ => const ApiException(ApiFailure.unknown),
  };

  final ApiFailure failure;
  final int? statusCode;

  String get message => switch (failure) {
    ApiFailure.timeout => 'El servicio tardó demasiado en responder.',
    ApiFailure.connection => 'No se pudo conectar con la API.',
    ApiFailure.cancelled => 'Se canceló la consulta.',
    ApiFailure.http => 'La API devolvió un error HTTP.',
    ApiFailure.invalidResponse => 'La API devolvió una respuesta inesperada.',
    ApiFailure.unknown => 'Ocurrió un error al consultar la API.',
  };

  @override
  String toString() => message;
}

class ApiClient {
  const ApiClient(this._dio);

  final Dio _dio;

  Future<Map<String, Object?>> getJson(
    String path, {
    Map<String, Object?>? queryParameters,
    CancelToken? cancelToken,
  }) async {
    final segments = path.split('/');
    if (segments.any(
      (segment) => segment.isEmpty || segment == '.' || segment == '..',
    )) {
      throw ArgumentError('Se requiere una ruta relativa a la API.');
    }
    final relative = Uri(pathSegments: segments);
    final uri = Uri.parse(_dio.options.baseUrl).resolveUri(relative);

    try {
      final response = await _dio.get<Object?>(
        uri.toString(),
        queryParameters: queryParameters,
        cancelToken: cancelToken,
      );
      final data = response.data;
      if (data is Map<String, Object?>) return data;
      throw const ApiException(ApiFailure.invalidResponse);
    } on DioException catch (error) {
      throw ApiException.fromDio(error);
    }
  }
}
