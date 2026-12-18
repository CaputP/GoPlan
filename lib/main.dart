import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app/goplan_app.dart';
import 'core/config/app_config.dart';
import 'core/network/network_providers.dart';
import 'features/profile/profile_image_picker.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final config = AppConfig.fromEnvironment();
  await discardLostAndroidPhotos();
  runApp(
    ProviderScope(
      overrides: [appConfigProvider.overrideWithValue(config)],
      child: const GoPlanApp(),
    ),
  );
}
