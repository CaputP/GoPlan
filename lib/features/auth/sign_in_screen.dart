import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_svg/flutter_svg.dart';

import 'auth_controller.dart';

class SignInScreen extends ConsumerWidget {
  const SignInScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authProvider);
    final google = ref.watch(googleIdentitySourceProvider);
    final controller = ref.read(authProvider.notifier);
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final checking = auth.phase == AuthPhase.checking;
    final retry = auth.phase == AuthPhase.restoreUnavailable;
    return Scaffold(
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) => Align(
            alignment: Alignment.topCenter,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 390),
              child: ListView(
                padding: const EdgeInsets.fromLTRB(24, 16, 24, 24),
                children: [
                  Align(
                    alignment: const Alignment(-.31, 0),
                    child: SizedBox(
                      width: 150,
                      height: 154,
                      child: Semantics(
                        label: 'GoPlan',
                        excludeSemantics: true,
                        child: Stack(
                          clipBehavior: Clip.none,
                          children: [
                            Positioned(
                              left: 36.8,
                              top: 0,
                              width: 116.4,
                              height: 140,
                              child: SvgPicture.asset(
                                'assets/brand/goplan-welcome-isotype.svg',
                              ),
                            ),
                            Positioned(
                              left: 15,
                              top: 108,
                              width: 120,
                              height: 41,
                              child: ColoredBox(
                                color: Colors.white,
                                child: Center(
                                  child: Text.rich(
                                    TextSpan(
                                      style: theme.textTheme.headlineLarge
                                          ?.copyWith(
                                            fontSize: 34,
                                            height: 1.2,
                                            color: colors.onSurface,
                                          ),
                                      children: [
                                        const TextSpan(text: 'Go'),
                                        TextSpan(
                                          text: 'Plan',
                                          style: TextStyle(
                                            color: colors.primary,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  ConstrainedBox(
                    constraints: const BoxConstraints(minHeight: 105),
                    child: Align(
                      alignment: Alignment.topLeft,
                      child: Text(
                        'Encuentra las personas que te faltan para hacer el Plan.',
                        style: theme.textTheme.headlineMedium,
                      ),
                    ),
                  ),
                  ConstrainedBox(
                    constraints: const BoxConstraints(minHeight: 105),
                    child: Align(
                      alignment: Alignment.topLeft,
                      child: Text(
                        'Actividades reales, cerca de ti, dentro de una comunidad universitaria verificada.',
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: colors.onSurfaceVariant,
                        ),
                      ),
                    ),
                  ),
                  AspectRatio(
                    aspectRatio: 342 / 190,
                    child: SvgPicture.asset(
                      'assets/brand/goplan-welcome-visual.svg',
                      excludeFromSemantics: true,
                    ),
                  ),
                  SizedBox(height: constraints.maxHeight >= 760 ? 122 : 32),
                  FilledButton(
                    style: FilledButton.styleFrom(
                      foregroundColor: colors.onSurface,
                      textStyle: theme.textTheme.labelLarge?.copyWith(
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                    onPressed: checking
                        ? null
                        : retry
                        ? controller.restore
                        : google.available
                        ? controller.signIn
                        : null,
                    child: Text(
                      checking
                          ? 'Comprobando sesión…'
                          : retry
                          ? 'Reintentar'
                          : 'Continuar con Google',
                    ),
                  ),
                  if (retry)
                    TextButton(
                      onPressed: controller.logout,
                      child: const Text('Cerrar sesión local'),
                    ),
                  if (!checking && (auth.notice != null || !google.available))
                    Padding(
                      padding: const EdgeInsets.only(top: 12),
                      child: Text(
                        (auth.notice ?? AuthNotice.googleUnavailable).message,
                        textAlign: TextAlign.center,
                        style: theme.textTheme.bodySmall,
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).user;
    return Scaffold(
      appBar: AppBar(title: const Text('Mi cuenta')),
      body: Center(
        child: user == null
            ? const CircularProgressIndicator()
            : Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(user.loginEmail),
                  const SizedBox(height: 20),
                  OutlinedButton(
                    onPressed: ref.read(authProvider.notifier).logout,
                    child: const Text('Cerrar sesión'),
                  ),
                ],
              ),
      ),
    );
  }
}
