// DG3 · Emotional support that adapts to her mood and pace (Task 04).
import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../format.dart';
import '../theme.dart';
import '../widgets.dart';

Widget activityScreen(String id, int? moodId) {
  switch (id) {
    case 'breathe':
      return BreatheScreen(moodId: moodId);
    case 'music':
      return MusicScreen(moodId: moodId);
    case 'journal':
      return JournalScreen(moodId: moodId);
    default:
      return WalkScreen(moodId: moodId);
  }
}

class MindScreen extends StatefulWidget {
  const MindScreen({super.key});
  @override
  State<MindScreen> createState() => _MindScreenState();
}

class _MindScreenState extends State<MindScreen> {
  Map<String, dynamic>? d;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = asMap(await Api.get('moods'));
      if (mounted) setState(() => d = r);
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  Future<void> _open(Widget w) async {
    await Navigator.of(context).push(MaterialPageRoute(builder: (_) => w));
    _load();
  }

  @override
  Widget build(BuildContext context) {
    final r = d;
    if (r == null) return const Loading();
    final pattern = asMap(r['pattern']);
    final plant = asMap(r['plant']);
    final garden = asList(r['garden']).map((e) => asInt(e)).toList();
    final days = asList(r['days']).map((e) => '$e').toList();
    final tools = [
      ['Slow breathing', '2 minutes', 'breathe'],
      ['Activities', 'Small things that help', 'suggest'],
      ['Journal', 'Only you can see this', 'journal'],
      ['Talk to someone', 'A counsellor or peer', 'support'],
    ];
    return Screen(background: C.plumBg, children: [
      const BackHeader(title: 'Feelings', crumb: 'Home › Feelings'),
      // C7: the first thing on the screen is the task she came for.
      Tile(title: 'Log how I feel', subtitle: 'Takes about 20 seconds', color: C.plum, border: C.plum, titleColor: Colors.white, subtitleColor: const Color(0xFFE9DDEE), onTap: () => _open(const MoodLogScreen())),
      if (pattern['suggest_support'] == true)
        Tile(title: 'Would talking to someone help?', subtitle: 'You have logged ${pattern['low_count']} low days in the last two weeks.', color: C.plumTint, border: const Color(0xFFDDD0E3), onTap: () => _open(const SupportScreen())),
      const Label('Things that can help'),
      GridView.count(
        crossAxisCount: 2,
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        mainAxisSpacing: 8,
        crossAxisSpacing: 8,
        childAspectRatio: 2.1,
        children: [
          for (final t in tools)
            Material(
              color: C.card,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: const BorderSide(color: C.line)),
              child: InkWell(
                borderRadius: BorderRadius.circular(16),
                onTap: () => _open(t[2] == 'suggest' ? const SuggestScreen() : t[2] == 'support' ? const SupportScreen() : activityScreen(t[2], null)),
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.center, children: [
                    Text(t[0], style: const TextStyle(fontWeight: FontWeight.w700)),
                    Text(t[1], style: const TextStyle(fontSize: 13, color: C.muted)),
                  ]),
                ),
              ),
            ),
        ],
      ),
      AppCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Your week', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
          const Text('One plant for each day you check in', style: TextStyle(fontSize: 13, color: C.muted)),
          const SizedBox(height: 8),
          Row(children: [
            for (var i = 0; i < garden.length; i++)
              Expanded(child: Column(children: [PlantIcon(garden[i], size: 40), Text(i < days.length ? days[i] : '', style: const TextStyle(fontSize: 11, color: C.muted))])),
          ]),
          const Divider(height: 24),
          Row(children: [
            PlantIcon(asInt(plant['stage'])),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Text('Today’s plant', style: TextStyle(fontSize: 13, color: C.muted)),
                Text('${plant['label']}', style: const TextStyle(fontWeight: FontWeight.w700)),
                Text('${plant['note']}', style: const TextStyle(fontSize: 13)),
              ]),
            ),
          ]),
        ]),
      ),
    ]);
  }
}

class MoodLogScreen extends StatefulWidget {
  const MoodLogScreen({super.key});
  @override
  State<MoodLogScreen> createState() => _MoodLogScreenState();
}

class _MoodLogScreenState extends State<MoodLogScreen> {
  double mood = 5, settled = 5, energy = 5;
  bool saving = false;

