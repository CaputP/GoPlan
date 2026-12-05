import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app/goplan_app.dart';
import 'core/config/app_config.dart';
import 'core/network/network_providers.dart';

void main() {
  final config = AppConfig.fromEnvironment();
  runApp(
    ProviderScope(
      overrides: [appConfigProvider.overrideWithValue(config)],
      child: const GoPlanApp(),
    ),
  );
}
