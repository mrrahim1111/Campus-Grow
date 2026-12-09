import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../constants/app_strings.dart';

class SupabaseService {
  static final SupabaseService instance = SupabaseService._internal();
  SupabaseService._internal();

  SupabaseClient get client => Supabase.instance.client;

  User? get currentUser => client.auth.currentUser;
  bool get isAuthenticated => currentUser != null;

  static Future<void> initialize() async {
    try {
      await Supabase.initialize(
        url: AppStrings.supabaseUrl,
        anonKey: AppStrings.supabaseAnonKey,
      );
    } catch (e) {
      debugPrint('[Supabase Init Error]: $e');
    }
  }

  // ── Authentication ──────────────────────────────────────────────────────────

  Future<AuthResponse> signInWithPassword({
    required String email,
    required String password,
  }) async {
    final response = await client.auth.signInWithPassword(
      email: email,
      password: password,
    );

    // Cache user credentials locally for fast startup
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('user_email', email);
    await prefs.setBool('is_authenticated', true);

    return response;
  }

  Future<AuthResponse> signUpWithPassword({
    required String email,
    required String password,
    String name = 'Student',
    String branch = 'Computer Science',
    String year = '1st Year',
  }) async {
    final response = await client.auth.signUp(
      email: email,
      password: password,
      data: {
        'name': name,
        'branch': branch,
        'year': year,
      },
    );

    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('student_name', name);
    await prefs.setString('student_branch', branch);
    await prefs.setString('student_year', year);

    return response;
  }

  Future<bool> signInWithOAuth(OAuthProvider provider) async {
    return await client.auth.signInWithOAuth(
      provider,
      redirectTo: 'campusgrow://login-callback',
      authScreenLaunchMode: LaunchMode.externalApplication,
    );
  }

  Future<void> signOut() async {
    try {
      await client.auth.signOut();
    } catch (_) {}
    final prefs = await SharedPreferences.getInstance();
    await prefs.clear();
  }

  // ── Profile & Progress ──────────────────────────────────────────────────────

  Future<Map<String, dynamic>> fetchStudentProfile() async {
    final user = currentUser;
    final prefs = await SharedPreferences.getInstance();
    if (user == null) {
      return {
        'name': prefs.getString('student_name') ?? 'Engineering Student',
        'branch': prefs.getString('student_branch') ?? 'Computer Science',
        'year': prefs.getString('student_year') ?? '1st Year',
        'is_pro': false,
        'role': 'student',
      };
    }

    try {
      final data = await client
          .from('profiles')
          .select()
          .eq('id', user.id)
          .maybeSingle();

      if (data != null) {
        await prefs.setString('student_name', (data['name'] ?? 'Student').toString());
        await prefs.setString('student_branch', (data['branch'] ?? 'Computer Science').toString());
        await prefs.setString('student_year', (data['year'] ?? '1st Year').toString());
        await prefs.setBool('is_pro', data['is_pro'] == true);
        return data;
      }
    } catch (e) {
      debugPrint('[Supabase Profile Fetch]: $e');
    }

    return {
      'name': user.userMetadata?['name'] ?? prefs.getString('student_name') ?? 'Engineering Student',
      'branch': user.userMetadata?['branch'] ?? prefs.getString('student_branch') ?? 'Computer Science',
      'year': user.userMetadata?['year'] ?? prefs.getString('student_year') ?? '1st Year',
      'is_pro': prefs.getBool('is_pro') ?? false,
      'role': 'student',
    };
  }

  Future<bool> updateStudentProfile({
    required String name,
    required String branch,
    required String year,
    String? collegeName,
    String? linkedinUrl,
    String? githubUrl,
    String? bio,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('student_name', name);
    await prefs.setString('student_branch', branch);
    await prefs.setString('student_year', year);

    final user = currentUser;
    if (user == null) return false;

    try {
      final payload = <String, dynamic>{
        'name': name,
        'branch': branch,
        'year': year,
        'profile_completed': true,
        'updated_at': DateTime.now().toIso8601String(),
      };
      if (collegeName != null) payload['college_name'] = collegeName;
      if (linkedinUrl != null) payload['linkedin_url'] = linkedinUrl;
      if (githubUrl != null) payload['github_url'] = githubUrl;
      if (bio != null) payload['bio'] = bio;

      await client.from('profiles').update(payload).eq('id', user.id);
      await client.auth.updateUser(
        UserAttributes(data: {'name': name, 'branch': branch, 'year': year}),
      );
      return true;
    } catch (e) {
      debugPrint('[Profile Update Warning]: $e');
      return false;
    }
  }

  Future<List<String>> hydrateCompletedLessons() async {
    final prefs = await SharedPreferences.getInstance();
    final local = Set<String>.from(prefs.getStringList('completed_lessons') ?? []);
    final user = currentUser;
    if (user == null) return local.toList();

    try {
      final rows = await client
          .from('lesson_progress')
          .select('lesson_id')
          .eq('user_id', user.id)
          .eq('completed', true);

      for (final row in rows) {
        final id = row['lesson_id']?.toString();
        if (id != null && id.isNotEmpty) {
          local.add(id);
        }
      }
      final merged = local.toList();
      await prefs.setStringList('completed_lessons', merged);
      return merged;
    } catch (e) {
      debugPrint('[Progress Hydrate Warning]: $e');
      return local.toList();
    }
  }

  Future<void> recordLessonProgress({
    required String lessonSlug,
    required bool completed,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    final completedLessons = prefs.getStringList('completed_lessons') ?? [];
    if (completed && !completedLessons.contains(lessonSlug)) {
      completedLessons.add(lessonSlug);
      await prefs.setStringList('completed_lessons', completedLessons);
    }

    final user = currentUser;
    if (user != null) {
      try {
        final now = DateTime.now().toIso8601String();
        await client.from('lesson_progress').upsert(
          {
            'user_id': user.id,
            'lesson_id': lessonSlug,
            'completed': completed,
            'status': completed ? 'completed' : 'in_progress',
            'completed_at': completed ? now : null,
            'updated_at': now,
          },
          onConflict: 'user_id,lesson_id',
        );
      } catch (e) {
        debugPrint('[Progress Sync Warning]: $e');
      }
    }
  }
}