  Future<void> _save() async {
    setState(() => saving = true);
    try {
      final r = asMap(await Api.post('moods', {'mood': mood.round(), 'settled': settled.round(), 'energy': energy.round()}));
      if (!mounted) return;
      Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => SuggestScreen(result: r)));
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => saving = false);
      toast(context, e.message);
    }
  }

  Widget _slider(String q, double v, String value, List<String> scale, ValueChanged<double> onChanged) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [Expanded(child: Text(q, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600))), Text(value, style: const TextStyle(fontWeight: FontWeight.w700))]),
        Slider(value: v, min: 0, max: 10, divisions: 10, activeColor: C.plum, onChanged: onChanged),
        Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [for (final s in scale) Text(s, style: const TextStyle(fontSize: 12, color: C.muted))]),
      ]);

  @override
  Widget build(BuildContext context) {
    final p = plantFor(mood.round(), energy.round());
    return Screen(background: C.plumBg, children: [
      const BackHeader(title: 'Log how you feel', crumb: 'Home › Feelings › Log', backLabel: 'Feelings'),
      _slider('How do you feel?', mood, moodWord(mood.round()), ['Low', 'Okay', 'Good'], (v) => setState(() => mood = v)),
      _slider('How settled are you?', settled, '${settled.round()} / 10', ['Calm', '', 'On edge'], (v) => setState(() => settled = v)),
      _slider('Energy', energy, '${energy.round()} / 10', ['Drained', 'Some', 'Plenty'], (v) => setState(() => energy = v)),
      AppCard(
        child: Row(children: [
          PlantIcon(p.stage, size: 72),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('Today’s plant', style: TextStyle(fontSize: 13, color: C.muted)),
              Text(p.label, style: const TextStyle(fontWeight: FontWeight.w700)),
              Text(p.note, style: const TextStyle(fontSize: 13)),
            ]),
          ),
        ]),
      ),
    ], bottom: [
      BigButton(saving ? 'Saving…' : 'Save', color: C.plum, onPressed: saving ? null : _save),
    ]);
  }
}

class SuggestScreen extends StatefulWidget {
  const SuggestScreen({super.key, this.result});
  final Map<String, dynamic>? result;
  @override
  State<SuggestScreen> createState() => _SuggestScreenState();
}

class _SuggestScreenState extends State<SuggestScreen> {
  bool showMore = false;
  static const _all = [
    {'id': 'breathe', 'title': 'Slow breathing', 'note': '2 minutes, sitting or lying down'},
    {'id': 'music', 'title': 'Calming sounds', 'note': 'Rest with a sound you like'},
    {'id': 'journal', 'title': 'Write a few lines', 'note': 'Only you can see this'},
    {'id': 'walk', 'title': 'A short walk outside', 'note': '10 minutes, at an easy pace'},
  ];

  @override
  Widget build(BuildContext context) {
    final r = widget.result;
    final sug = asMap(r?['suggestions']);
    final first = r == null ? _all.map(asMap).toList() : asList(sug['first']).map(asMap).toList();
    final more = r == null ? <Map<String, dynamic>>[] : asList(sug['more']).map(asMap).toList();
    final moodId = r == null ? null : asInt(asMap(r['mood'])['id']);
    final energy = r == null ? 5 : asInt(asMap(r['mood'])['energy']);
    final support = asMap(r?['pattern'])['suggest_support'] == true;

    Widget item(Map<String, dynamic> a) => Tile(
          title: '${a['title']}',
          subtitle: '${a['note']}',
          onTap: () {
            if (moodId != null) Api.patch('moods/$moodId', {'activity': a['id']});
            Navigator.of(context).push(MaterialPageRoute(builder: (_) => activityScreen('${a['id']}', moodId)));
          },
        );

    return Screen(background: C.plumBg, children: [
      const BackHeader(title: 'For right now', crumb: 'Home › Feelings › Ideas', backLabel: 'Feelings'),
      if (r != null)
        Text(energy <= 3 ? 'Thanks for checking in. Your energy is low today, so these are short and gentle.' : 'Thanks for checking in. Here are a few things that might help.', style: const TextStyle(fontSize: 16)),
      for (final a in first) item(a),
      if (more.isNotEmpty && !showMore)
        Align(alignment: Alignment.centerLeft, child: TextButton(onPressed: () => setState(() => showMore = true), child: Text('Show more options (${more.length})', style: const TextStyle(color: C.teal, fontWeight: FontWeight.w600)))),
      if (showMore) ...[const Label('More options'), for (final a in more) item(a)],
      if (support)
        Tile(title: 'Would talking to someone help?', subtitle: 'A counsellor who understands pregnancy loss', color: C.plumTint, border: const Color(0xFFDDD0E3), onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const SupportScreen()))),
    ]);
  }
}

