import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'api.dart';
import 'format.dart';
import 'theme.dart';

/// Disguise (DG5) changes the app's title while it runs.
final ValueNotifier<bool> disguised = ValueNotifier<bool>(false);

/// Haptics: a second output channel for feedback (C2, C8). Works on iPhone and Android.
bool hapticsOn = true;
void buzz([HapticKind k = HapticKind.light]) {
  if (!hapticsOn) return;
  switch (k) {
    case HapticKind.light:
      HapticFeedback.lightImpact();
    case HapticKind.medium:
      HapticFeedback.mediumImpact();
    case HapticKind.heavy:
      HapticFeedback.heavyImpact();
  }
}

enum HapticKind { light, medium, heavy }

void toast(BuildContext context, String msg, {String? action, VoidCallback? onAction}) {
  final m = ScaffoldMessenger.of(context);
  m.hideCurrentSnackBar();
  m.showSnackBar(SnackBar(
    content: Text(msg, style: const TextStyle(fontWeight: FontWeight.w600)),
    duration: Duration(seconds: action != null ? 6 : 3),
    action: action != null && onAction != null ? SnackBarAction(label: action, textColor: Colors.white, onPressed: onAction) : null,
  ));
}

void goHome(BuildContext context) => Navigator.of(context).popUntil((r) => r.isFirst);

/// C5: a labelled "‹ Home" back button (44 px), always top-left, with a "Home › …" location line.
class BackHeader extends StatelessWidget {
  const BackHeader({super.key, required this.title, required this.crumb, this.backLabel = 'Home', this.onBack, this.trailing, this.dark = false});
  final String title;
  final String crumb;
  final String backLabel;
  final VoidCallback? onBack;
  final Widget? trailing;
  final bool dark;

  @override
  Widget build(BuildContext context) {
    final fg = dark ? Colors.white : C.ink;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(children: [
        Semantics(
          button: true,
          label: 'Back to $backLabel',
          child: OutlinedButton.icon(
            onPressed: onBack ?? () => backLabel == 'Home' ? goHome(context) : Navigator.of(context).pop(),
            icon: Icon(Icons.chevron_left, color: fg),
            label: Text(backLabel, style: TextStyle(color: fg, fontWeight: FontWeight.w600, fontSize: 16)),
            style: OutlinedButton.styleFrom(
              minimumSize: const Size(44, 44),
              padding: const EdgeInsets.fromLTRB(6, 0, 14, 0),
              side: BorderSide(color: dark ? const Color(0xFF2A3547) : C.line),
              backgroundColor: dark ? C.ink : C.card,
              shape: const StadiumBorder(),
            ),
          ),
        ),
        const Spacer(),
        if (trailing != null) trailing!,
      ]),
      const SizedBox(height: 10),
      Text(crumb, style: TextStyle(fontSize: 13, color: dark ? const Color(0xFFC7D2E3) : C.muted)),
      const SizedBox(height: 2),
      Text(title, style: TextStyle(fontSize: 26, fontWeight: FontWeight.w700, color: fg, height: 1.15)),
    ]);
  }
}

/// A scrolling screen with an optional bar of actions pinned at the bottom.
class Screen extends StatelessWidget {
  const Screen({super.key, required this.children, this.bottom = const [], this.background = C.bg});
  final List<Widget> children;
  final List<Widget> bottom;
  final Color background;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: background,
      body: SafeArea(
        child: Column(children: [
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(18, 14, 18, 18),
              children: [for (final w in children) Padding(padding: const EdgeInsets.only(bottom: 14), child: w)],
            ),
          ),
          if (bottom.isNotEmpty)
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 0, 18, 14),
              child: Column(children: [for (final w in bottom) Padding(padding: const EdgeInsets.only(top: 8), child: w)]),
            ),
        ]),
      ),
    );
  }
}

class Loading extends StatelessWidget {
  const Loading({super.key});
  @override
  Widget build(BuildContext context) => const Scaffold(body: Center(child: CircularProgressIndicator()));
}

class ErrorView extends StatelessWidget {
  const ErrorView({super.key, required this.message, required this.onRetry});
  final String message;
  final VoidCallback onRetry;
  @override
  Widget build(BuildContext context) => Screen(children: [
        const SizedBox(height: 40),
        const Text('Something went wrong', style: TextStyle(fontSize: 24, fontWeight: FontWeight.w700)),
        Text(message, style: const TextStyle(color: C.muted, fontSize: 16)),
      ], bottom: [
        BigButton('Try again', onPressed: onRetry),
      ]);
}

