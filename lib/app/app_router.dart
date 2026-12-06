import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../core/network/network_providers.dart';
import '../features/foundation/diagnostics_screen.dart';
import '../features/foundation/home_screen.dart';

final routerProvider = Provider<GoRouter>((ref) {
  const diagnosticsPath = '/diagnostico';
  final diagnosticsEnabled = ref.watch(appConfigProvider).diagnosticsEnabled;
  final router = GoRouter(
    routes: [
      GoRoute(
        path: '/',
        builder: (context, state) => HomeScreen(
          openDiagnostics: diagnosticsEnabled
              ? () => context.push(diagnosticsPath)
              : null,
        ),
        routes: [
          if (diagnosticsEnabled)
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
