// DG2 · Personalised medication and self-care support (Task 03).
import 'package:flutter/material.dart';

import '../api.dart';
import '../format.dart';
import '../theme.dart';
import '../widgets.dart';

void backToMeds(BuildContext context) => Navigator.of(context).popUntil((r) => r.settings.name == 'meds' || r.isFirst);

class MedsScreen extends StatefulWidget {
  const MedsScreen({super.key});
  @override
  State<MedsScreen> createState() => _MedsScreenState();
}

class _MedsScreenState extends State<MedsScreen> {
  Map<String, dynamic>? d;
  int? openWhy;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = asMap(await Api.get('medicines'));
      if (mounted) setState(() => d = r);
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  Future<void> _take(Map<String, dynamic> dose) async {
    final id = dose['id'];
    try {
      await Api.post('doses/$id/take');
      buzz();
      if (!mounted) return;
      // C6: Undo makes a slip cheap to fix.
      toast(context, '${dose['name']} marked taken', action: 'Undo', onAction: () async {
        await Api.post('doses/$id/undo');
        _load();
      });
      _load();
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  Future<void> _untake(Map<String, dynamic> dose) async {
    await Api.post('doses/${dose['id']}/undo');
    if (!mounted) return;
    toast(context, '${dose['name']} marked not taken');
    _load();
  }

  Future<void> _add() async {
    await Navigator.of(context).push(MaterialPageRoute(builder: (_) => const AddMedScreen()));
    _load();
  }

  @override
  Widget build(BuildContext context) {
    final r = d;
    if (r == null) return const Loading();
    final today = asList(r['today']).map(asMap).toList();
    final due = today.where((x) => x['due_now'] == true).toList();
    final groups = ['Morning', 'Afternoon', 'Night'].map((g) => MapEntry(g, today.where((x) => x['slot'] == g).toList())).where((e) => e.value.isNotEmpty);

    return Screen(children: [
      BackHeader(
        title: 'Medicine',
        crumb: 'Home › Medicine',
        trailing: FilledButton.icon(
          onPressed: _add,
          icon: const Icon(Icons.add, size: 18),
          label: const Text('Add medicine'),
          style: FilledButton.styleFrom(backgroundColor: C.ink, minimumSize: const Size(44, 44)),
        ),
      ),
      Align(alignment: Alignment.centerLeft, child: Pill('${r['taken']} of ${r['total']} taken today')),
      if (due.isNotEmpty)
        AppCard(
          color: C.ink,
          border: C.ink,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Due now · ${due.first['time']}', style: const TextStyle(color: Color(0xFFC7D2E3), fontSize: 13)),
            const SizedBox(height: 4),
            Text('${due.first['name']}, ${'${due.first['dose']}'.toLowerCase()}', style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w700)),
            const SizedBox(height: 10),
            Row(children: [
              Expanded(child: BigButton('Taken', color: Colors.white, fg: C.ink, onPressed: () => _take(due.first))),
              const SizedBox(width: 10),
              Expanded(child: BigButton('Snooze 10 min', color: const Color(0xFF2E4160), onPressed: () => toast(context, 'I’ll remind you again in 10 minutes'))),
            ]),
          ]),
        ),
      if (r['tip'] != null)
        AppCard(color: C.tealTint, border: const Color(0xFFC3E0DB), child: Text('For you today: ${r['tip']}', style: const TextStyle(fontSize: 14))),
      for (final g in groups) ...[
        Label(g.key),
        for (final x in g.value) _doseRow(x),
      ],
      BigButton('Add from prescription card', outlined: true, icon: Icons.photo_camera_outlined, onPressed: _add),
    ]);
  }

  Widget _doseRow(Map<String, dynamic> x) {
    final taken = x['taken_at'] != null;
    final dueNow = x['due_now'] == true;
    final id = asInt(x['id']);
    return Container(
      padding: const EdgeInsets.fromLTRB(14, 10, 4, 10),
      decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(14), border: Border.all(color: dueNow ? C.teal : C.line, width: dueNow ? 2 : 1)),
      child: Row(children: [
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${x['name']}', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: taken ? C.muted : C.ink)),
            Text('${x['time']} · ${x['dose']}${taken ? ' · taken ${clock(x['taken_at'])}' : ''}', style: const TextStyle(fontSize: 13, color: C.muted)),
            if (openWhy == id)
              Text('${x['purpose']}', style: const TextStyle(fontSize: 13))
            else
              GestureDetector(
                onTap: () => setState(() => openWhy = id),
                child: const Padding(padding: EdgeInsets.symmetric(vertical: 4), child: Text('What’s it for?', style: TextStyle(fontSize: 13, color: C.teal, fontWeight: FontWeight.w600))),
              ),
          ]),
        ),
        // C6: a 28 px box at the right edge inside a 44 px hit area. Flutter's tap recogniser
        // gives way to the scroll once the finger moves past the touch slop, so a scroll is never a tick.
        Semantics(
          checked: taken,
          label: '${x['name']} at ${x['time']} taken',
          child: InkResponse(
            radius: 24,
            onTap: () => taken ? _untake(x) : _take(x),
            child: SizedBox(
              width: 44,
              height: 44,
              child: Center(
                child: Container(
                  width: 28,
                  height: 28,
                  decoration: BoxDecoration(color: taken ? C.teal : Colors.transparent, borderRadius: BorderRadius.circular(8), border: Border.all(color: taken ? C.teal : const Color(0xFF9AA5B4), width: 2)),
                  child: taken ? const Icon(Icons.check, size: 18, color: Colors.white) : null,
                ),
              ),
            ),
          ),
        ),
      ]),
    );
  }
}