class AppCard extends StatelessWidget {
  const AppCard({super.key, required this.child, this.color = C.card, this.border = C.line, this.padding = const EdgeInsets.all(16)});
  final Widget child;
  final Color color;
  final Color border;
  final EdgeInsets padding;
  @override
  Widget build(BuildContext context) => Container(
        padding: padding,
        decoration: BoxDecoration(color: color, border: Border.all(color: border), borderRadius: BorderRadius.circular(16)),
        child: child,
      );
}

class Label extends StatelessWidget {
  const Label(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => Text(text.toUpperCase(),
      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, letterSpacing: 0.7, color: C.muted));
}

class Pill extends StatelessWidget {
  const Pill(this.text, {super.key, this.fg = C.teal, this.bg = C.tealTint});
  final String text;
  final Color fg;
  final Color bg;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
        child: Text(text, style: TextStyle(color: fg, fontSize: 12, fontWeight: FontWeight.w700)),
      );
}

Pill trendPill(String t) {
  if (t == 'Easing' || t == 'Settling' || t == 'Normal') return Pill(t);
  if (t == 'Watch' || t == 'Rising') return Pill(t, fg: C.amber, bg: C.amberTint);
  return Pill(t, fg: C.muted, bg: const Color(0xFFEEF1F4));
}

class BigButton extends StatelessWidget {
  const BigButton(this.label, {super.key, required this.onPressed, this.color = C.ink, this.outlined = false, this.icon, this.fg});
  final String label;
  final VoidCallback? onPressed;
  final Color color;
  final bool outlined;
  final IconData? icon;
  final Color? fg;
  @override
  Widget build(BuildContext context) {
    final child = Row(mainAxisAlignment: MainAxisAlignment.center, mainAxisSize: MainAxisSize.min, children: [
      if (icon != null) ...[Icon(icon, size: 20), const SizedBox(width: 8)],
      Flexible(child: Text(label, textAlign: TextAlign.center, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600))),
    ]);
    final shape = RoundedRectangleBorder(borderRadius: BorderRadius.circular(14));
    return SizedBox(
      width: double.infinity,
      child: outlined
          ? OutlinedButton(
              onPressed: onPressed,
              style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(52), foregroundColor: fg ?? C.ink, backgroundColor: C.card, side: BorderSide(color: fg ?? const Color(0xFFC3CBD6), width: 1.2), shape: shape),
              child: child)
          : FilledButton(
              onPressed: onPressed,
              style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(52), backgroundColor: color, foregroundColor: fg ?? Colors.white, shape: shape),
              child: child),
    );
  }
}

class Tile extends StatelessWidget {
  const Tile({super.key, required this.title, required this.subtitle, required this.onTap, this.icon, this.iconFg = C.ink, this.iconBg = C.tealTint, this.color = C.card, this.border = C.line, this.titleColor, this.subtitleColor});
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final IconData? icon;
  final Color iconFg;
  final Color iconBg;
  final Color color;
  final Color border;
  final Color? titleColor;
  final Color? subtitleColor;
  @override
  Widget build(BuildContext context) {
    return Material(
      color: color,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: BorderSide(color: border)),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 72),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            child: Row(children: [
              if (icon != null) ...[
                Container(width: 44, height: 44, decoration: BoxDecoration(color: iconBg, borderRadius: BorderRadius.circular(12)), child: Icon(icon, color: iconFg)),
                const SizedBox(width: 14),
              ],
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(title, style: TextStyle(fontSize: 18, fontWeight: FontWeight.w600, color: titleColor ?? C.ink)),
                  const SizedBox(height: 2),
                  Text(subtitle, style: TextStyle(fontSize: 14, color: subtitleColor ?? C.muted)),
                ]),
              ),
              Icon(Icons.chevron_right, color: subtitleColor ?? C.muted),
            ]),
          ),
        ),
      ),
    );
  }
}

// ---------- Watch readings: C3 (when measured, old readings flagged) and C4 (tap to edit) ----------
const kindNames = {'hr': 'Heart rate', 'bp': 'Blood pressure', 'temp': 'Temperature'};
const kindShort = {'hr': 'Heart rate', 'bp': 'BP', 'temp': 'Temp'};

