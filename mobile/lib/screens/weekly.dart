// DG4 · Weekly health and mind summary, and DG5 sharing with the clinic (Task 05).
import 'package:flutter/material.dart';

import '../api.dart';
import '../format.dart';
import '../theme.dart';
import '../widgets.dart';
import 'mind.dart';
import 'privacy.dart';

Widget bars(List<dynamic> values, double max, Color color, {double height = 64}) => SizedBox(
      height: height,
      child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
        for (final v in values)
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 3),
              child: Container(
                height: v == null ? 6 : (((v as num).toDouble() / max).clamp(0.08, 1.0)) * height,
                decoration: BoxDecoration(color: v == null ? const Color(0xFFE4E8EE) : color, borderRadius: BorderRadius.circular(4)),
              ),
            ),
          ),
      ]),
    );

Widget mini(List<dynamic> values, double lo, double hi, Color color) => SizedBox(
      width: 132,
      height: 34,
      child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
        for (final v in values)
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 1.5),
              child: Container(
                height: v == null ? 4 : ((((v as num).toDouble() - lo) / (hi - lo)).clamp(0.1, 1.0)) * 34,
                decoration: BoxDecoration(color: v == null ? const Color(0xFFE4E8EE) : color, borderRadius: BorderRadius.circular(3)),
              ),
            ),
          ),
      ]),
    );

Widget dayLabels(List<dynamic> days) => Row(children: [
      for (final d in days) Expanded(child: Text('$d', textAlign: TextAlign.center, style: const TextStyle(fontSize: 11, color: C.muted))),
    ]);

/// The body of the summary, shared by her view and the clinic's view-only page.
List<Widget> summaryBody(BuildContext context, Map<String, dynamic> s, {bool clinic = false, VoidCallback? onMood}) {
  final days = asList(s['days']);
  final bleeding = asMap(s['bleeding']);
  final vitals = asMap(s['vitals']);
  final mood = asMap(s['mood']);
  final med = asMap(s['medicine']);
  Widget vrow(String name, Map<String, dynamic> v, String detail, List<dynamic> values, double lo, double hi, Color c) => Padding(
        padding: const EdgeInsets.only(top: 10),
        child: Row(children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Wrap(spacing: 6, crossAxisAlignment: WrapCrossAlignment.center, children: [Text(name, style: const TextStyle(fontWeight: FontWeight.w700)), trendPill('${v['trend']}')]),
              Text(detail, style: const TextStyle(fontSize: 12, color: C.muted)),
            ]),
          ),
          mini(values, lo, hi, c),
        ]),
      );
  String range(dynamic r, String unit) {
    final l = asList(r);
    return l.length == 2 ? '${l[0]} – ${l[1]} $unit' : '—';
  }

  return [
    if (mood.isNotEmpty && !clinic && onMood != null)
      Tile(title: '${mood['latest'] ?? 'No entries yet'}', subtitle: 'Mood · see your feelings week', onTap: onMood),
    if (mood.isNotEmpty && clinic)
      AppCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [const Text('Mood (shared)', style: TextStyle(fontWeight: FontWeight.w700)), const SizedBox(height: 8), bars(asList(mood['values']), 10, C.plum), dayLabels(days)])),
    if (bleeding.isNotEmpty)
      AppCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [Expanded(child: Text('Bleeding · ${bleeding['unit']}', style: const TextStyle(fontWeight: FontWeight.w700))), trendPill('${bleeding['trend']}')]),
          const SizedBox(height: 10),
          bars(asList(bleeding['pads']), 6, C.red),
          const SizedBox(height: 4),
          dayLabels(days),
        ]),
      ),
    if (vitals.isNotEmpty)
      AppCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('From your watch · daily average', style: TextStyle(fontWeight: FontWeight.w700)),
          vrow('Heart rate', asMap(vitals['hr']), '${range(asMap(vitals['hr'])['range'], 'bpm')} · usual ${asMap(vitals['hr'])['usual']}', asList(asMap(vitals['hr'])['values']), 60, 110, C.ink),
          vrow('Blood pressure', asMap(vitals['bp']), '${asMap(vitals['bp'])['range'] ?? '—'} · usual ${asMap(vitals['bp'])['usual']}', asList(asMap(vitals['bp'])['sys']), 85, 125, const Color(0xFF3A6EA5)),
          vrow('Temperature', asMap(vitals['temp']), '${range(asMap(vitals['temp'])['range'], '°F')} · usual ${asMap(vitals['temp'])['usual']}', asList(asMap(vitals['temp'])['values']), 97.5, 100.5, const Color(0xFFC2553C)),
        ]),
      ),
    if (med.isNotEmpty)
      AppCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [const Expanded(child: Text('Medicine', style: TextStyle(fontWeight: FontWeight.w700))), Text('${med['taken']} of ${med['total']} doses', style: const TextStyle(fontWeight: FontWeight.w700))]),
          const SizedBox(height: 8),
          ClipRRect(
            borderRadius: BorderRadius.circular(6),
            child: LinearProgressIndicator(value: asInt(med['total']) == 0 ? 0 : asInt(med['taken']) / asInt(med['total']), minHeight: 10, color: C.teal, backgroundColor: const Color(0xFFE4E8EE)),
          ),
          const SizedBox(height: 8),
          Text(
            asList(med['missed']).isEmpty ? 'No missed doses.' : 'Missed: ${asList(med['missed']).take(3).map((m) => '${asMap(m)['name']} on ${weekday(asMap(m)['due_at'])} ${clock(asMap(m)['due_at'])}').join('; ')}',
            style: const TextStyle(fontSize: 13, color: C.muted),
          ),
        ]),
      ),
  ];
}

