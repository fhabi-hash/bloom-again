// DG5 · Control over who sees, keeps and shares her data (Task 05, C10).
import 'package:flutter/material.dart';

import '../api.dart';
import '../format.dart';
import '../theme.dart';
import '../widgets.dart';

class PrivacyScreen extends StatefulWidget {
  const PrivacyScreen({super.key});
  @override
  State<PrivacyScreen> createState() => _PrivacyScreenState();
}

class _PrivacyScreenState extends State<PrivacyScreen> {
  Map<String, dynamic>? s;
  Map<String, dynamic>? newLink;
  late final TextEditingController server = TextEditingController(text: Api.baseUrl);

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    server.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final d = asMap(await Api.get('state'));
      if (mounted) setState(() => s = d);
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  Future<void> _pref(String key, bool v) async {
    if (key == 'pin') return v ? _setPin() : _clearPin();
    try {
      final d = asMap(await Api.patch('profile', {key: v}));
      if (key == 'disguise') disguised.value = v;
      if (key == 'haptics') hapticsOn = v;
      if (mounted) setState(() => s!['profile'] = d['profile']);
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  Future<void> _clearPin() async {
    final d = asMap(await Api.patch('profile', {'pin': null}));
    if (!mounted) return;
    setState(() => s!['profile'] = d['profile']);
    toast(context, 'App lock is off');
  }

  Future<void> _setPin() async {
    final ctl = TextEditingController();
    String? err;
    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setD) => AlertDialog(
          title: const Text('Choose a 4-digit PIN'),
          content: TextField(controller: ctl, autofocus: true, keyboardType: TextInputType.number, maxLength: 4, obscureText: true, decoration: InputDecoration(labelText: 'PIN', errorText: err)),
          actions: [
            TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Cancel')),
            FilledButton(
              onPressed: () async {
                try {
                  final d = asMap(await Api.patch('profile', {'pin': ctl.text}));
                  if (!ctx.mounted) return;
                  Navigator.of(ctx).pop();
                  if (mounted) setState(() => s!['profile'] = d['profile']);
                } on ApiException catch (e) {
                  setD(() => err = e.message);
                }
              },
              child: const Text('Turn on'),
            ),
          ],
        ),
      ),
    );
    ctl.dispose();
    if (mounted && asMap(s?['profile'])['has_pin'] == true) toast(context, 'App lock is on. You’ll need the PIN next time you open the app.');
  }

  Future<void> _deleteAll() async {
    final ctl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete all your data?'),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          const Text('This removes every check-in, mood, journal entry, medicine and share link. It cannot be undone.'),
          const SizedBox(height: 12),
          TextField(controller: ctl, textCapitalization: TextCapitalization.characters, decoration: const InputDecoration(labelText: 'Type DELETE to confirm')),
        ]),
        actions: [
          OutlinedButton(autofocus: true, onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Cancel')),
          FilledButton(style: FilledButton.styleFrom(backgroundColor: C.red), onPressed: () => Navigator.of(ctx).pop(ctl.text.trim().toUpperCase() == 'DELETE'), child: const Text('Delete')),
        ],
      ),
    );
    ctl.dispose();
    if (ok != true) return;
    await Api.delete('data');
    if (!mounted) return;
    toast(context, 'All your data was deleted');
    goHome(context);
  }

  Future<void> _resetDemo() async {
    await Api.post('demo/reset');
    if (!mounted) return;
    toast(context, 'Example data restored');
    goHome(context);
  }

  @override
  Widget build(BuildContext context) {
    final st = s;
    if (st == null) return const Loading();
    final p = asMap(st['profile']);
    final shares = asList(asMap(st['home'])['sharing']).map(asMap).toList();
    Widget sw(String key, String title, String sub, {bool? value}) => SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
          subtitle: Text(sub, style: const TextStyle(fontSize: 13)),
          value: value ?? asInt(p[key]) == 1,
          activeColor: C.teal,
          onChanged: (v) => _pref(key, v),
        );
    Widget section(String label, List<Widget> children) => AppCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Label(label), const SizedBox(height: 4), ...children]));

    return Screen(children: [
      const BackHeader(title: 'Privacy', crumb: 'Home › Privacy'),
      section('On this phone', [
        sw('pin', 'App lock', p['has_pin'] == true ? 'PIN is on' : 'Ask for a 4-digit PIN to open', value: p['has_pin'] == true),
        sw('disguise', 'Disguise the app', 'Shows “Daily notes” instead of Bloom Again'),
        sw('private_notif', 'Private notifications', 'Only “Your daily check”, no health words'),
        TextButton(onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => NotificationPreview(private: asInt(p['private_notif']) == 1))), child: const Text('See how a notification looks', style: TextStyle(color: C.teal, fontWeight: FontWeight.w600))),
      ]),
      section('What the app reads from your watch', [
        sw('watch_hr', 'Heart rate', 'Used to check bleeding safely'),
        sw('watch_bp', 'Blood pressure', 'Used to check bleeding safely'),
        sw('watch_temp', 'Temperature', 'Used to spot infection'),
        sw('watch_sleep', 'Sleep', 'Shown on Home only'),
      ]),
      section('Sharing', [
        if (shares.isEmpty) const Text('Nothing is shared. Your clinic sees your data only if you share it.', style: TextStyle(fontSize: 13, color: C.muted)),
        for (final x in shares)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 6),
            child: Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(x['kind'] == 'clinic' ? 'Clinic' : 'View-only link', style: const TextStyle(fontWeight: FontWeight.w700)),
                  Text('Ends ${x['kind'] == 'link' ? clock(x['expires_at']) : dateShort(x['expires_at'])}', style: const TextStyle(fontSize: 13, color: C.muted)),
                ]),
              ),
              FilledButton(
                style: FilledButton.styleFrom(backgroundColor: C.red, minimumSize: const Size(44, 44)),
                onPressed: () async {
                  await Api.delete('shares/${x['id']}');
                  if (!context.mounted) return;
                  toast(context, 'Sharing stopped');
                  _load();
                },
                child: const Text('Stop'),
              ),
            ]),
          ),
        if (newLink != null)
          AppCard(
            color: C.tealTint,
            border: const Color(0xFFC3E0DB),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('Give this code to your clinic. It works for 1 hour.', style: TextStyle(fontSize: 13)),
              SelectableText('${newLink!['token']}', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700, letterSpacing: 1.5)),
            ]),
          ),
        const SizedBox(height: 8),
        BigButton('Make a 1-hour view-only link', outlined: true, onPressed: () async {
          final l = asMap(await Api.post('shares', {'kind': 'link'}));
          if (!mounted) return;
          setState(() => newLink = l);
          _load();
        }),
        if (shares.isNotEmpty) ...[
          const SizedBox(height: 8),
          BigButton('Stop all sharing now', color: C.red, onPressed: () async {
            await Api.delete('shares');
            if (!context.mounted) return;
            setState(() => newLink = null);
            toast(context, 'All sharing stopped');
            _load();
          }),
        ],
      ]),
      section('Your data', [
        const Text('Saved on your Bloom Again server. It is never used to train AI.', style: TextStyle(fontSize: 13, color: C.muted)),
        const SizedBox(height: 8),
        BigButton('Delete all my data', outlined: true, fg: C.red, onPressed: _deleteAll),
      ]),
      section('Server', [
        TextField(controller: server, keyboardType: TextInputType.url, autocorrect: false, decoration: const InputDecoration(labelText: 'Server address')),
        const SizedBox(height: 8),
        BigButton('Use this server', outlined: true, onPressed: () {
          Api.baseUrl = server.text.trim();
          toast(context, 'Server set to ${Api.baseUrl}');
          _load();
        }),
      ]),
      section('Prototype tools', [
        const Text('This prototype opens with example data.', style: TextStyle(fontSize: 13, color: C.muted)),
        const SizedBox(height: 8),
        Row(children: [
          Expanded(child: BigButton('Reset example data', outlined: true, onPressed: _resetDemo)),
          const SizedBox(width: 8),
          Expanded(
            child: BigButton('Normal watch reading', outlined: true, onPressed: () async {
              await Api.post('watch/sync', {'preset': 'normal'});
              if (context.mounted) toast(context, 'Normal reading added from the watch');
            }),
          ),
        ]),
      ]),
    ]);
  }
}