void finishActivity(BuildContext context, int? moodId) {
  Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => AfterScreen(moodId: moodId)));
}

/// C8: breathing starts only from a real Start button, counts 3-2-1, then guides in and out,
/// with an optional vibration on each breath so she can follow with her eyes closed.
class BreatheScreen extends StatefulWidget {
  const BreatheScreen({super.key, this.moodId});
  final int? moodId;
  @override
  State<BreatheScreen> createState() => _BreatheScreenState();
}

class _BreatheScreenState extends State<BreatheScreen> with SingleTickerProviderStateMixin {
  late final AnimationController grow = AnimationController(vsync: this, duration: const Duration(seconds: 4), reverseDuration: const Duration(seconds: 6), lowerBound: 0.72, upperBound: 1.0, value: 0.72);
  String phase = 'idle';
  int count = 3;
  int left = 120;
  Timer? timer;

  @override
  void dispose() {
    timer?.cancel();
    grow.dispose();
    super.dispose();
  }

  void _start() {
    setState(() {
      phase = 'count';
      count = 3;
    });
    timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (count > 1) {
        setState(() => count--);
      } else {
        t.cancel();
        _inhale();
      }
    });
  }

  void _inhale() {
    if (!mounted) return;
    if (left <= 0) {
      setState(() => phase = 'done');
      buzz(HapticKind.medium);
      return;
    }
    setState(() => phase = 'in');
    buzz();
    grow.forward();
    timer = Timer(const Duration(seconds: 4), _exhale);
    left -= 4;
  }

  void _exhale() {
    if (!mounted) return;
    setState(() => phase = 'out');
    buzz();
    grow.reverse();
    timer = Timer(const Duration(seconds: 6), _inhale);
    left -= 6;
  }

  @override
  Widget build(BuildContext context) {
    final text = {'idle': 'Ready when you are', 'count': '$count', 'in': 'Breathe in…', 'out': 'Breathe out…', 'done': 'Well done'}[phase]!;
    final line = phase == 'idle' ? 'Tap Start, then breathe with the circle: in as it grows, out as it shrinks.' : phase == 'done' ? 'Two minutes done.' : 'About ${(left / 60).ceil().clamp(1, 2)} min left';
    return Screen(background: C.plumBg, children: [
      const BackHeader(title: 'Slow breathing', crumb: 'Home › Feelings › Breathing', backLabel: 'Feelings'),
      Text(line, style: const TextStyle(color: C.muted, fontSize: 16)),
      Center(
        child: ScaleTransition(
          scale: grow,
          child: Container(
            width: 230,
            height: 230,
            alignment: Alignment.center,
            decoration: const BoxDecoration(shape: BoxShape.circle, gradient: RadialGradient(colors: [Color(0xFFCDB8D6), Color(0xFFA98AB4), Color(0xFF8E6A9A)])),
            child: Semantics(liveRegion: true, child: Text(text, textAlign: TextAlign.center, style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w700))),
          ),
        ),
      ),
      SwitchListTile(
        contentPadding: EdgeInsets.zero,
        title: const Text('Gentle vibration', style: TextStyle(fontWeight: FontWeight.w600)),
        subtitle: const Text('Feel each breath with your eyes closed'),
        value: hapticsOn,
        activeColor: C.plum,
        onChanged: (v) {
          setState(() => hapticsOn = v);
          Api.patch('profile', {'haptics': v});
          if (v) buzz();
        },
      ),
    ], bottom: [
      phase == 'idle' ? BigButton('Start', color: C.plum, onPressed: _start) : BigButton('I’m done', color: C.plum, onPressed: () => finishActivity(context, widget.moodId)),
    ]);
  }
}

class _TimerScreen extends StatefulWidget {
  const _TimerScreen({required this.title, required this.crumb, required this.intro, required this.seconds, required this.countDown, required this.startLabel, this.moodId});
  final String title, crumb, intro, startLabel;
  final int seconds;
  final bool countDown;
  final int? moodId;
  @override
  State<_TimerScreen> createState() => _TimerScreenState();
}

class _TimerScreenState extends State<_TimerScreen> {
  late int t = widget.countDown ? widget.seconds : 0;
  bool on = false;
  Timer? timer;

