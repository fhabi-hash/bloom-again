import 'package:flutter/material.dart';

/// The palette carried over from the paper prototype: navy for structure, teal for the body side,
/// plum for feelings, brick red only for "get care now".
class C {
  static const bg = Color(0xFFF5F6F8);
  static const card = Color(0xFFFFFFFF);
  static const line = Color(0xFFDCE1E8);
  static const ink = Color(0xFF1B2A41);
  static const muted = Color(0xFF4A5568);
  static const soft = Color(0xFF6B7686);
  static const teal = Color(0xFF1F6F6A);
  static const tealTint = Color(0xFFE1F0EE);
  static const plum = Color(0xFF6E4673);
  static const plumTint = Color(0xFFEDE6F1);
  static const plumBg = Color(0xFFF7F5F9);
  static const red = Color(0xFFB3261E);
  static const redTint = Color(0xFFFBE7E5);
  static const amber = Color(0xFF8A5A00);
  static const amberTint = Color(0xFFFFF3D6);
  static const night = Color(0xFF0E1520);
}

ThemeData bloomTheme() {
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(seedColor: C.ink, primary: C.ink, secondary: C.teal, error: C.red, surface: C.bg),
    scaffoldBackgroundColor: C.bg,
  );
  return base.copyWith(
    textTheme: base.textTheme.apply(bodyColor: C.ink, displayColor: C.ink),
    sliderTheme: const SliderThemeData(trackHeight: 6),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating, backgroundColor: C.ink),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: C.card,
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
    ),
  );
}
