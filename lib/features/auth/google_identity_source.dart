abstract interface class GoogleIdentitySource {
  bool get available;

  /// Supplies one Google ID token. Null denotes a user cancellation.
  Future<String?> requestIdToken();
}

class GoogleIdentityUnavailable implements Exception {
  const GoogleIdentityUnavailable();
}

/// Production has no path to request a Google ID token until replay controls
/// are approved and verified. Only test composition supplies another source.
class DisabledGoogleIdentitySource implements GoogleIdentitySource {
  const DisabledGoogleIdentitySource();

  @override
  bool get available => false;

  @override
  Future<String?> requestIdToken() async =>
      throw const GoogleIdentityUnavailable();
}