  @override
  void dispose() {
    timer?.cancel();
    super.dispose();
  }

  void _toggle() {
    setState(() => on = !on);
    timer?.cancel();
    if (on) {
      timer = Timer.periodic(const Duration(seconds: 1), (_) {
        setState(() {
          if (widget.countDown) {
            if (t > 0) t--;
          } else {
            t++;
          }
        });
      });
    }
  }

  @override
  Widget build(BuildContext context) => Screen(background: C.plumBg, children: [
        BackHeader(title: widget.title, crumb: widget.crumb, backLabel: 'Feelings'),
        Text(widget.intro, style: const TextStyle(color: C.muted, fontSize: 16)),
        AppCard(child: Center(child: Text('${t ~/ 60}:${two(t % 60)}', style: const TextStyle(fontSize: 44, fontWeight: FontWeight.w700, fontFeatures: [FontFeature.tabularFigures()])))),
        BigButton(on ? 'Pause' : widget.startLabel, outlined: true, onPressed: _toggle),
      ], bottom: [
        BigButton('I’m done', color: C.plum, onPressed: () => finishActivity(context, widget.moodId)),
      ]);
}

class WalkScreen extends StatelessWidget {
  const WalkScreen({super.key, this.moodId});
  final int? moodId;
  @override
  Widget build(BuildContext context) => _TimerScreen(title: 'A short walk', crumb: 'Home › Feelings › Walk', intro: 'Go at an easy pace. Stop if you feel dizzy or the bleeding increases.', seconds: 600, countDown: true, startLabel: 'Start walk', moodId: moodId);
}

class MusicScreen extends StatelessWidget {
  const MusicScreen({super.key, this.moodId});
  final int? moodId;
  @override
  Widget build(BuildContext context) => _TimerScreen(title: 'Calming sounds', crumb: 'Home › Feelings › Sounds', intro: 'Put on a sound you find calming and rest. Bloom keeps time so you don’t have to.', seconds: 0, countDown: false, startLabel: 'Start resting', moodId: moodId);
}

class JournalScreen extends StatefulWidget {
  const JournalScreen({super.key, this.moodId});
  final int? moodId;
  @override
  State<JournalScreen> createState() => _JournalScreenState();
}

class _JournalScreenState extends State<JournalScreen> {
  final ctl = TextEditingController();
  List<Map<String, dynamic>> entries = [];
  static const prompts = ['One thing that felt hard today was ', 'Something small that helped was ', 'I wish someone knew '];

  @override
  void initState() {
    super.initState();
    Api.get('journal').then((d) {
      if (mounted) setState(() => entries = asList(asMap(d)['entries']).map(asMap).toList());
    }, onError: (Object _) {});
  }

  @override
  void dispose() {
    ctl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    try {
      await Api.post('journal', {'text': ctl.text});
      if (widget.moodId != null) Api.patch('moods/${widget.moodId}', {'activity': 'journal'});
      if (!mounted) return;
      toast(context, 'Saved. Only you can see this.');
      finishActivity(context, widget.moodId);
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  @override
  Widget build(BuildContext context) => Screen(background: C.plumBg, children: [
        const BackHeader(title: 'Journal', crumb: 'Home › Feelings › Journal', backLabel: 'Feelings'),
        const Text('Only you can see this. It is never shared, even with your clinic.', style: TextStyle(fontSize: 13, color: C.muted)),
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final p in prompts)
            ActionChip(
              label: Text('${p.trim()}…'),
              onPressed: () {
                ctl.text = ctl.text.isEmpty ? p : '${ctl.text}\n$p';
                ctl.selection = TextSelection.collapsed(offset: ctl.text.length);
              },
            ),
        ]),
        TextField(controller: ctl, minLines: 6, maxLines: 14, decoration: const InputDecoration(hintText: 'Write as much or as little as you like.')),
        BigButton('Save', color: C.plum, onPressed: _save),
        if (entries.isNotEmpty) const Label('Earlier'),
        for (final e in entries.take(3))
          AppCard(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('${dateShort(e['created_at'])} · ${clock(e['created_at'])}', style: const TextStyle(fontSize: 13, color: C.muted)),
              const SizedBox(height: 4),
              Text('${e['text']}'),
            ]),
          ),
      ]);
}

class AfterScreen extends StatefulWidget {
  const AfterScreen({super.key, this.moodId});
  final int? moodId;
  @override
  State<AfterScreen> createState() => _AfterScreenState();
}

