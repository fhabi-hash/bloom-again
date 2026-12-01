import 'package:flutter/material.dart';

import '../api.dart';
import '../format.dart';
import '../theme.dart';
import '../widgets.dart';
import 'body.dart';
import 'meds.dart';
import 'mind.dart';
import 'privacy.dart';
import 'weekly.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});
  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  Map<String, dynamic>? s;
  String? error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final d = asMap(await Api.get('state'));
      setServerNow(d['now']);
      if (mounted) {
        setState(() {
          s = d;
          error = null;
        });
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => error = e.message);
    }
  }

  Future<void> _open(Widget screen, [String? name]) async {
    await Navigator.of(context).push(MaterialPageRoute(builder: (_) => screen, settings: RouteSettings(name: name)));
    _load();
  }

  @override
  Widget build(BuildContext context) {
    if (error != null) return ErrorView(message: error!, onRetry: _load);
    if (s == null) return const Loading();
    final home = asMap(s!['home']);
    final profile = asMap(s!['profile']);
    final vitals = asMap(s!['vitals']);
    final hour = DateTime.fromMillisecondsSinceEpoch(serverNow()).hour;
    final greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    final recheck = asMap(home['recheck']);
    final pattern = asMap(home['pattern']);
    final next = asMap(home['next_dose']);
    final share = asList(home['sharing']).map(asMap).where((x) => x['kind'] == 'clinic').toList();
    final disguise = asInt(profile['disguise']) == 1;

    return Screen(children: [
      Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('$greet · Day ${home['day']} of recovery', style: const TextStyle(color: C.muted)),
            const SizedBox(height: 2),
            Text(disguise ? 'Daily notes' : 'How are you today?', style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w700)),
          ]),
        ),
        // C10: Privacy is an icon and a word, not a bare lock.
        OutlinedButton.icon(
          onPressed: () => _open(const PrivacyScreen()),
          icon: const Icon(Icons.lock_outline, size: 18, color: C.ink),
          label: const Text('Privacy', style: TextStyle(color: C.ink, fontWeight: FontWeight.w600)),
          style: OutlinedButton.styleFrom(minimumSize: const Size(44, 44), backgroundColor: C.card, side: const BorderSide(color: C.line), shape: const StadiumBorder()),
        ),
      ]),
      if (recheck.isNotEmpty && recheck['due'] == true)
        Tile(
          title: 'Time to re-check',
          subtitle: 'How is the bleeding now, compared with 2 hours ago?',
          color: C.amberTint,
          border: const Color(0xFFC99A2E),
          onTap: () => _open(RecheckScreen(checkinId: asInt(recheck['id']))),
        ),
      // C1: the symptom check says what it is, in her words.
      Tile(
        title: 'Bleeding, pain, dizziness or fever? Check your symptoms',
        subtitle: 'Body check · any time',
        icon: Icons.notifications_none,
        iconBg: const Color(0xFF2E4160),
        iconFg: Colors.white,
        color: C.ink,
        border: C.ink,
        titleColor: Colors.white,
        subtitleColor: const Color(0xFFC7D2E3),
        onTap: () => _open(const BodyCheckScreen()),
      ),
      WatchCard(vitals: vitals, profile: profile, onChanged: (v) => setState(() => s!['vitals'] = v)),
      if (pattern['suggest_support'] == true)
        Tile(
          title: 'Would talking to someone help?',
          subtitle: 'You have had a few heavy days. A counsellor who understands pregnancy loss is here when you want.',
          color: C.plumTint,
          border: const Color(0xFFDDD0E3),
          onTap: () => _open(const SupportScreen()),
        ),
      const Label('What do you need?'),
      Tile(title: 'Body', subtitle: 'Check bleeding, cramps, dizziness', icon: Icons.water_drop_outlined, iconFg: C.red, iconBg: C.redTint, onTap: () => _open(const BodyCheckScreen())),
      // C7: categories follow her task and don't overlap.
      Tile(
        title: 'Feelings',
        subtitle: home['today_mood'] != null ? 'Today: ${home['today_mood']} · log again' : 'Log how you feel',
        icon: Icons.favorite_border,
        iconFg: C.plum,
        iconBg: C.plumTint,
        onTap: () => _open(const MindScreen()),
      ),
      Tile(
        title: 'Medicine',
        subtitle: next.isNotEmpty ? 'Next: ${next['name']} at ${clock(next['at'])}' : 'All done for today',
        icon: Icons.medication_outlined,
        iconFg: C.teal,
        iconBg: C.tealTint,
        onTap: () => _open(const MedsScreen(), 'meds'),
      ),
      if (share.isNotEmpty)
        AppCard(
          color: C.tealTint,
          border: const Color(0xFFC3E0DB),
          child: Row(children: [
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Text('Shared with your clinic', style: TextStyle(fontWeight: FontWeight.w700)),
                Text('Ends ${dateShort(share.first['expires_at'])}', style: const TextStyle(fontSize: 13, color: C.muted)),
              ]),
            ),
            OutlinedButton(
              onPressed: () async {
                await Api.delete('shares/${share.first['id']}');
                if (!context.mounted) return;
                toast(context, 'Sharing stopped. The link no longer works.');
                _load();
              },
              style: OutlinedButton.styleFrom(minimumSize: const Size(44, 44), backgroundColor: C.card),
              child: const Text('Stop sharing'),
            ),
          ]),
        ),
      const SizedBox(height: 4),
      BigButton('View your weekly summary', outlined: true, icon: Icons.show_chart, fg: C.ink, onPressed: () => _open(const WeeklyScreen())),
      Center(child: TextButton(onPressed: () => _open(const JourneyScreen()), child: const Text('See your journey', style: TextStyle(color: C.teal, fontWeight: FontWeight.w600)))),
    ]);
  }
}
