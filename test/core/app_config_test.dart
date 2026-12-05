import 'package:flutter_test/flutter_test.dart';
import 'package:goplan/core/config/app_config.dart';

void main() {
  test('development and test can use the local API by default', () {
    for (final environment in ['development', 'test']) {
      final config = AppConfig.parse(appEnv: environment);
      expect(config.environment.name, environment);
      expect(config.apiBaseUrl.toString(), 'http://localhost:3000/');
    }
  });

  test('production requires an explicit HTTPS URL', () {
    for (final url in [null, 'http://example.test']) {
      expect(
        () => AppConfig.parse(appEnv: 'production', apiBaseUrl: url),
        throwsFormatException,
      );
    }
    final config = AppConfig.parse(
      appEnv: 'production',
      apiBaseUrl: 'https://example.test/v1',
    );
    expect(config.apiBaseUrl.toString(), 'https://example.test/v1/');
  });

  test('unknown environments are rejected', () {
    expect(() => AppConfig.parse(appEnv: 'unknown'), throwsFormatException);
  });

  for (final url in [
    '',
    '/relative',
    'file:///private',
    'https://example.test:65536',
    'https://user:example-password@example.test',
    'https://@example.test',
    'https://example.test/?example-query',
    'https://example.test/#example-fragment',
  ]) {
    test('rejects invalid API URL ${url.isEmpty ? "(empty)" : url}', () {
      expect(
        () => AppConfig.parse(appEnv: 'development', apiBaseUrl: url),
        throwsFormatException,
      );
    });
  }
}