class _AfterScreenState extends State<AfterScreen> {
  String? answer;

  Future<void> _answer(String a) async {
    setState(() => answer = a);
    try {
      var id = widget.moodId;
      id ??= asInt(asMap(asMap(await Api.get('moods'))['latest'])['id'], -1);
      if (id >= 0) await Api.patch('moods/$id', {'after': a});
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    const msg = {
      'better': ['Glad it helped.', 'Your plant grew a little today.'],
      'same': ['That’s okay.', 'Some days are like this. You can try something else, or just rest.'],
      'worse': ['Thank you for telling me.', 'You don’t have to carry this alone.'],
    };
    final a = answer;
    return Screen(background: C.plumBg, children: [
      const BackHeader(title: 'How do you feel now?', crumb: 'Home › Feelings', backLabel: 'Feelings'),
      if (a != null) ...[
        Text(msg[a]![0], style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w700)),
        Text(msg[a]![1], style: const TextStyle(fontSize: 16)),
      ] else
        const Text('Compared with before you started.', style: TextStyle(color: C.muted)),
      Row(children: [
        for (final k in [
          ['better', 'Better'],
          ['same', 'The same'],
          ['worse', 'Worse'],
        ]) ...[
          Expanded(
            child: SizedBox(
              height: 60,
              child: a == k[0]
                  ? FilledButton(onPressed: () => _answer(k[0]), style: FilledButton.styleFrom(backgroundColor: C.plum), child: Text(k[1]))
                  : OutlinedButton(onPressed: () => _answer(k[0]), style: OutlinedButton.styleFrom(backgroundColor: C.card), child: Text(k[1], style: const TextStyle(color: C.ink))),
            ),
          ),
          if (k[0] != 'worse') const SizedBox(width: 8),
        ],
      ]),
    ], bottom: [
      if (a == 'worse') BigButton('Talk to someone', color: C.plum, onPressed: () => Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const SupportScreen()))),
      if (a == 'same') BigButton('Try something else', outlined: true, onPressed: () => Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const SuggestScreen()))),
      if (a != null) BigButton('Back to Home', outlined: true, onPressed: () => goHome(context)),
    ]);
  }
}

class SupportScreen extends StatefulWidget {
  const SupportScreen({super.key});
  @override
  State<SupportScreen> createState() => _SupportScreenState();
}

class _SupportScreenState extends State<SupportScreen> {
  final ctl = TextEditingController();
  Map<String, dynamic>? sent;

  @override
  void dispose() {
    ctl.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final text = ctl.text.trim().isEmpty ? 'I would like to talk about how I have been feeling since my loss.' : ctl.text;
    try {
      final m = asMap(await Api.post('messages', {'to': 'counsellor', 'text': text}));
      if (mounted) setState(() => sent = m);
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  @override
  Widget build(BuildContext context) => Screen(background: C.plumBg, children: [
        const BackHeader(title: 'Talk to someone', crumb: 'Home › Feelings › Support', backLabel: 'Feelings'),
        const Text('If you want, you can talk to someone who understands pregnancy loss. Nothing is posted anywhere, and no one else is told.', style: TextStyle(fontSize: 16)),
        AppCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('A counsellor who understands pregnancy loss', style: TextStyle(fontWeight: FontWeight.w700)),
            const Text('Video or chat · replies within a day', style: TextStyle(fontSize: 13, color: C.muted)),
            const SizedBox(height: 10),
            if (sent != null)
              AppCard(color: C.plumTint, border: const Color(0xFFDDD0E3), child: Text('${sent!['reply']}'))
            else ...[
              TextField(controller: ctl, minLines: 3, maxLines: 6, decoration: const InputDecoration(labelText: 'Write a first message (optional)', hintText: 'I would like to talk about how I have been feeling since my loss.')),
              const SizedBox(height: 10),
              BigButton('Send to counsellor', color: C.plum, onPressed: _send),
            ],
          ]),
        ),
        const AppCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Peer support line', style: TextStyle(fontWeight: FontWeight.w700)),
            Text('People who have been through a loss · evenings', style: TextStyle(fontSize: 13, color: C.muted)),
          ]),
        ),
        const AppCard(
          color: C.redTint,
          border: Color(0xFFF2C3BE),
          child: Text('If you are thinking about hurting yourself, call or text 988 (Suicide & Crisis Lifeline, US), or your local emergency number. You can also hold to call the nurse line from Body.', style: TextStyle(fontSize: 14)),
        ),
      ]);
}
