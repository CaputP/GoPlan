import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/network/network_providers.dart';
import '../../core/widgets/goplan_card.dart';

Future<Map<String, Object?>> _probe(Ref ref, String path) {
  final cancellation = CancelToken();
  ref.onDispose(cancellation.cancel);
  return ref.watch(apiClientProvider).getJson(path, cancelToken: cancellation);
}

final _apiHealthProvider = FutureProvider.autoDispose<void>((ref) async {
  final result = await _probe(ref, 'health');
  if (result['status'] != 'ok' || result['service'] != 'goplan-api') {
    throw const ApiException(ApiFailure.invalidResponse);
  }
}, retry: (_, _) => null);

final _postgisProvider = FutureProvider.autoDispose<bool>((ref) async {
  try {
    final result = await _probe(ref, 'ready');
    if (result['status'] == 'ready' && result['database'] == 'up') return true;
    throw const ApiException(ApiFailure.invalidResponse);
  } on ApiException catch (error) {
    if (error.failure == ApiFailure.http && error.statusCode == 503) {
      return false;
    }
    rethrow;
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
    final health = _requested ? ref.watch(_apiHealthProvider) : null;
    final postgis = _requested ? ref.watch(_postgisProvider) : null;
    final loading =
        (health?.isLoading ?? false) || (postgis?.isLoading ?? false);
    final healthStatus =
        health?.when(
          skipLoadingOnRefresh: false,
          data: (_) => 'API disponible.',
          error: (error, _) => error is ApiException
              ? error.message
              : 'No se pudo consultar la API.',
          loading: () => 'Consultando /health…',
        ) ??
        'Comprueba que el servicio HTTP está disponible.';
    final postgisStatus =
        postgis?.when(
          skipLoadingOnRefresh: false,
          data: (available) =>
              available ? 'PostGIS disponible.' : 'PostGIS no disponible.',
          error: (_, _) => 'No se pudo comprobar PostGIS.',
          loading: () => 'Consultando /ready…',
        ) ??
        'Comprueba la conexión de NestJS con PostGIS.';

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
                Text('Entorno: ${config.environment.name}'),
                const SizedBox(height: 16),
                GoPlanCard(
                  icon: Icons.dns_outlined,
                  title: 'API de GoPlan',
                  child: Semantics(liveRegion: true, child: Text(healthStatus)),
                ),
                const SizedBox(height: 16),
                GoPlanCard(
                  icon: Icons.storage_outlined,
                  title: 'Base de datos (PostGIS)',
                  child: Semantics(
                    liveRegion: true,
                    child: Text(postgisStatus),
                  ),
                ),
                const SizedBox(height: 20),
                FilledButton(
                  onPressed: loading ? null : _checkServices,
                  child: Text(
                    _requested && !loading
                        ? 'Reintentar'
                        : 'Comprobar servicios',
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _checkServices() {
    if (_requested) {
      ref.invalidate(_apiHealthProvider);
      ref.invalidate(_postgisProvider);
    } else {
      setState(() => _requested = true);
    }
  }
}
