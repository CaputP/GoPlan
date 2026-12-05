import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/theme/goplan_theme.dart';
import 'app_router.dart';

class GoPlanApp extends ConsumerWidget {
  const GoPlanApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => MaterialApp.router(
    title: 'GoPlan',
    debugShowCheckedModeBanner: false,
    theme: goPlanDarkTheme,
    routerConfig: ref.watch(routerProvider),
  );
}