class WatchCard extends StatelessWidget {
  const WatchCard({super.key, required this.vitals, required this.profile, required this.onChanged, this.title = 'From your watch'});
  final Map<String, dynamic> vitals;
  final Map<String, dynamic> profile;
  final ValueChanged<Map<String, dynamic>> onChanged;
  final String title;

  @override
  Widget build(BuildContext context) {
    final stale = ['hr', 'bp', 'temp'].any((k) => asMap(vitals[k])['stale'] == true);
    final usual = {'hr': '${profile['usual_hr'] ?? 72}', 'bp': '${profile['usual_bp'] ?? '115/75'}', 'temp': '${profile['usual_temp'] ?? 98.4}'};
    final sleep = asMap(vitals['sleep']);
    return AppCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          const Icon(Icons.watch_outlined, size: 20, color: C.teal),
          const SizedBox(width: 8),
          Expanded(child: Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600))),
          TextButton(
            onPressed: () async {
              try {
                final d = await Api.post('watch/sync', {});
                onChanged(asMap(asMap(d)['vitals']));
                if (context.mounted) toast(context, 'New reading from your watch');
              } on ApiException catch (e) {
                if (context.mounted) toast(context, e.message);
              }
            },
            child: const Text('Measure again', style: TextStyle(color: C.teal, fontWeight: FontWeight.w600)),
          ),
        ]),
        const SizedBox(height: 8),
        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          for (final k in ['hr', 'bp', 'temp']) ...[
            Expanded(child: _ReadingTile(kind: k, v: asMap(vitals[k]), usual: usual[k]!, onTap: () => _edit(context, k))),
            if (k != 'temp') const SizedBox(width: 8),
          ],
        ]),
        const SizedBox(height: 8),
        Text(
          '${stale ? 'Some readings are old. Tap “Measure again”.' : 'Tap a reading to correct it.'}${sleep.isNotEmpty ? ' · Sleep ${sleep['value']} h last night' : ''}',
          style: const TextStyle(fontSize: 13, color: C.muted),
        ),
      ]),
    );
  }

  Future<void> _edit(BuildContext context, String kind) async {
    final updated = await showEditReading(context, kind, asMap(vitals[kind]));
    if (updated != null) onChanged(updated);
  }
}

class _ReadingTile extends StatelessWidget {
  const _ReadingTile({required this.kind, required this.v, required this.usual, required this.onTap});
  final String kind;
  final Map<String, dynamic> v;
  final String usual;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final has = v.isNotEmpty;
    final user = v['source'] == 'user';
    final stale = v['stale'] == true;
    final l1 = !has ? 'Off in Privacy' : user ? 'Edited by you' : stale ? 'Old reading' : 'Measured';
    final l2 = !has ? '' : user ? 'at ${clock(v['measured_at'])}' : ago(v['measured_at']);
    final tColor = user ? C.plum : stale ? C.amber : C.teal;
    return Semantics(
      button: true,
      label: '${kindNames[kind]} ${has ? v['value'] : 'off'}. $l1 $l2. Tap to edit.',
      excludeSemantics: true,
      child: Material(
        color: const Color(0xFFF8FAFB),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12), side: BorderSide(color: stale ? const Color(0xFFC99A2E) : C.line)),
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: onTap,
          child: Opacity(
            opacity: stale ? 0.65 : 1,
            child: Padding(
              padding: const EdgeInsets.all(10),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  Expanded(child: Text(kindShort[kind]!, style: const TextStyle(fontSize: 12, color: C.muted))),
                  const Icon(Icons.edit_outlined, size: 14, color: C.soft),
                ]),
                const SizedBox(height: 2),
                FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Text(has ? '${v['value']}${kind == 'temp' ? '°' : ''}' : '—', style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w700)),
                ),
                Text('usual $usual', style: const TextStyle(fontSize: 12, color: C.muted)),
                const SizedBox(height: 2),
                Text(l1, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: tColor)),
                if (l2.isNotEmpty) Text(l2, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: tColor)),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}

/// Sheet to correct a reading. Returns the new vitals map, or null if cancelled.
Future<Map<String, dynamic>?> showEditReading(BuildContext context, String kind, Map<String, dynamic> cur) {
  return showModalBottomSheet<Map<String, dynamic>>(
    context: context,
    isScrollControlled: true,
    backgroundColor: C.card,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
    builder: (ctx) => _EditReadingSheet(kind: kind, cur: cur),
  );
}

