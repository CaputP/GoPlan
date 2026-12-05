import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/network/network_providers.dart';
import '../../core/widgets/goplan_card.dart';

final apiHealthProvider = FutureProvider.autoDispose<void>((ref) async {
  final cancellation = CancelToken();
  ref.onDispose(cancellation.cancel);
  final result = await ref
      .watch(apiClientProvider)
      .getJson('health', cancelToken: cancellation);
  if (result['status'] != 'ok' || result['service'] != 'goplan-api') {
    throw const ApiException(ApiFailure.invalidResponse);
  }
}, retry: (_, _) => null);

class DiagnosticsScreen extends ConsumerStatefulWidget {
  const DiagnosticsScreen({super.key});

  @override
  ConsumerState<DiagnosticsScreen> createState() => _DiagnosticsScreenState();
}

class _DiagnosticsScreenState extends ConsumerState<DiagnosticsScreen> {
  bool _requested = false;

  @override
  Widget build(BuildContext context) {
    final config = ref.watch(appConfigProvider);
    final health = _requested ? ref.watch(apiHealthProvider) : null;
    final status =
        health?.when(
          skipLoadingOnRefresh: false,
          data: (_) => 'API disponible.',
          error: (error, _) => error is ApiException
              ? error.message
              : 'No se pudo consultar la API.',
          loading: () => 'Consultando la API…',
        ) ??
        'Comprueba que el servicio HTTP está disponible.';

    return Scaffold(
      appBar: AppBar(
        title: const Text('Diagnóstico técnico'),
        leading: const BackButton(),
      ),
      body: SafeArea(
        child: Align(
          alignment: Alignment.topCenter,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 480),
            child: ListView(
              padding: const EdgeInsets.all(24),
              children: [
                GoPlanCard(
                  icon: Icons.dns_outlined,
                  title: 'API de GoPlan',
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Entorno: ${config.environment.name}'),
                      const SizedBox(height: 8),
                      Semantics(liveRegion: true, child: Text(status)),
                    ],
                  ),
                ),
                const SizedBox(height: 20),
                FilledButton(
                  onPressed: health?.isLoading == true ? null : _checkHealth,
                  child: const Text('Comprobar API'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _checkHealth() {
    if (_requested) {
      ref.invalidate(apiHealthProvider);
    } else {
      setState(() => _requested = true);
    }
  }
}
