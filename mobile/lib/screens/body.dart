// DG1 · Safe symptom guidance with clear escalation (Tasks 01 and 02).
import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../format.dart';
import '../theme.dart';
import '../widgets.dart';
import 'mind.dart';

class BodyCheckScreen extends StatefulWidget {
  const BodyCheckScreen({super.key});
  @override
  State<BodyCheckScreen> createState() => _BodyCheckScreenState();
}

class _BodyCheckScreenState extends State<BodyCheckScreen> {
  final sym = <String, bool>{'bleeding': false, 'cramps': false, 'dizziness': false};
  int pads = 0;
  double pain = 0;
  double dizz = 0;
  Map<String, dynamic>? vitals;
  Map<String, dynamic> profile = {};
  bool checking = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final d = asMap(await Api.get('state'));
      if (mounted) {
        setState(() {
          vitals = asMap(d['vitals']);
          profile = asMap(d['profile']);
        });
      }
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  bool get any => sym.values.any((v) => v);

  Future<void> _check() async {
    setState(() => checking = true);
    try {
      final c = asMap(await Api.post('checkins', {
        'symptoms': sym,
        'pads': sym['bleeding']! ? pads : 0,
        'pain': sym['cramps']! ? pain.round() : 0,
        'dizziness': sym['dizziness']! ? dizz.round() : 0,
      }));
      buzz(c['level'] == 'get_care' ? HapticKind.heavy : HapticKind.light);
      if (!mounted) return;
      setState(() => checking = false);
      await Navigator.of(context).push(MaterialPageRoute(builder: (_) => ResultScreen(checkin: c)));
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => checking = false);
      toast(context, e.message);
    }
  }

  Widget _chip(String k, String label) => FilterChip(
        label: Text(label, style: TextStyle(fontWeight: FontWeight.w600, fontSize: 16, color: sym[k]! ? Colors.white : C.ink)),
        selected: sym[k]!,
        showCheckmark: false,
        selectedColor: C.ink,
        backgroundColor: C.card,
        side: BorderSide(color: sym[k]! ? C.ink : const Color(0xFFC3CBD6)),
        shape: const StadiumBorder(),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        onSelected: (v) => setState(() {
          sym[k] = v;
          if (k == 'bleeding' && !v) pads = 0;
        }),
      );

  Widget _slider(String q, double value, String lo, String hi, ValueChanged<double> onChanged) => AppCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(child: Text(q, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600))),
            Text('${value.round()} / 10', style: const TextStyle(fontWeight: FontWeight.w700)),
          ]),
          Slider(value: value, min: 0, max: 10, divisions: 10, label: '${value.round()}', activeColor: C.ink, onChanged: onChanged),
          Row(children: [Text(lo, style: const TextStyle(fontSize: 12, color: C.muted)), const Spacer(), Text(hi, style: const TextStyle(fontSize: 12, color: C.muted))]),
        ]),
      );

  @override
  Widget build(BuildContext context) {
    return Screen(children: [
      // C1: the screen title says what it does.
      const BackHeader(title: 'Check my symptoms', crumb: 'Home › Body'),
      const Text('What’s happening?', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
      Wrap(spacing: 8, runSpacing: 8, children: [_chip('bleeding', 'Bleeding'), _chip('cramps', 'Cramps'), _chip('dizziness', 'Dizziness')]),
      Text(any ? 'Questions about what you chose appear below.' : 'Choose everything you notice. You can choose more than one.', style: const TextStyle(fontSize: 13, color: C.muted)),
      if (sym['bleeding']!)
        AppCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('How many pads have you soaked in the last hour?', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
            const SizedBox(height: 10),
            Wrap(spacing: 8, runSpacing: 8, children: [
              for (var n = 1; n <= 6; n++)
                Semantics(
                  button: true,
                  selected: pads >= n,
                  label: '$n pad${n > 1 ? 's' : ''}',
                  child: InkWell(
                    borderRadius: BorderRadius.circular(10),
                    onTap: () => setState(() {
                      pads = pads == n ? n - 1 : n;
                      buzz();
                    }),
                    child: Container(
                      width: 46,
                      height: 46,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: pads >= n ? C.red : C.card,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: pads >= n ? const Color(0xFF8E1F18) : const Color(0xFFC3CBD6), width: 2),
                      ),
                      child: Text('$n', style: TextStyle(fontWeight: FontWeight.w700, color: pads >= n ? Colors.white : C.muted)),
                    ),
                  ),
                ),
            ]),
            const SizedBox(height: 10),
            // C2: the count updates right beside the squares, where her eyes already are.
            Row(children: [
              Expanded(
                child: Semantics(
                  liveRegion: true,
                  child: Text('$pads pad${pads == 1 ? '' : 's'} soaked', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: C.red)),
                ),
              ),
              IconButton.outlined(tooltip: 'One fewer pad', onPressed: () => setState(() => pads = (pads - 1).clamp(0, 6).toInt()), icon: const Icon(Icons.remove)),
              const SizedBox(width: 6),
              IconButton.outlined(tooltip: 'One more pad', onPressed: () => setState(() => pads = (pads + 1).clamp(0, 6).toInt()), icon: const Icon(Icons.add)),
            ]),
            const Text('Tap the number of pads, or use − and +. Tap the same number again to clear.', style: TextStyle(fontSize: 13, color: C.muted)),
          ]),
        ),
      if (sym['cramps']!) _slider('How bad is the cramp pain?', pain, 'None', 'Worst', (v) => setState(() => pain = v)),
      if (sym['dizziness']!) _slider('How dizzy do you feel?', dizz, 'Not at all', 'About to faint', (v) => setState(() => dizz = v)),
      if (vitals != null) WatchCard(title: 'Your watch adds these', vitals: vitals!, profile: profile, onChanged: (v) => setState(() => vitals = v)),
    ], bottom: [
      BigButton(checking ? 'Checking…' : 'Check', onPressed: any && !checking ? _check : null),
      if (!any) const Text('Choose at least one symptom to check.', style: TextStyle(fontSize: 13, color: C.muted)),
    ]);
  }
}

