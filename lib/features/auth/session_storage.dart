import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

typedef StoredSession = ({String token, String backend});

abstract interface class SessionStorage {
  Future<StoredSession?> read();
  Future<void> save(StoredSession session);
  Future<void> clear();
}

class SecureSessionStorage implements SessionStorage {
  const SecureSessionStorage(this._storage);

  static const _key = 'goplan_session';
  final FlutterSecureStorage _storage;

  @override
  Future<StoredSession?> read() async {
    final value = await _storage.read(key: _key);
    if (value == null) return null;
    if (jsonDecode(value) case {
      'token': final String token,
      'backend': final String backend,
    }) {
      return (token: token, backend: backend);
    }
    throw const FormatException('Sesión local no válida.');
  }

  @override
  Future<void> save(StoredSession session) => _storage.write(
    key: _key,
    value: jsonEncode({'token': session.token, 'backend': session.backend}),
  );

  @override
  Future<void> clear() => _storage.delete(key: _key);
}
