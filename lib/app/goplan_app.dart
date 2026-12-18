import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/theme/goplan_theme.dart';
import '../features/auth/auth_controller.dart';
import 'app_router.dart';

class GoPlanApp extends ConsumerStatefulWidget {
  const GoPlanApp({super.key});

  @override
  ConsumerState<GoPlanApp> createState() => _GoPlanAppState();
}

class _GoPlanAppState extends ConsumerState<GoPlanApp> {
  AppLifecycleListener? _lifecycle;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(
      onResume: () => ref.read(authProvider.notifier).revalidateOnResume(),
    );
  }

  @override
  void dispose() {
    _lifecycle?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => MaterialApp.router(
    title: 'GoPlan',
    debugShowCheckedModeBanner: false,
    theme: goPlanDarkTheme,
    routerConfig: ref.watch(routerProvider),
  );
}
