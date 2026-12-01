import 'package:flutter/material.dart';

import 'api.dart';
import 'format.dart';
import 'screens/home.dart';
import 'theme.dart';
import 'widgets.dart';

void main() => runApp(const BloomApp());

class BloomApp extends StatelessWidget {
  const BloomApp({super.key});
  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<bool>(
      valueListenable: disguised,
      builder: (context, d, _) => MaterialApp(
        title: d ? 'Daily notes' : 'Bloom Again',
        debugShowCheckedModeBanner: false,
        theme: bloomTheme(),
        home: const RootScreen(),
      ),
    );
  }
}

/// Loads the profile first: shows the connection screen if the server is unreachable,
/// and the PIN lock if she turned app lock on.
class RootScreen extends StatefulWidget {
  const RootScreen({super.key});
  @override
  State<RootScreen> createState() => _RootScreenState();
}

class _RootScreenState extends State<RootScreen> {
  Map<String, dynamic>? state;
  String? error;
  bool unlocked = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => error = null);
    try {
      final d = asMap(await Api.get('state'));
      setServerNow(d['now']);
      final p = asMap(d['profile']);
      hapticsOn = asInt(p['haptics'], 1) == 1;
      disguised.value = asInt(p['disguise']) == 1;
      if (mounted) setState(() => state = d);
    } on ApiException catch (e) {
      if (mounted) setState(() => error = e.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (error != null) return ConnectScreen(message: error!, onRetry: _load);
    if (state == null) return const Loading();
    final hasPin = asMap(state!['profile'])['has_pin'] == true;
    if (hasPin && !unlocked) return LockScreen(onUnlocked: () => setState(() => unlocked = true));
    return const HomeScreen();
  }
}

class ConnectScreen extends StatefulWidget {
  const ConnectScreen({super.key, required this.message, required this.onRetry});
  final String message;
  final VoidCallback onRetry;
  @override
  State<ConnectScreen> createState() => _ConnectScreenState();
}

class _ConnectScreenState extends State<ConnectScreen> {
  late final TextEditingController ctl = TextEditingController(text: Api.baseUrl);
  @override
  void dispose() {
    ctl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Screen(children: [
      const SizedBox(height: 24),
      const Text('Connect to your Bloom Again server', style: TextStyle(fontSize: 24, fontWeight: FontWeight.w700)),
      Text(widget.message, style: const TextStyle(color: C.muted, fontSize: 16)),
      TextField(controller: ctl, keyboardType: TextInputType.url, autocorrect: false, decoration: const InputDecoration(labelText: 'Server address', hintText: 'http://192.168.1.20:3000')),
      const Text('On the Android emulator use http://10.0.2.2:3000. On a real phone use your computer’s Wi-Fi address.', style: TextStyle(color: C.muted, fontSize: 13)),
    ], bottom: [
      BigButton('Connect', onPressed: () {
        Api.baseUrl = ctl.text.trim();
        widget.onRetry();
      }),
    ]);
  }
}

class LockScreen extends StatefulWidget {
  const LockScreen({super.key, required this.onUnlocked});
  final VoidCallback onUnlocked;
  @override
  State<LockScreen> createState() => _LockScreenState();
}

class _LockScreenState extends State<LockScreen> {
  String pin = '';
  String? error;

  Future<void> _key(String k) async {
    setState(() {
      error = null;
      if (k == 'del') {
        if (pin.isNotEmpty) pin = pin.substring(0, pin.length - 1);
      } else if (pin.length < 4) {
        pin += k;
      }
    });
    if (pin.length == 4) {
      try {
        final ok = asMap(await Api.post('lock/verify', {'pin': pin}))['ok'] == true;
        if (ok) return widget.onUnlocked();
        buzz(HapticKind.heavy);
        setState(() {
          pin = '';
          error = 'That PIN didn’t match. Try again.';
        });
      } on ApiException catch (e) {
        setState(() {
          pin = '';
          error = e.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    Widget key(String k) => SizedBox(
          width: 72,
          height: 72,
          child: k.isEmpty
              ? null
              : FilledButton(
                  onPressed: () => _key(k),
                  style: FilledButton.styleFrom(backgroundColor: C.ink, shape: const CircleBorder(), padding: EdgeInsets.zero),
                  child: k == 'del' ? const Icon(Icons.backspace_outlined, semanticLabel: 'Delete') : Text(k, style: const TextStyle(fontSize: 26)),
                ),
        );
    return Scaffold(
      backgroundColor: C.night,
      body: SafeArea(
        child: Center(
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Text(disguised.value ? 'Daily notes' : 'Bloom Again', style: const TextStyle(color: Colors.white, fontSize: 26, fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            const Text('Enter your 4-digit PIN', style: TextStyle(color: Color(0xFFC7D2E3))),
            const SizedBox(height: 22),
            Row(mainAxisSize: MainAxisSize.min, children: [
              for (var i = 0; i < 4; i++)
                Container(
                  margin: const EdgeInsets.symmetric(horizontal: 7),
                  width: 16,
                  height: 16,
                  decoration: BoxDecoration(shape: BoxShape.circle, color: pin.length > i ? Colors.white : Colors.transparent, border: Border.all(color: Colors.white, width: 2)),
                ),
            ]),
            SizedBox(height: 40, child: Center(child: Text(error ?? '', style: const TextStyle(color: Color(0xFFFFB4AB))))),
            for (final row in [
              ['1', '2', '3'],
              ['4', '5', '6'],
              ['7', '8', '9'],
              ['', '0', 'del']
            ])
              Padding(
                padding: const EdgeInsets.only(bottom: 14),
                child: Row(mainAxisSize: MainAxisSize.min, children: [for (final k in row) Padding(padding: const EdgeInsets.symmetric(horizontal: 7), child: key(k))]),
              ),
          ]),
        ),
      ),
    );
  }
}
