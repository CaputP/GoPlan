import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../features/foundation/diagnostics_screen.dart';
import '../features/foundation/home_screen.dart';

final routerProvider = Provider<GoRouter>((ref) {
  const diagnosticsPath = '/diagnostico';
  final router = GoRouter(
    routes: [
      GoRoute(
        path: '/',
        builder: (context, state) =>
            HomeScreen(openDiagnostics: () => context.push(diagnosticsPath)),
        routes: [
          GoRoute(
            path: 'diagnostico',
            builder: (context, state) => const DiagnosticsScreen(),
          ),
        ],
      ),
    ],
    errorBuilder: (context, state) => Scaffold(
      appBar: AppBar(title: const Text('Página no disponible')),
      body: Center(
        child: FilledButton(
          onPressed: () => context.go('/'),
          child: const Text('Volver al inicio'),
        ),
      ),
    ),
  );
  ref.onDispose(router.dispose);
  return router;
});
