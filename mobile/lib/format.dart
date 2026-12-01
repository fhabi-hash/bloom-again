// Small helpers shared by the screens.

Map<String, dynamic> asMap(dynamic v) => v is Map ? Map<String, dynamic>.from(v) : <String, dynamic>{};
List<dynamic> asList(dynamic v) => v is List ? v : <dynamic>[];
int asInt(dynamic v, [int fallback = 0]) => v is num ? v.toInt() : (int.tryParse('$v') ?? fallback);

/// The server's clock can be set for a demo (CLOCK=...), so times are measured against it.
int _offsetMs = 0;
void setServerNow(dynamic serverNowMs) {
  if (serverNowMs is num) _offsetMs = serverNowMs.toInt() - DateTime.now().millisecondsSinceEpoch;
}

int serverNow() => DateTime.now().millisecondsSinceEpoch + _offsetMs;

DateTime ms(dynamic v) => DateTime.fromMillisecondsSinceEpoch(asInt(v));
String two(int n) => n.toString().padLeft(2, '0');

String clock(dynamic v) {
  final d = ms(v);
  final h = d.hour % 12 == 0 ? 12 : d.hour % 12;
  return '$h:${two(d.minute)} ${d.hour >= 12 ? 'PM' : 'AM'}';
}

String ago(dynamic v) {
  final m = ((serverNow() - asInt(v)) / 60000).round();
  if (m < 1) return 'just now';
  if (m < 60) return '$m min ago';
  final h = (m / 60).round();
  if (h < 24) return '$h h ago';
  final d = (h / 24).round();
  return '$d day${d > 1 ? 's' : ''} ago';
}

const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const _days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
String dateShort(dynamic v) {
  final d = ms(v);
  return '${_months[d.month - 1]} ${d.day}';
}

String weekday(dynamic v) => _days[ms(v).weekday - 1];
String dayLong(dynamic v) {
  final d = ms(v);
  return '${_days[d.weekday - 1]}, ${_months[d.month - 1]} ${d.day}';
}

String moodWord(int m) => m <= 2 ? 'Very low' : m <= 4 ? 'Low' : m <= 6 ? 'Okay' : m <= 8 ? 'Good' : 'Very good';

class Plant {
  const Plant(this.stage, this.label, this.note);
  final int stage;
  final String label;
  final String note;
}

Plant plantFor(int? mood, int? energy) {
  if (mood == null) return const Plant(0, 'Waiting for today', 'Log how you feel and today’s plant appears.');
  if (mood <= 3) return const Plant(1, 'Resting today', 'Plants grow on quiet days too. It is taking it slow.');
  if (mood <= 6) return const Plant(2, 'Growing slowly', 'A small new leaf today.');
  return Plant(3, 'Blooming a little', (energy ?? 0) >= 6 ? 'A flower opened today.' : 'A bud is forming.');
}

/// Same checks as shared/logic.js validateReading, so errors show before saving (the server checks again).
String? readingError(String kind, String raw) {
  final s = raw.trim();
  if (s.isEmpty) return 'Enter a value, or tap “Use watch reading”.';
  if (kind == 'bp') {
    final m = RegExp(r'^(\d{2,3})\s*/\s*(\d{2,3})$').firstMatch(s);
    if (m == null) return 'Write it as two numbers, like 112/72.';
    final sys = int.parse(m.group(1)!);
    final dia = int.parse(m.group(2)!);
    if (sys < 70 || sys > 220) return 'The top number should be between 70 and 220.';
    if (dia < 40 || dia > 140) return 'The bottom number should be between 40 and 140.';
    if (dia >= sys) return 'The top number must be higher than the bottom number.';
    return null;
  }
  if (!RegExp(r'^\d{1,3}(\.\d)?$').hasMatch(s)) return kind == 'temp' ? 'Use a number like 98.6.' : 'Use whole numbers only.';
  final v = double.parse(s);
  if (kind == 'hr') {
    if (v != v.roundToDouble()) return 'Use whole numbers only.';
    if (v < 30 || v > 220) return 'Heart rate should be between 30 and 220 bpm.';
  }
  if (kind == 'temp' && (v < 93 || v > 108)) return 'Temperature should be between 93 and 108 °F.';
  return null;
}
