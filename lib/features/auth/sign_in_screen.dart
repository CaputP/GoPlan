import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_svg/flutter_svg.dart';

import 'auth_controller.dart';

const _background = Color(0xFF0B0D14);
const _card = Color(0xFF151823);
const _border = Color(0xFF272B3B);
const _accent = Color(0xFFA78BFA);
const _soft = Color(0xFF211A34);
const _onSoft = Color(0xFFC4B5FD);
const _text = Color(0xFFF7F7FC);
const _secondary = Color(0xFFB7BAC8);
const _muted = Color(0xFFA4A8B7);
const _errorText = Color(0xFFFCA5A5);

class SignInScreen extends ConsumerWidget {
  const SignInScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authProvider);
    final google = ref.watch(googleIdentitySourceProvider);
    final controller = ref.read(authProvider.notifier);
    final checking = auth.phase == AuthPhase.checking;
    final retry = auth.phase == AuthPhase.restoreUnavailable;
    final notice =
        auth.notice ??
        (!google.available ? AuthNotice.googleUnavailable : null);

    return Scaffold(
      backgroundColor: _background,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, viewport) {
            final compact = viewport.maxWidth < 360;
            return SingleChildScrollView(
              child: Center(
                child: ConstrainedBox(
                  constraints: BoxConstraints(
                    maxWidth: 480,
                    minHeight: viewport.maxHeight,
                  ),
                  child: Padding(
                    padding: EdgeInsets.fromLTRB(
                      compact ? 20 : 24,
                      16,
                      compact ? 20 : 24,
                      28,
                    ),
                    child: IntrinsicHeight(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          _WelcomeBrand(compact: compact),
                          SizedBox(height: compact ? 28 : 32),
                          const Spacer(),
                          _WelcomeMessage(compact: compact),
                          const Spacer(),
                          const SizedBox(height: 32),
                          if (checking || retry)
                            FilledButton(
                              style: FilledButton.styleFrom(
                                backgroundColor: _accent,
                                foregroundColor: _background,
                                minimumSize: const Size.fromHeight(52),
                              ),
                              onPressed: checking ? null : controller.restore,
                              child: Semantics(
                                liveRegion: checking,
                                child: Text(
                                  checking
                                      ? 'Comprobando sesión…'
                                      : 'Reintentar',
                                  textAlign: TextAlign.center,
                                ),
                              ),
                            )
                          else
                            _GoogleButton(
                              onPressed: google.available
                                  ? controller.signIn
                                  : null,
                            ),
                          if (retry)
                            TextButton(
                              style: TextButton.styleFrom(
                                foregroundColor: _accent,
                                minimumSize: const Size(44, 48),
                              ),
                              onPressed: controller.logout,
                              child: const Text('Cerrar sesión local'),
                            ),
                          const SizedBox(height: 12),
                          const Text(
                            'Inicia sesión con tu cuenta Google. Verifica tu universidad después.',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              color: _muted,
                              fontSize: 12,
                              height: 1.5,
                            ),
                          ),
                          if (!checking && notice != null)
                            Padding(
                              padding: const EdgeInsets.only(top: 8),
                              child: Semantics(
                                liveRegion: true,
                                child: Text(
                                  notice.message,
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    color:
                                        notice == AuthNotice.googleUnavailable
                                        ? _secondary
                                        : _errorText,
                                    fontSize: 12,
                                    height: 1.5,
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}

class _WelcomeBrand extends StatelessWidget {
  const _WelcomeBrand({required this.compact});

  final bool compact;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        ExcludeSemantics(
          child: SizedBox(
            width: 43,
            height: 50,
            child: SvgPicture.asset('assets/brand/goplan-welcome-isotype.svg'),
          ),
        ),
        const SizedBox(width: 10),
        Flexible(
          child: Text.rich(
            TextSpan(
              children: [
                const TextSpan(text: 'Go'),
                const TextSpan(
                  text: 'Plan',
                  style: TextStyle(color: _accent),
                ),
              ],
            ),
            style: TextStyle(
              color: _text,
              fontSize: compact ? 26 : 28,
              fontWeight: FontWeight.w700,
              letterSpacing: -1.1,
            ),
          ),
        ),
      ],
    );
  }
}

class _WelcomeMessage extends StatelessWidget {
  const _WelcomeMessage({required this.compact});

  final bool compact;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: DecoratedBox(
            decoration: const ShapeDecoration(
              color: _soft,
              shape: StadiumBorder(),
            ),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
              child: Text(
                'TU COMUNIDAD UNIVERSITARIA',
                style: TextStyle(
                  color: _onSoft,
                  fontSize: 10,
                  height: 1.2,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
        ),
        SizedBox(height: compact ? 14 : 18),
        Semantics(
          header: true,
          child: Text(
            'Encuentra a los que faltan. Haz el plan.',
            style: TextStyle(
              color: _text,
              fontSize: compact ? 35 : 42,
              fontWeight: FontWeight.w700,
              letterSpacing: compact ? -1.4 : -1.68,
              height: 1.13,
            ),
          ),
        ),
        const SizedBox(height: 18),
        const Text(
          'Descubre actividades cerca de ti y únete a otros estudiantes para hacerlas realidad.',
          style: TextStyle(color: _secondary, fontSize: 16, height: 1.5),
        ),
        SizedBox(height: compact ? 16 : 18),
        const DecoratedBox(
          decoration: BoxDecoration(
            color: _card,
            borderRadius: BorderRadius.all(Radius.circular(16)),
            border: Border.fromBorderSide(BorderSide(color: _border)),
          ),
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Exclusivo para universitarios',
                  style: TextStyle(
                    color: _text,
                    fontSize: 14,
                    height: 1.35,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                SizedBox(height: 6),
                Text(
                  '18 años o más · Verificación requerida',
                  style: TextStyle(color: _muted, fontSize: 12, height: 1.5),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _GoogleButton extends StatelessWidget {
  const _GoogleButton({required this.onPressed});

  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    const outline = Color(0xFF747775);
    return FilledButton(
      onPressed: onPressed,
      style:
          FilledButton.styleFrom(
            minimumSize: const Size.fromHeight(52),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
            backgroundColor: Colors.white,
            disabledBackgroundColor: Colors.white,
            foregroundColor: const Color(0xFF1F1F1F),
            disabledForegroundColor: const Color(0xFF626662),
            shape: const StadiumBorder(),
            textStyle: const TextStyle(
              fontFamily: 'Google Sans',
              fontSize: 14,
              height: 20 / 14,
              fontWeight: FontWeight.w500,
              letterSpacing: 0,
            ),
          ).copyWith(
            side: WidgetStateProperty.resolveWith(
              (states) => states.contains(WidgetState.focused)
                  ? const BorderSide(color: _accent, width: 3)
                  : const BorderSide(color: outline),
            ),
          ),
      child: Row(
        children: [
          Image.asset(
            'assets/brand/google-g.png',
            width: 20,
            height: 20,
            excludeFromSemantics: true,
          ),
          const SizedBox(width: 10),
          const Expanded(
            child: Text('Continuar con Google', textAlign: TextAlign.center),
          ),
          const SizedBox(width: 30),
        ],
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