class AddMedScreen extends StatelessWidget {
  const AddMedScreen({super.key});
  @override
  Widget build(BuildContext context) => Screen(children: [
        const BackHeader(title: 'Add medicine', crumb: 'Home › Medicine › Add', backLabel: 'Medicine'),
        const Text('Add what your clinic gave you. You can change it later.', style: TextStyle(color: C.muted)),
        Tile(title: 'Scan a prescription card', subtitle: 'Check what Bloom reads before it is added', icon: Icons.photo_camera_outlined, iconFg: C.teal, onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const ScanScreen()))),
        Tile(title: 'Type it in', subtitle: 'Name, how much, and when', icon: Icons.edit_outlined, iconFg: C.teal, onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const TypeMedScreen()))),
      ]);
}

class ScanScreen extends StatefulWidget {
  const ScanScreen({super.key});
  @override
  State<ScanScreen> createState() => _ScanScreenState();
}

class _ScanScreenState extends State<ScanScreen> {
  bool reading = false;

  Future<void> _scan() async {
    setState(() => reading = true);
    try {
      final r = asMap(await Api.get('medicines/scan'));
      await Future<void>.delayed(const Duration(milliseconds: 1200));
      if (!mounted) return;
      setState(() => reading = false);
      final items = asList(r['items']).map(asMap).toList();
      Navigator.of(context).push(MaterialPageRoute(builder: (_) => CheckScanScreen(items: items)));
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => reading = false);
      toast(context, e.message);
    }
  }

  @override
  Widget build(BuildContext context) => Screen(children: [
        const BackHeader(title: 'Scan the card', crumb: 'Home › Medicine › Scan', backLabel: 'Add'),
        AppCard(
          border: const Color(0xFFC3CBD6),
          child: SizedBox(
            height: 200,
            child: Center(
              child: reading
                  ? const Column(mainAxisSize: MainAxisSize.min, children: [CircularProgressIndicator(), SizedBox(height: 12), Text('Reading the card…', style: TextStyle(fontWeight: FontWeight.w700))])
                  : const Column(mainAxisSize: MainAxisSize.min, children: [Icon(Icons.photo_camera_outlined, size: 36), SizedBox(height: 8), Text('Lay the card flat in good light.', textAlign: TextAlign.center)]),
            ),
          ),
        ),
        const Text('Prototype: the camera and text reading come in a later build (image_picker plus on-device text recognition). For now Bloom shows the example card so you can check it.', style: TextStyle(fontSize: 13, color: C.muted)),
      ], bottom: [
        BigButton('Use the example card', onPressed: reading ? null : _scan),
        TextButton(onPressed: () => Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const TypeMedScreen())), child: const Text('Type it in instead', style: TextStyle(color: C.teal, fontWeight: FontWeight.w600))),
      ]);
}