class WeeklyScreen extends StatefulWidget {
  const WeeklyScreen({super.key});
  @override
  State<WeeklyScreen> createState() => _WeeklyScreenState();
}

class _WeeklyScreenState extends State<WeeklyScreen> {
  Map<String, dynamic>? d;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = asMap(await Api.get('summary'));
      if (mounted) setState(() => d = r);
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  /// C9: say what is shared, with whom and for how long before anything is sent. Cancel is the safe default.
  Future<void> _share() async {
    var includeMood = false;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setD) => AlertDialog(
          title: const Text('Share this week with your clinic?'),
          content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('They’ll see bleeding, watch readings and medicine for 7 days. Your mood and journal stay private.'),
            const SizedBox(height: 8),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Also share my mood'),
              subtitle: const Text('Never your journal'),
              value: includeMood,
              onChanged: (v) => setD(() => includeMood = v),
            ),
            const Text('You can stop sharing at any time from this summary or from Privacy.', style: TextStyle(fontSize: 13, color: C.muted)),
          ]),
          actions: [
            OutlinedButton(autofocus: true, onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Cancel')),
            FilledButton(onPressed: () => Navigator.of(ctx).pop(true), child: const Text('Share')),
          ],
        ),
      ),
    );
    if (ok != true) return;
    try {
      final s = asMap(await Api.post('shares', {
        'kind': 'clinic',
        'scope': {'mood': includeMood}
      }));
      buzz();
      if (!mounted) return;
      toast(context, 'Shared with your clinic until ${dateShort(s['expires_at'])}');
      _load();
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  Future<void> _stop(dynamic id) async {
    await Api.delete('shares/$id');
    if (!mounted) return;
    toast(context, 'Sharing stopped. The link no longer works.');
    _load();
  }

  @override
  Widget build(BuildContext context) {
    final r = d;
    if (r == null) return const Loading();
    final s = asMap(r['summary']);
    final shared = asList(r['sharing']).map(asMap).where((x) => x['kind'] == 'clinic').toList();
    return Screen(children: [
      const BackHeader(title: 'Weekly summary', crumb: 'Home › Weekly summary'),
      Text('${dateShort(s['from'])} – ${dateShort(s['to'])} · your first week', style: const TextStyle(color: C.muted)),
      ...summaryBody(context, s, onMood: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const MindScreen()))),
      AppCard(color: C.tealTint, border: const Color(0xFFC3E0DB), child: Text('One small step for next week: ${s['step']}')),
      const Text('Who can see this?', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
      if (shared.isNotEmpty)
        AppCard(
          color: C.tealTint,
          border: const Color(0xFFC3E0DB),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Shared with your clinic · ends ${dateShort(shared.first['expires_at'])}', style: const TextStyle(fontWeight: FontWeight.w700)),
            Text('They see bleeding, watch readings and medicine${asMap(shared.first['scope'])['mood'] == true ? ', and mood' : ', not your mood or journal'}.', style: const TextStyle(fontSize: 13, color: C.muted)),
            const SizedBox(height: 10),
            Row(children: [
              Expanded(child: BigButton('See what they see', outlined: true, onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ClinicScreen(token: '${shared.first['token']}'))))),
              const SizedBox(width: 10),
              Expanded(child: BigButton('Stop sharing', color: C.red, onPressed: () => _stop(shared.first['id']))),
            ]),
          ]),
        )
      else ...[
        Row(children: [
          Expanded(child: BigButton('Only me', outlined: true, fg: C.ink, onPressed: () => toast(context, 'Right now only you can see this summary'))),
          const SizedBox(width: 10),
          Expanded(child: BigButton('Share with my clinic', onPressed: _share)),
        ]),
        const Text('Right now only you can see this summary.', style: TextStyle(fontSize: 13, color: C.muted)),
      ],
      // C10: privacy is also reachable from here (more than one path).
      Align(alignment: Alignment.centerLeft, child: TextButton(onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const PrivacyScreen())).then((_) => _load()), child: const Text('Privacy settings', style: TextStyle(color: C.teal, fontWeight: FontWeight.w600)))),
      Align(alignment: Alignment.centerLeft, child: TextButton(onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const JourneyScreen())), child: const Text('See your full journey', style: TextStyle(color: C.teal, fontWeight: FontWeight.w600)))),
    ]);
  }
}