const _levels = [
  ['self_care', 'Self-care at home'],
  ['watch', 'Wait and re-check'],
  ['get_care', 'Get care now'],
];

class ResultScreen extends StatelessWidget {
  const ResultScreen({super.key, required this.checkin});
  final Map<String, dynamic> checkin;

  @override
  Widget build(BuildContext context) {
    final r = asMap(checkin['result']);
    final level = '${checkin['level']}';
    final id = asInt(checkin['id']);
    final reasons = asList(r['reasons']).map((e) => '$e').toList();
    final notes = asList(r['notes']).map((e) => '$e').toList();
    final steps = asList(r['steps']).map((e) => '$e').toList();
    Color fg(String k) => k == 'get_care' ? C.red : k == 'watch' ? C.amber : C.teal;
    Color bg(String k) => k == 'get_care' ? C.redTint : k == 'watch' ? C.amberTint : C.tealTint;

    return Screen(children: [
      const BackHeader(title: 'Your result', crumb: 'Home › Body › Result'),
      // Three levels, never just yes or no (UR1).
      Column(children: [
        for (final l in _levels)
          Container(
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            decoration: BoxDecoration(
              color: level == l[0] ? bg(l[0]) : C.card,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: level == l[0] ? fg(l[0]) : C.line, width: level == l[0] ? 2 : 1),
            ),
            child: Row(children: [
              Icon(level == l[0] ? Icons.radio_button_checked : Icons.radio_button_unchecked, color: level == l[0] ? fg(l[0]) : C.soft, size: 18),
              const SizedBox(width: 10),
              Text(l[1], style: TextStyle(fontSize: level == l[0] ? 18 : 15, fontWeight: level == l[0] ? FontWeight.w700 : FontWeight.w400, color: level == l[0] ? fg(l[0]) : C.soft)),
              if (level == l[0]) const Text(' · your result', style: TextStyle(fontSize: 13, color: C.muted)),
            ]),
          ),
      ]),
      Text('${r['headline']}', style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w700, height: 1.2)),
      if (reasons.isNotEmpty) _list('Why', reasons),
      if (notes.isNotEmpty)
        AppCard(color: C.amberTint, border: const Color(0xFFF0DBA4), child: Text('Good to know: ${notes.join(' ')}', style: const TextStyle(fontSize: 14))),
      _list('What to do now', steps),
      const Text('Bloom checks bleeding and your watch readings together. It cannot examine you: if you feel worse at any point, get care.', style: TextStyle(fontSize: 13, color: C.muted)),
    ], bottom: [
      if (level == 'get_care') BigButton('See what to do', color: C.red, onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => CareScreen(checkinId: id)))),
      if (level == 'watch') ...[
        BigButton('Remind me in 2 hours', color: C.teal, onPressed: () {
          toast(context, 'I’ll ask how you are at ${clock(checkin['recheck_at'] ?? serverNow() + 7200000)}');
          goHome(context);
        }),
        BigButton('I want to re-check now', outlined: true, onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => RecheckScreen(checkinId: id)))),
      ],
      if (level == 'self_care') BigButton('Done', color: C.teal, onPressed: () => goHome(context)),
      Wrap(alignment: WrapAlignment.spaceBetween, children: [
        // C7: a cross-link from body to feelings.
        TextButton(onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const MoodLogScreen())), child: const Text('Log how you’re feeling too', style: TextStyle(color: C.teal, fontWeight: FontWeight.w600))),
        TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Change my answers', style: TextStyle(color: C.teal, fontWeight: FontWeight.w600))),
      ]),
    ]);
  }

  Widget _list(String title, List<String> items) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
        const SizedBox(height: 4),
        for (final x in items)
          Padding(
            padding: const EdgeInsets.only(bottom: 4),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('•  ', style: TextStyle(fontSize: 15)),
              Expanded(child: Text(x, style: const TextStyle(fontSize: 15, height: 1.35))),
            ]),
          ),
      ]);
}

