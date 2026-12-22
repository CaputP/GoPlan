import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../core/network/network_providers.dart';
import '../features/auth/auth_controller.dart';
import '../features/auth/sign_in_screen.dart';
import '../features/foundation/diagnostics_screen.dart';
import '../features/foundation/home_screen.dart';
import '../features/profile/profile_screen.dart';
import '../features/verification/verification_screen.dart';

final routerProvider = Provider<GoRouter>((ref) {
  const diagnosticsPath = '/diagnostico';
  final diagnosticsEnabled = ref.watch(appConfigProvider).diagnosticsEnabled;
  final authRefresh = ValueNotifier(ref.read(authProvider));
  var pendingInitialRestore = true;
  ref.listen(authProvider, (_, next) => authRefresh.value = next);
  final router = GoRouter(
    refreshListenable: authRefresh,
    redirect: (context, state) {
      final phase = authRefresh.value.phase;
      final path = state.uri.path;
      if (pendingInitialRestore && phase != AuthPhase.checking) {
        pendingInitialRestore = false;
        if (path == '/' && phase == AuthPhase.signedIn) return '/cuenta';
      }
      if ((path == '/cuenta' ||
              path == '/cuenta/editar' ||
              path == '/cuenta/verificaciones') &&
          (phase == AuthPhase.signedOut ||
              phase == AuthPhase.restoreUnavailable)) {
        return '/acceso';
      }
      if (path == '/acceso' && phase == AuthPhase.signedIn) return '/cuenta';
      if ((path == '/cuenta/editar' || path == '/cuenta/verificaciones') &&
          phase == AuthPhase.signedIn &&
          authRefresh.value.user?.profileComplete != true) {
        return '/cuenta';
      }
      return null;
    },
    routes: [
      GoRoute(
        path: '/',
        builder: (context, state) => HomeScreen(
          openAccount: () => context.go('/cuenta'),
          openDiagnostics: diagnosticsEnabled
              ? () => context.push(diagnosticsPath)
              : null,
        ),
        routes: [
          GoRoute(path: 'acceso', builder: (_, _) => const SignInScreen()),
          GoRoute(
            path: 'cuenta',
            builder: (_, _) => const AccountScreen(),
            routes: [
              GoRoute(
                path: 'editar',
                builder: (_, _) => const AccountScreen(editing: true),
              ),
              GoRoute(
                path: 'verificaciones',
                builder: (_, _) => const VerificationScreen(),
              ),
            ],
          ),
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
  ref.onDispose(authRefresh.dispose);
  return router;
});
