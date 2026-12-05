import 'package:flutter/material.dart';

const _background = Color(0xFF0B0D14);
const _elevated = Color(0xFF171C28);
const _border = Color(0xFF222938);
const _primary = Color(0xFF8B5CF6);
const _text = Color(0xFFF7F8FC);
const _secondaryText = Color(0xFF919AAF);
const _danger = Color(0xFFEF4444);

final goPlanDarkTheme = ThemeData(
  brightness: Brightness.dark,
  fontFamily: 'Inter',
  colorScheme: const ColorScheme.dark(
    primary: _primary,
    onPrimary: _background,
    surface: _background,
    surfaceContainer: _elevated,
    onSurface: _text,
    onSurfaceVariant: _secondaryText,
    outlineVariant: _border,
    error: _danger,
    onError: _background,
  ),
  scaffoldBackgroundColor: _background,
  appBarTheme: const AppBarTheme(
    backgroundColor: _background,
    foregroundColor: _text,
    scrolledUnderElevation: 0,
    titleTextStyle: TextStyle(
      fontFamily: 'Inter',
      color: _text,
      fontSize: 20,
      height: 26 / 20,
      fontWeight: FontWeight.w600,
      letterSpacing: -0.1,
    ),
  ),
  textTheme: const TextTheme(
    headlineLarge: TextStyle(
      fontSize: 28,
      height: 34 / 28,
      fontWeight: FontWeight.w700,
      letterSpacing: -0.3,
    ),
    headlineMedium: TextStyle(
      fontSize: 24,
      height: 30 / 24,
      fontWeight: FontWeight.w600,
      letterSpacing: -0.2,
    ),
    titleLarge: TextStyle(
      fontSize: 20,
      height: 26 / 20,
      fontWeight: FontWeight.w600,
      letterSpacing: -0.1,
    ),
    bodyMedium: TextStyle(
      fontSize: 15,
      height: 22 / 15,
      fontWeight: FontWeight.w400,
    ),
    labelLarge: TextStyle(
      fontSize: 15,
      height: 22 / 15,
      fontWeight: FontWeight.w600,
    ),
    labelMedium: TextStyle(
      fontSize: 13,
      height: 18 / 13,
      fontWeight: FontWeight.w500,
      letterSpacing: 0.1,
    ),
    bodySmall: TextStyle(
      fontSize: 12,
      height: 16 / 12,
      fontWeight: FontWeight.w400,
      letterSpacing: 0.1,
    ),
  ),
  filledButtonTheme: FilledButtonThemeData(
    style: FilledButton.styleFrom(
      minimumSize: const Size(0, 52),
      shape: const StadiumBorder(),
    ),
  ),
  cardTheme: const CardThemeData(
    color: _elevated,
    elevation: 0,
    margin: EdgeInsets.zero,
    shape: RoundedRectangleBorder(
      side: BorderSide(color: _border),
      borderRadius: BorderRadius.all(Radius.circular(24)),
    ),
  ),
);
