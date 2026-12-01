// Talks to the Bloom Again Node server (../server). All rules (triage, validation,
// summaries) live on the server, so the phone and the web app give the same answers.
import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

class ApiException implements Exception {
  ApiException(this.message, this.status, [this.fields]);
  final String message;
  final int status;
  final Map<String, dynamic>? fields;
  @override
  String toString() => message;
}

class Api {
  Api._();

  /// Set at build time with --dart-define=API_URL=http://192.168.1.20:3000,
  /// or change it in the app (Privacy › Server, or on the connection screen).
  static String baseUrl = const String.fromEnvironment('API_URL', defaultValue: 'http://localhost:3000');

  static Future<dynamic> get(String path) => _send('GET', path);
  static Future<dynamic> post(String path, [Map<String, dynamic>? body]) => _send('POST', path, body);
  static Future<dynamic> patch(String path, Map<String, dynamic> body) => _send('PATCH', path, body);
  static Future<dynamic> delete(String path) => _send('DELETE', path);

  static Future<dynamic> _send(String method, String path, [Map<String, dynamic>? body]) async {
    final base = baseUrl.trim().replaceAll(RegExp(r'/+$'), '');
    final uri = Uri.parse('$base/api/$path');
    final req = http.Request(method, uri);
    req.headers['Content-Type'] = 'application/json';
    if (body != null) req.body = jsonEncode(body);
    http.Response res;
    try {
      final streamed = await req.send().timeout(const Duration(seconds: 10));
      res = await http.Response.fromStream(streamed);
    } catch (_) {
      throw ApiException('Can’t reach the Bloom Again server at $base. Check that it is running and that this phone is on the same Wi-Fi.', 0);
    }
    dynamic data;
    try {
      data = res.bodyBytes.isEmpty ? <String, dynamic>{} : jsonDecode(utf8.decode(res.bodyBytes));
    } catch (_) {
      data = <String, dynamic>{};
    }
    if (res.statusCode >= 400) {
      final m = data is Map ? data : <String, dynamic>{};
      final fields = m['fields'];
      throw ApiException(
        (m['error'] ?? 'Something went wrong. Try again.').toString(),
        res.statusCode,
        fields is Map ? Map<String, dynamic>.from(fields) : null,
      );
    }
    return data;
  }
}