class RecheckScreen extends StatelessWidget {
  const RecheckScreen({super.key, required this.checkinId});
  final int checkinId;

  Future<void> _answer(BuildContext context, String a) async {
    try {
      final c = asMap(await Api.post('checkins/$checkinId/recheck', {'answer': a}));
      if (!context.mounted) return;
      final next = c['level'] == 'get_care' ? CareScreen(checkinId: asInt(c['id'])) as Widget : ResultScreen(checkin: c);
      Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => next));
    } on ApiException catch (e) {
      if (context.mounted) toast(context, e.message);
    }
  }

  @override
  Widget build(BuildContext context) => Screen(children: [
        const BackHeader(title: 'Re-check', crumb: 'Home › Body › Re-check'),
        const Text('How is it now, compared with 2 hours ago?', style: TextStyle(fontSize: 24, fontWeight: FontWeight.w700)),
        const Text('Think about the bleeding, the pain and how dizzy you feel.', style: TextStyle(color: C.muted)),
        BigButton('Better', color: C.teal, onPressed: () => _answer(context, 'better')),
        BigButton('About the same', outlined: true, onPressed: () => _answer(context, 'same')),
        BigButton('Worse', color: C.red, onPressed: () => _answer(context, 'worse')),
      ]);
}

class CareScreen extends StatefulWidget {
  const CareScreen({super.key, this.checkinId});
  final int? checkinId;
  @override
  State<CareScreen> createState() => _CareScreenState();
}

class _CareScreenState extends State<CareScreen> {
  Map<String, dynamic>? care;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final d = await Api.get(widget.checkinId != null ? 'care?checkin=${widget.checkinId}' : 'care');
      if (mounted) setState(() => care = asMap(d));
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  void _emergency() {
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Call emergency services?'),
        content: const Text('Call 911 if you have fainted, are soaking 4 or more pads in 2 hours, or have severe pain.\n\nPrototype: no real call is placed.'),
        actions: [
          TextButton(autofocus: true, onPressed: () => Navigator.of(ctx).pop(), child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: C.red),
            onPressed: () {
              Navigator.of(ctx).pop();
              toast(context, 'Calling 911 (prototype: no real call)');
            },
            child: const Text('Call 911'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = care;
    return Screen(children: [
      const BackHeader(title: 'Get care now', crumb: 'Home › Body › Get care'),
      const AppCard(
        color: C.redTint,
        border: Color(0xFFF2C3BE),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('You did the right thing checking.', style: TextStyle(color: C.red, fontSize: 18, fontWeight: FontWeight.w700)),
          SizedBox(height: 4),
          Text('This needs a nurse or doctor tonight.'),
        ]),
      ),
      HoldToCall(onCall: () {
        if (c == null) return;
        Navigator.of(context).push(MaterialPageRoute(builder: (_) => CallScreen(care: c)));
      }),
      Tile(title: 'Text the nurse line instead', subtitle: 'Your summary is already written', onTap: () {
        if (c != null) Navigator.of(context).push(MaterialPageRoute(builder: (_) => TextNurseScreen(care: c)));
      }),
      Tile(title: 'Call emergency services', subtitle: 'For fainting or soaking 4+ pads in 2 hours', titleColor: C.red, border: const Color(0xFFF2C3BE), onTap: _emergency),
      Tile(title: 'Nearest ER and clinics', subtitle: 'Open now, with phone numbers', onTap: () {
        if (c != null) Navigator.of(context).push(MaterialPageRoute(builder: (_) => ErScreen(clinics: asList(c['clinics']))));
      }),
    ]);
  }
}