/// Shows what the lock screen says: with private notifications on, no health words (DG5);
/// with them off, the plain C1 wording.
class NotificationPreview extends StatelessWidget {
  const NotificationPreview({super.key, required this.private});
  final bool private;
  @override
  Widget build(BuildContext context) {
    final now = DateTime.fromMillisecondsSinceEpoch(serverNow());
    final h = now.hour % 12 == 0 ? 12 : now.hour % 12;
    return Screen(background: C.night, children: [
      const BackHeader(title: 'Lock screen', crumb: 'Privacy › Notifications', backLabel: 'Privacy', dark: true),
      const SizedBox(height: 30),
      Center(child: Text('$h:${two(now.minute)}', style: const TextStyle(color: Colors.white, fontSize: 72, fontWeight: FontWeight.w600))),
      const SizedBox(height: 40),
      Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: const Color(0x1FFFFFFF), borderRadius: BorderRadius.circular(18)),
        child: Row(children: [
          Container(width: 38, height: 38, decoration: BoxDecoration(color: C.ink, borderRadius: BorderRadius.circular(10)), child: const Icon(Icons.notifications_none, color: Colors.white)),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(private ? (disguised.value ? 'Daily notes' : 'Bloom') : 'Bloom Again', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700)),
              Text(private ? 'Your daily check · tap to open' : 'Bleeding, pain, dizziness or fever? Check your symptoms', style: const TextStyle(color: Color(0xFFDDE4EE))),
            ]),
          ),
          const Text('now', style: TextStyle(color: Color(0xFFC7D2E3), fontSize: 12)),
        ]),
      ),
      Text(private ? 'Private notifications are on: no health words on the lock screen.' : 'Private notifications are off.', style: const TextStyle(color: Color(0xFF9AA8BC), fontSize: 13)),
    ]);
  }
}
