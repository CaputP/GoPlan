enum AppEnvironment { development, test, production }

class AppConfig {
  const AppConfig._(
    this.environment,
    this.apiBaseUrl,
    this.googleOAuthWebClientId,
    this.googleOAuthEnabled,
  );

  factory AppConfig.fromEnvironment() => AppConfig.parse(
    appEnv: const String.fromEnvironment(
      'APP_ENV',
      defaultValue: bool.fromEnvironment('dart.vm.product')
          ? 'production'
          : 'development',
    ),
    apiBaseUrl: const bool.hasEnvironment('API_BASE_URL')
        ? const String.fromEnvironment('API_BASE_URL')
        : null,
    googleOAuthWebClientId: const String.fromEnvironment(
      'GOOGLE_OAUTH_WEB_CLIENT_ID',
    ),
    googleOAuthEnabled: const bool.fromEnvironment('GOOGLE_OAUTH_ENABLED'),
  );

  factory AppConfig.parse({
    required String appEnv,
    String? apiBaseUrl,
    String googleOAuthWebClientId = '',
    bool googleOAuthEnabled = false,
  }) {
    final environment = switch (appEnv) {
      'development' => AppEnvironment.development,
      'test' => AppEnvironment.test,
      'production' => AppEnvironment.production,
      _ => throw const FormatException(
        'APP_ENV debe ser development, test o production.',
      ),
    };
    final production = environment == AppEnvironment.production;
    final rawUrl = apiBaseUrl ?? (production ? '' : 'http://localhost:3000');
    final url = Uri.tryParse(rawUrl);
    if (url == null ||
        rawUrl.contains(RegExp(r'\s|\\')) ||
        !url.hasAuthority ||
        url.host.isEmpty ||
        RegExp(r'^[A-Za-z]+://[^/?#]*@').hasMatch(rawUrl) ||
        url.hasQuery ||
        url.hasFragment ||
        url.port < 1 ||
        url.port > 65535 ||
        !(url.scheme == 'https' || (!production && url.scheme == 'http'))) {
      throw const FormatException(
        'API_BASE_URL debe ser una URL HTTP(S) sin credenciales, query ni fragmento. Producción requiere HTTPS.',
      );
    }

    final baseUrl = url.path.endsWith('/')
        ? url
        : url.replace(path: '${url.path}/');
    if (googleOAuthWebClientId.isNotEmpty &&
        !RegExp(r'^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$')
            .hasMatch(googleOAuthWebClientId)) {
      throw const FormatException(
        'GOOGLE_OAUTH_WEB_CLIENT_ID debe ser un Client ID de Google.',
      );
    }
    return AppConfig._(
      environment,
      baseUrl,
      googleOAuthWebClientId.isEmpty ? null : googleOAuthWebClientId,
      googleOAuthEnabled,
    );
  }

  final AppEnvironment environment;
  final Uri apiBaseUrl;
  final String? googleOAuthWebClientId;
  final bool googleOAuthEnabled;

  bool get allowsLocalGoogleOAuth =>
      googleOAuthEnabled &&
      environment == AppEnvironment.development &&
      googleOAuthWebClientId != null &&
      const {'localhost', '127.0.0.1', '::1'}.contains(apiBaseUrl.host);

  bool get diagnosticsEnabled =>
      environment != AppEnvironment.production &&
      !const bool.fromEnvironment('dart.vm.product');
}