/// C2: hold for 1.5 s to call. The ring fills, the text counts down, the phone vibrates,
/// and a short tap explains what to do instead of doing nothing. Holding prevents an accidental call (a slip).
class HoldToCall extends StatefulWidget {
  const HoldToCall({super.key, required this.onCall});
  final VoidCallback onCall;
  @override
  State<HoldToCall> createState() => _HoldToCallState();
}

class _HoldToCallState extends State<HoldToCall> with SingleTickerProviderStateMixin {
  static const hold = Duration(milliseconds: 1500);
  late final AnimationController ctl = AnimationController(vsync: this, duration: hold);
  DateTime? started;
  String message = 'Press and hold for 1.5 seconds';

  @override
  void initState() {
    super.initState();
    ctl.addListener(() {
      if (started != null && ctl.value < 1) {
        final left = (1 - ctl.value) * 1.5;
        setState(() => message = 'Keep holding… ${left.toStringAsFixed(1)} s');
      }
    });
    ctl.addStatusListener((s) {
      if (s == AnimationStatus.completed && started != null) {
        started = null;
        buzz(HapticKind.heavy);
        setState(() => message = 'Calling the nurse line');
        widget.onCall();
        Future<void>.delayed(const Duration(milliseconds: 600), () {
          if (mounted) {
            ctl.value = 0;
            setState(() => message = 'Press and hold for 1.5 seconds');
          }
        });
      }
    });
  }

  @override
  void dispose() {
    ctl.dispose();
    super.dispose();
  }

  void _down() {
    started = DateTime.now();
    buzz();
    ctl.forward(from: 0);
  }

  void _up() {
    final s = started;
    if (s == null) return;
    started = null;
    final held = DateTime.now().difference(s).inMilliseconds;
    ctl.stop();
    ctl.value = 0;
    buzz(HapticKind.medium);
    setState(() => message = held < 400 ? 'Keep holding to call. A short tap won’t call.' : 'Let go too soon. Hold for 1.5 seconds.');
  }

  @override
  Widget build(BuildContext context) {
    return Column(children: [
      Semantics(
        button: true,
        label: 'Press and hold for 1.5 seconds to call the nurse line',
        onLongPress: widget.onCall,
        child: Listener(
          onPointerDown: (_) => _down(),
          onPointerUp: (_) => _up(),
          onPointerCancel: (_) => _up(),
          child: AnimatedBuilder(
            animation: ctl,
            builder: (context, _) => SizedBox(
              width: 196,
              height: 196,
              child: Stack(alignment: Alignment.center, children: [
                SizedBox(
                  width: 196,
                  height: 196,
                  child: CircularProgressIndicator(value: ctl.value, strokeWidth: 10, backgroundColor: const Color(0xFFF6D3CF), valueColor: const AlwaysStoppedAnimation<Color>(C.red)),
                ),
                Container(
                  width: 168,
                  height: 168,
                  decoration: const BoxDecoration(color: C.red, shape: BoxShape.circle),
                  child: const Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                    Icon(Icons.call, color: Colors.white, size: 30),
                    SizedBox(height: 6),
                    Text('Hold to call', style: TextStyle(color: Colors.white, fontSize: 19, fontWeight: FontWeight.w700)),
                    Text('nurse line', style: TextStyle(color: Colors.white, fontSize: 14)),
                  ]),
                ),
              ]),
            ),
          ),
        ),
      ),
      const SizedBox(height: 10),
      Semantics(
        liveRegion: true,
        child: Text(message, textAlign: TextAlign.center, style: const TextStyle(color: C.red, fontSize: 17, fontWeight: FontWeight.w700)),
      ),
    ]);
  }
}

class CallScreen extends StatefulWidget {
  const CallScreen({super.key, required this.care});
  final Map<String, dynamic> care;
  @override
  State<CallScreen> createState() => _CallScreenState();
}

class _CallScreenState extends State<CallScreen> {
  int secs = 0;
  Timer? timer;

  @override
  void initState() {
    super.initState();
    timer = Timer.periodic(const Duration(seconds: 1), (_) => setState(() => secs++));
  }

