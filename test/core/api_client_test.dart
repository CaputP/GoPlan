import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:goplan/core/network/api_client.dart';
import 'package:goplan/core/network/network_providers.dart';

void main() {
  test('the shared Dio client sets timeouts and disallows redirects', () {
    final container = ProviderContainer.test();
    final options = container.read(dioProvider).options;
    expect(options.connectTimeout, const Duration(seconds: 5));
    expect(options.sendTimeout, const Duration(seconds: 10));
    expect(options.receiveTimeout, const Duration(seconds: 10));
    expect(options.followRedirects, isFalse);
    expect(
      container.read(apiClientProvider),
      same(container.read(apiClientProvider)),
    );
  });

  test('rejects absolute and upward paths', () async {
    final dio = Dio(BaseOptions(baseUrl: 'https://example.test/v1/'));
    addTearDown(dio.close);
    final client = ApiClient(dio);
    await expectLater(
      client.getJson('https://other.test/health'),
      throwsArgumentError,
    );
    await expectLater(client.getJson('../health'), throwsArgumentError);
  });

  test(
    'JSON requests serialize numeric, boolean and repeated query values',
    () async {
      final dio = Dio(BaseOptions(baseUrl: 'https://example.test/v1/'));
      addTearDown(dio.close);
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            expect(request.uri.path, '/v1/health');
            expect(request.uri.queryParametersAll, {
              'page': ['1'],
              'enabled': ['true'],
              'tag': ['a', 'b'],
            });
            handler.resolve(
              Response(requestOptions: request, data: {'status': 'ok'}),
            );
          },
        ),
      );

      final result = await ApiClient(dio).getJson(
        'health',
        queryParameters: {
          'page': 1,
          'enabled': true,
          'tag': ['a', 'b'],
        },
      );
      expect(result, {'status': 'ok'});
    },
  );

  test('a non-object response maps to a typed error', () async {
    final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
    addTearDown(dio.close);
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (request, handler) {
          handler.resolve(Response(requestOptions: request, data: <Object?>[]));
        },
      ),
    );

    await expectLater(
      ApiClient(dio).getJson('health'),
      throwsA(
        isA<ApiException>().having(
          (error) => error.failure,
          'failure',
          ApiFailure.invalidResponse,
        ),
      ),
    );
  });

  for (final (type, failure, status) in [
    (DioExceptionType.connectionTimeout, ApiFailure.timeout, null),
    (DioExceptionType.connectionError, ApiFailure.connection, null),
    (DioExceptionType.cancel, ApiFailure.cancelled, null),
    (DioExceptionType.badResponse, ApiFailure.http, 503),
  ]) {
    test('maps ${type.name} without exposing response details', () async {
      final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
      addTearDown(dio.close);
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            handler.reject(
              DioException(
                requestOptions: request,
                type: type,
                response: status == null
                    ? null
                    : Response(
                        requestOptions: request,
                        statusCode: status,
                        data: 'example-internal-response',
                      ),
              ),
            );
          },
        ),
      );

      await expectLater(
        ApiClient(dio).getJson('health'),
        throwsA(
          isA<ApiException>()
              .having((error) => error.failure, 'failure', failure)
              .having((error) => error.statusCode, 'statusCode', status)
              .having(
                (error) => error.toString(),
                'message',
                isNot(contains('example-internal-response')),
              ),
        ),
      );
    });
  }
}