class CheckScanScreen extends StatefulWidget {
  const CheckScanScreen({super.key, required this.items});
  final List<Map<String, dynamic>> items;
  @override
  State<CheckScanScreen> createState() => _CheckScanScreenState();
}

class _CheckScanScreenState extends State<CheckScanScreen> {
  late final List<TextEditingController> names = widget.items.map((m) => TextEditingController(text: '${m['name']}')).toList();
  late final List<TextEditingController> doses = widget.items.map((m) => TextEditingController(text: '${m['dose']}')).toList();

  @override
  void dispose() {
    for (final c in [...names, ...doses]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    final items = [
      for (var i = 0; i < widget.items.length; i++) {...widget.items[i], 'name': names[i].text, 'dose': doses[i].text},
    ];
    try {
      await Api.post('medicines', {'items': items});
      if (!mounted) return;
      toast(context, '${items.length} medicines added to your schedule');
      backToMeds(context);
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  @override
  Widget build(BuildContext context) => Screen(children: [
        const BackHeader(title: 'Check what Bloom read', crumb: 'Home › Medicine › Check', backLabel: 'Scan'),
        const Text('Compare each line with your card. Fix anything that looks wrong.', style: TextStyle(color: C.muted)),
        for (var i = 0; i < widget.items.length; i++)
          AppCard(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              TextField(controller: names[i], decoration: const InputDecoration(labelText: 'Medicine')),
              const SizedBox(height: 10),
              TextField(controller: doses[i], decoration: const InputDecoration(labelText: 'How much')),
              const SizedBox(height: 8),
              Text('When: ${asList(widget.items[i]['times']).join(', ')} · for ${widget.items[i]['days']} days', style: const TextStyle(fontSize: 13, color: C.muted)),
            ]),
          ),
      ], bottom: [
        BigButton('Looks right, add to my schedule', onPressed: _save),
      ]);
}

class TypeMedScreen extends StatefulWidget {
  const TypeMedScreen({super.key});
  @override
  State<TypeMedScreen> createState() => _TypeMedScreenState();
}

class _TypeMedScreenState extends State<TypeMedScreen> {
  final name = TextEditingController();
  final dose = TextEditingController();
  final days = TextEditingController();
  final purpose = TextEditingController();
  final times = <String>{};
  Map<String, dynamic> errors = {};
  static const options = [
    ['08:00', '8 AM'],
    ['14:00', '2 PM'],
    ['20:00', '8 PM'],
    ['21:00', '9 PM'],
  ];

  @override
  void dispose() {
    for (final c in [name, dose, days, purpose]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    final sorted = times.toList()..sort();
    try {
      await Api.post('medicines', {'name': name.text, 'dose': dose.text, 'times': sorted, 'days': days.text, 'purpose': purpose.text});
      if (!mounted) return;
      toast(context, '${name.text.trim()} added to your schedule');
      backToMeds(context);
    } on ApiException catch (e) {
      if (mounted) setState(() => errors = e.fields ?? {'name': e.message});
    }
  }

  @override
  Widget build(BuildContext context) => Screen(children: [
        const BackHeader(title: 'Type it in', crumb: 'Home › Medicine › Add', backLabel: 'Add'),
        TextField(controller: name, decoration: InputDecoration(labelText: 'Medicine name', errorText: errors['name'] as String?, errorMaxLines: 2)),
        TextField(controller: dose, decoration: InputDecoration(labelText: 'How much', hintText: '1 tablet', errorText: errors['dose'] as String?, errorMaxLines: 2)),
        const Text('When', style: TextStyle(fontWeight: FontWeight.w600)),
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final o in options)
            FilterChip(
              label: Text(o[1]),
              selected: times.contains(o[0]),
              onSelected: (v) => setState(() => v ? times.add(o[0]) : times.remove(o[0])),
            ),
        ]),
        if (errors['times'] != null) Text('${errors['times']}', style: const TextStyle(color: C.red, fontSize: 13)),
        TextField(controller: days, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'For how many days? (optional)')),
        TextField(controller: purpose, decoration: const InputDecoration(labelText: 'What it’s for (optional)')),
      ], bottom: [
        BigButton('Add to my schedule', onPressed: _save),
      ]);
}