  @override
  void dispose() {
    timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final summary = asList(widget.care['summary']).map((e) => '$e').toList();
    final clinics = asList(widget.care['clinics']).map(asMap).take(2).toList();
    return Screen(background: C.night, children: [
      BackHeader(title: 'Nurse line', crumb: secs < 3 ? 'Connecting…' : 'On the call · ${secs ~/ 60}:${two(secs % 60)}', dark: true),
      Text(secs < 3 ? 'Connecting… (prototype: no real call is placed)' : 'Connected · a nurse is listening (prototype: no real call is placed)', style: const TextStyle(color: Color(0xFFC7D2E3))),
      AppCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('READ THIS OUT', style: TextStyle(color: C.red, fontSize: 12, fontWeight: FontWeight.w700, letterSpacing: 0.7)),
          const SizedBox(height: 6),
          for (final l in summary) Text(l, style: const TextStyle(fontSize: 18, height: 1.5)),
        ]),
      ),
      const Text('OPEN NEARBY', style: TextStyle(color: Color(0xFFC7D2E3), fontSize: 12, fontWeight: FontWeight.w700, letterSpacing: 0.7)),
      for (final c in clinics)
        AppCard(
          color: C.ink,
          border: const Color(0xFF2A3547),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${c['name']}', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700)),
            Text('${c['hours']} · ${c['distance']}', style: const TextStyle(color: Color(0xFFC7D2E3), fontSize: 13)),
          ]),
        ),
    ], bottom: [
      BigButton('End call', color: C.red, onPressed: () => goHome(context)),
    ]);
  }
}

class TextNurseScreen extends StatefulWidget {
  const TextNurseScreen({super.key, required this.care});
  final Map<String, dynamic> care;
  @override
  State<TextNurseScreen> createState() => _TextNurseScreenState();
}

class _TextNurseScreenState extends State<TextNurseScreen> {
  late final TextEditingController ctl = TextEditingController(
      text: '${asList(widget.care['summary']).join(' ')} Is this normal, or should I go in tonight?');
  Map<String, dynamic>? sent;

  @override
  void dispose() {
    ctl.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    try {
      final m = asMap(await Api.post('messages', {'to': 'nurse', 'text': ctl.text}));
      if (mounted) setState(() => sent = m);
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  @override
  Widget build(BuildContext context) => Screen(children: [
        const BackHeader(title: 'Text the nurse line', crumb: 'Home › Get care › Text', backLabel: 'Get care'),
        TextField(controller: ctl, minLines: 5, maxLines: 10, decoration: const InputDecoration(labelText: 'Your message')),
        if (sent != null)
          AppCard(
            color: C.tealTint,
            border: const Color(0xFFC3E0DB),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('Nurse line replied', style: TextStyle(fontSize: 13, color: C.muted)),
              const SizedBox(height: 4),
              Text('${sent!['reply']}'),
            ]),
          )
        else
          const Text('Only what you send here is shared. Nothing else from the app is sent.', style: TextStyle(fontSize: 13, color: C.muted)),
      ], bottom: [
        sent != null ? BigButton('Back to Home', color: C.teal, onPressed: () => goHome(context)) : BigButton('Send', onPressed: _send),
      ]);
}

class ErScreen extends StatelessWidget {
  const ErScreen({super.key, required this.clinics});
  final List<dynamic> clinics;
  @override
  Widget build(BuildContext context) => Screen(children: [
        const BackHeader(title: 'Nearest ER and clinics', crumb: 'Home › Get care › Nearby', backLabel: 'Get care'),
        for (final raw in clinics)
          Builder(builder: (context) {
            final c = asMap(raw);
            final er = c['kind'] == 'Emergency room';
            return AppCard(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  Expanded(child: Text('${c['name']}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16))),
                  er ? Pill('${c['kind']}', fg: C.red, bg: C.redTint) : Pill('${c['kind']}'),
                ]),
                const SizedBox(height: 4),
                Text('${c['hours']} · ${c['distance']} · ${c['walk']}', style: const TextStyle(fontSize: 13, color: C.muted)),
                const SizedBox(height: 4),
                SelectableText('Phone: ${c['phone']}', style: const TextStyle(fontWeight: FontWeight.w600)),
              ]),
            );
          }),
        const Text('Tap and hold a number to copy it.', style: TextStyle(fontSize: 13, color: C.muted)),
      ]);
}
