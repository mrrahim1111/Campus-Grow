import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:supabase_flutter/supabase_flutter.dart';
import '../constants/app_strings.dart';

class MobileApiService {
  static String? get _accessToken =>
      Supabase.instance.client.auth.currentSession?.accessToken;

  static Map<String, String> _authHeaders({bool json = true}) {
    final token = _accessToken;
    return {
      if (json) 'Content-Type': 'application/json',
      if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
    };
  }

  static Future<Map<String, dynamic>?> fetchCreditsWallet() async {
    if (_accessToken == null) return null;
    try {
      final res = await http
          .get(
            Uri.parse('${AppStrings.webApiBaseUrl}/api/credits'),
            headers: _authHeaders(),
          )
          .timeout(const Duration(seconds: 10));
      if (res.statusCode == 200) {
        return jsonDecode(res.body) as Map<String, dynamic>;
      }
    } catch (e) {
      debugPrint('[MobileApiService.fetchCreditsWallet]: $e');
    }
    return null;
  }

  static Future<Map<String, dynamic>?> fetchReminders() async {
    if (_accessToken == null) return null;
    try {
      final res = await http
          .get(
            Uri.parse('${AppStrings.webApiBaseUrl}/api/reminders'),
            headers: _authHeaders(),
          )
          .timeout(const Duration(seconds: 10));
      if (res.statusCode == 200) {
        return jsonDecode(res.body) as Map<String, dynamic>;
      }
    } catch (e) {
      debugPrint('[MobileApiService.fetchReminders]: $e');
    }
    return null;
  }

  static Future<bool> createReminder({
    required String title,
    required String reminderTime,
    String subject = 'Engineering Study',
    String repeatType = 'daily',
    String timezone = 'Asia/Kolkata',
  }) async {
    if (_accessToken == null) return false;
    try {
      final res = await http
          .post(
            Uri.parse('${AppStrings.webApiBaseUrl}/api/reminders'),
            headers: _authHeaders(),
            body: jsonEncode({
              'title': title,
              'subject': subject,
              'reminderTime': reminderTime,
              'repeatType': repeatType,
              'timezone': timezone,
            }),
          )
          .timeout(const Duration(seconds: 10));
      return res.statusCode == 200 || res.statusCode == 201;
    } catch (e) {
      debugPrint('[MobileApiService.createReminder]: $e');
      return false;
    }
  }

  static Future<bool> toggleReminder(String id, bool enabled) async {
    if (_accessToken == null) return false;
    try {
      final res = await http
          .patch(
            Uri.parse('${AppStrings.webApiBaseUrl}/api/reminders'),
            headers: _authHeaders(),
            body: jsonEncode({'id': id, 'enabled': enabled}),
          )
          .timeout(const Duration(seconds: 10));
      return res.statusCode == 200;
    } catch (e) {
      debugPrint('[MobileApiService.toggleReminder]: $e');
      return false;
    }
  }

  static Future<bool> deleteReminder(String id) async {
    if (_accessToken == null) return false;
    try {
      final res = await http
          .delete(
            Uri.parse('${AppStrings.webApiBaseUrl}/api/reminders?id=$id'),
            headers: _authHeaders(),
          )
          .timeout(const Duration(seconds: 10));
      return res.statusCode == 200;
    } catch (e) {
      debugPrint('[MobileApiService.deleteReminder]: $e');
      return false;
    }
  }

  static Future<Map<String, dynamic>?> fetchNotifications() async {
    if (_accessToken == null) return null;
    try {
      final res = await http
          .get(
            Uri.parse('${AppStrings.webApiBaseUrl}/api/notifications'),
            headers: _authHeaders(),
          )
          .timeout(const Duration(seconds: 10));
      if (res.statusCode == 200) {
        return jsonDecode(res.body) as Map<String, dynamic>;
      }
    } catch (e) {
      debugPrint('[MobileApiService.fetchNotifications]: $e');
    }
    return null;
  }

  static Future<bool> uploadAvatarBytes({
    required Uint8List bytes,
    required String filename,
  }) async {
    final token = _accessToken;
    if (token == null) return false;
    try {
      final request = http.MultipartRequest(
        'POST',
        Uri.parse('${AppStrings.webApiBaseUrl}/api/profile/avatar'),
      );
      request.headers['Authorization'] = 'Bearer $token';
      request.files.add(
        http.MultipartFile.fromBytes('file', bytes, filename: filename),
      );
      final streamed = await request.send().timeout(const Duration(seconds: 20));
      return streamed.statusCode == 200;
    } catch (e) {
      debugPrint('[MobileApiService.uploadAvatarBytes]: $e');
      return false;
    }
  }

  static Future<bool> registerPushToken({
    required String platform,
    required String token,
    String deviceName = '',
  }) async {
    if (_accessToken == null) return false;
    try {
      final res = await http
          .post(
            Uri.parse('${AppStrings.webApiBaseUrl}/api/notifications/register-token'),
            headers: _authHeaders(),
            body: jsonEncode({
              'platform': platform,
              'token': token,
              'deviceName': deviceName,
            }),
          )
          .timeout(const Duration(seconds: 10));
      return res.statusCode == 200;
    } catch (e) {
      debugPrint('[MobileApiService.registerPushToken]: $e');
      return false;
    }
  }
}