class _EditReadingSheet extends StatefulWidget {
  const _EditReadingSheet({required this.kind, required this.cur});
  final String kind;
  final Map<String, dynamic> cur;
  @override
  State<_EditReadingSheet> createState() => _EditReadingSheetState();
}

class _EditReadingSheetState extends State<_EditReadingSheet> {
  final ctl = TextEditingController();
  String? error;
  bool saving = false;

  @override
  void dispose() {
    ctl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final e = readingError(widget.kind, ctl.text);
    if (e != null) {
      setState(() => error = e);
      buzz(HapticKind.medium);
      return;
    }
    setState(() => saving = true);
    try {
      final d = await Api.post('vitals', {'kind': widget.kind, 'value': ctl.text.trim()});
      if (!mounted) return;
      toast(context, '${kindNames[widget.kind]} saved · Entered by you, ${clock(serverNow())}');
      Navigator.of(context).pop(asMap(asMap(d)['vitals']));
    } on ApiException catch (x) {
      setState(() {
        error = x.message;
        saving = false;
      });
    }
  }

  Future<void> _useWatch() async {
    try {
      final d = await Api.delete('vitals/override/${widget.kind}');
      if (!mounted) return;
      toast(context, 'Using your watch reading');
      Navigator.of(context).pop(asMap(asMap(d)['vitals']));
    } on ApiException catch (x) {
      setState(() => error = x.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cur = widget.cur;
    final name = kindNames[widget.kind]!;
    final info = cur.isEmpty
        ? ''
        : cur['source'] == 'user'
            ? 'You entered ${cur['value']} at ${clock(cur['measured_at'])}.${cur['watch_value'] != null ? ' Your watch said ${cur['watch_value']}.' : ''}'
            : 'Your watch measured ${cur['value']} at ${clock(cur['measured_at'])} (${ago(cur['measured_at'])}).';
    final unit = {'hr': 'bpm', 'bp': 'mmHg', 'temp': '°F'}[widget.kind];
    final hint = {'hr': 'e.g. 80', 'bp': 'e.g. 112/72', 'temp': 'e.g. 98.6'}[widget.kind];
    return Padding(
      padding: EdgeInsets.fromLTRB(18, 20, 18, 18 + MediaQuery.of(context).viewInsets.bottom),
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text('Correct your ${name.toLowerCase()}', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
        if (info.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Text(info, style: const TextStyle(color: C.muted))),
        const SizedBox(height: 14),
        TextField(
          controller: ctl,
          autofocus: true,
          keyboardType: widget.kind == 'bp' ? TextInputType.text : const TextInputType.numberWithOptions(decimal: true),
          decoration: InputDecoration(labelText: 'New value ($unit)', hintText: hint, errorText: error, errorMaxLines: 3),
          onChanged: (_) {
            if (error != null) setState(() => error = null);
          },
          onSubmitted: (_) => _save(),
        ),
        const SizedBox(height: 8),
        const Text('Your watch reading is kept, so your clinic can see both.', style: TextStyle(fontSize: 13, color: C.muted)),
        const SizedBox(height: 14),
        Row(children: [
          Expanded(child: BigButton('Use watch reading', outlined: true, onPressed: _useWatch)),
          const SizedBox(width: 10),
          Expanded(child: BigButton(saving ? 'Saving…' : 'Save', onPressed: saving ? null : _save)),
        ]),
        const SizedBox(height: 8),
        BigButton('Cancel', outlined: true, onPressed: () => Navigator.of(context).pop()),
      ]),
    );
  }
}

/// A simple plant drawn from icons; it grows with each day she checks in (DG3).
class PlantIcon extends StatelessWidget {
  const PlantIcon(this.stage, {super.key, this.size = 56});
  final int stage;
  final double size;
  @override
  Widget build(BuildContext context) {
    final icon = [Icons.circle, Icons.grass, Icons.spa, Icons.local_florist][stage.clamp(0, 3).toInt()];
    final color = [const Color(0xFF8A6F5A), const Color(0xFF5E9C8F), const Color(0xFF4F8A7D), const Color(0xFFE59AA6)][stage.clamp(0, 3).toInt()];
    return SizedBox(width: size, height: size, child: Icon(icon, size: stage == 0 ? size * 0.2 : size * 0.85, color: color));
  }
}