class ClinicScreen extends StatefulWidget {
  const ClinicScreen({super.key, required this.token});
  final String token;
  @override
  State<ClinicScreen> createState() => _ClinicScreenState();
}

class _ClinicScreenState extends State<ClinicScreen> {
  Map<String, dynamic>? d;
  String? error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = asMap(await Api.get('clinic/${widget.token}'));
      if (mounted) setState(() => d = r);
    } on ApiException catch (e) {
      if (mounted) setState(() => error = e.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (error != null) {
      return Screen(children: [
        const BackHeader(title: 'Link ended', crumb: 'Clinic view', backLabel: 'Back'),
        Text(error!, style: const TextStyle(color: C.muted)),
      ]);
    }
    final r = d;
    if (r == null) return const Loading();
    final mood = asMap(r['scope'])['mood'] == true;
    return Screen(children: [
      const BackHeader(title: 'Patient week summary', crumb: 'Clinic view · view only', backLabel: 'Back'),
      AppCard(color: C.tealTint, border: const Color(0xFFC3E0DB), child: Text('Shared by your patient. Ends ${dateShort(r['expires_at'])}. ${mood ? 'Includes mood.' : 'Mood and journal are not shared.'}')),
      ...summaryBody(context, asMap(r['summary']), clinic: true),
    ]);
  }
}

class JourneyScreen extends StatefulWidget {
  const JourneyScreen({super.key});
  @override
  State<JourneyScreen> createState() => _JourneyScreenState();
}

class _JourneyScreenState extends State<JourneyScreen> {
  List<Map<String, dynamic>>? items;

  @override
  void initState() {
    super.initState();
    Api.get('journey').then((d) {
      if (mounted) setState(() => items = asList(asMap(d)['items']).map(asMap).toList());
    }, onError: (Object e) {
      if (mounted) toast(context, '$e');
    });
  }

  @override
  Widget build(BuildContext context) {
    final list = items;
    if (list == null) return const Loading();
    const colors = {'body': C.red, 'mind': C.plum, 'medicine': C.teal, 'privacy': C.ink, 'care': Color(0xFFC99A2E)};
    final rows = <Widget>[];
    String last = '';
    for (final x in list) {
      final day = dayLong(x['at']);
      if (day != last) {
        rows.add(Padding(padding: const EdgeInsets.only(top: 10, bottom: 4), child: Label(day)));
        last = day;
      }
      rows.add(Container(
        padding: const EdgeInsets.symmetric(vertical: 8),
        decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: C.line))),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Container(margin: const EdgeInsets.only(top: 5, right: 10), width: 10, height: 10, decoration: BoxDecoration(color: colors[x['type']] ?? C.ink, shape: BoxShape.circle)),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text.rich(TextSpan(children: [
                TextSpan(text: '${x['title']}  ', style: const TextStyle(fontWeight: FontWeight.w700)),
                TextSpan(text: clock(x['at']), style: const TextStyle(fontSize: 13, color: C.muted)),
              ])),
              Text('${x['detail']}', style: const TextStyle(fontSize: 13)),
            ]),
          ),
        ]),
      ));
    }
    return Screen(children: [
      const BackHeader(title: 'Your journey', crumb: 'Home › Journey'),
      const Text('Everything you logged, in one place, so you don’t have to remember it for your follow-up.', style: TextStyle(color: C.muted)),
      Column(children: rows),
    ]);
  }
}
