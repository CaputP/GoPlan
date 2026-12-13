import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../../core/config/app_config.dart';

abstract interface class GoogleIdentitySource {
  static GoogleIdentitySource fromConfig(AppConfig config) {
    if (kDebugMode &&
        !kIsWeb &&
        defaultTargetPlatform == TargetPlatform.android &&
        config.allowsLocalGoogleOAuth) {
      return AndroidGoogleIdentitySource(config.googleOAuthWebClientId!);
    }
    return const DisabledGoogleIdentitySource();
  }

  bool get available;

  /// Supplies one Google ID token. Null denotes a user cancellation.
  Future<String?> requestIdToken(String nonce);
}

class GoogleIdentityUnavailable implements Exception {
  const GoogleIdentityUnavailable();
}

class DisabledGoogleIdentitySource implements GoogleIdentitySource {
  const DisabledGoogleIdentitySource();

  @override
  bool get available => false;

  @override
  Future<String?> requestIdToken(String nonce) async =>
      throw const GoogleIdentityUnavailable();
}

class AndroidGoogleIdentitySource implements GoogleIdentitySource {
  const AndroidGoogleIdentitySource(this._webClientId);

  static const _channel = MethodChannel('pe.goplan.app/google_identity');
  final String _webClientId;

  @override
  bool get available => true;

  @override
  Future<String?> requestIdToken(String nonce) async {
    try {
      final token = await _channel.invokeMethod<String>('requestIdToken', {
        'serverClientId': _webClientId,
        'nonce': nonce,
      });
      if (token != null && token.isEmpty) {
        throw const GoogleIdentityUnavailable();
      }
      return token;
    } on PlatformException {
      throw const GoogleIdentityUnavailable();
    } on MissingPluginException {
      throw const GoogleIdentityUnavailable();
    }
  }
}
