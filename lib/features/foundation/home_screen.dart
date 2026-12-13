import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../../core/widgets/goplan_card.dart';

class HomeScreen extends StatelessWidget {
  const HomeScreen({this.openDiagnostics, this.openAccount, super.key});

  final VoidCallback? openDiagnostics;
  final VoidCallback? openAccount;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      body: SafeArea(
        child: Align(
          alignment: Alignment.topCenter,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 480),
            child: ListView(
              padding: const EdgeInsets.fromLTRB(24, 32, 24, 24),
              children: [
                Center(
                  child: SvgPicture.asset(
                    'assets/brand/goplan-isotype.svg',
                    height: 98,
                    excludeFromSemantics: true,
                  ),
                ),
                const SizedBox(height: 10),
                Text.rich(
                  TextSpan(
                    children: [
                      const TextSpan(text: 'Go'),
                      TextSpan(
                        text: 'Plan',
                        style: TextStyle(color: theme.colorScheme.primary),
                      ),
                    ],
                  ),
                  textAlign: TextAlign.center,
                  style: theme.textTheme.headlineLarge?.copyWith(fontSize: 34),
                ),
                const SizedBox(height: 44),
                Text('Base móvil', style: theme.textTheme.headlineMedium),
                if (openAccount != null)
                  OutlinedButton(
                    onPressed: openAccount,
                    child: const Text('Mi cuenta'),
                  ),
                if (openDiagnostics != null) ...[
                  const SizedBox(height: 20),
                  const GoPlanCard(
                    icon: Icons.monitor_heart_outlined,
                    title: 'Diagnóstico técnico',
                    child: Text('Consulta el estado de la API y de PostGIS.'),
                  ),
                  const SizedBox(height: 20),
                  FilledButton(
                    onPressed: openDiagnostics,
                    child: const Text('Abrir diagnóstico'),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
