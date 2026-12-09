import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../constants/app_colors.dart';
import '../../constants/app_strings.dart';
import '../../services/api_service.dart';
import '../../services/supabase_service.dart';
import '../auth/login_screen.dart';
import '../reminders/study_reminders_screen.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  Map<String, dynamic> _profile = {};
  Map<String, dynamic>? _wallet;
  bool _isLoading = true;
  bool _isUploadingAvatar = false;
  int _completedLessons = 0;
  int _quizAccuracy = 0;
  int _quizzesTaken = 0;
  int _avatarCacheKey = 0;

  @override
  void initState() {
    super.initState();
    _loadProfile();
  }

  Future<void> _loadProfile() async {
    final results = await Future.wait([
      SupabaseService.instance.fetchStudentProfile(),
      MobileApiService.fetchCreditsWallet(),
    ]);
    final profile = results[0] ?? <String, dynamic>{};
    final walletPayload = results[1];
    final prefs = await SharedPreferences.getInstance();
    final lessons = prefs.getStringList('completed_lessons') ?? [];
    final accuracy = prefs.getInt('last_quiz_accuracy') ?? 0;
    final quizzesTaken = prefs.getInt('quizzes_taken') ?? 0;

    if (mounted) {
      setState(() {
        _profile = profile;
        _wallet = walletPayload?['wallet'] as Map<String, dynamic>?;
        _completedLessons = lessons.length;
        _quizAccuracy = accuracy;
        _quizzesTaken = quizzesTaken;
        _isLoading = false;
      });
    }
  }

  Future<void> _pickAndUploadAvatar() async {
    final picker = ImagePicker();
    final picked = await picker.pickImage(
      source: ImageSource.gallery,
      maxWidth: 800,
      imageQuality: 85,
    );
    if (picked == null) return;

    setState(() => _isUploadingAvatar = true);
    final bytes = await picked.readAsBytes();
    final ok = await MobileApiService.uploadAvatarBytes(
      bytes: bytes,
      filename: picked.name,
    );
    if (mounted) {
      setState(() {
        _isUploadingAvatar = false;
        if (ok) _avatarCacheKey++;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            ok
                ? 'Profile picture updated.'
                : 'Sign in required or image exceeds 2MB limit.',
          ),
        ),
      );
      if (ok) _loadProfile();
    }
  }

  void _showEditProfileDialog() {
    final nameController =
        TextEditingController(text: _profile['name'] ?? 'Student');
    String selectedBranch = _profile['branch'] ?? 'Computer Science';
    String selectedYear = _profile['year'] ?? '1st Year';

    final branches = [
      'Computer Science',
      'CSE',
      'CAI',
      'AID',
      'CSM',
      'CSD',
      'CSC',
      'IT',
      'Information Technology',
      'AI & Data Science',
      'Electronics & Comm',
      'Mechanical Engineering',
      'Civil Engineering',
    ];
    if (!branches.contains(selectedBranch)) branches.add(selectedBranch);

    final years = [
      '1st Year',
      '2nd Year',
      '3rd Year',
      '4th Year',
      'Graduated / Other',
    ];
    if (!years.contains(selectedYear)) years.add(selectedYear);

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
          title: const Text('Edit Student Profile',
              style: TextStyle(fontWeight: FontWeight.w900, fontSize: 17)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: nameController,
                decoration: InputDecoration(
                  labelText: 'Full Name',
                  border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12)),
                ),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: selectedBranch,
                decoration: InputDecoration(
                  labelText: 'Branch',
                  border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12)),
                ),
                items: branches
                    .map((b) => DropdownMenuItem(
                        value: b,
                        child: Text(b, style: const TextStyle(fontSize: 13))))
                    .toList(),
                onChanged: (val) =>
                    setDialogState(() => selectedBranch = val!),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: selectedYear,
                decoration: InputDecoration(
                  labelText: 'Year',
                  border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12)),
                ),
                items: years
                    .map((y) => DropdownMenuItem(
                        value: y,
                        child: Text(y, style: const TextStyle(fontSize: 13))))
                    .toList(),
                onChanged: (val) => setDialogState(() => selectedYear = val!),
              ),
            ],
          ),
          actions: [
            TextButton(
                onPressed: () => Navigator.pop(ctx),
                child: const Text('Cancel')),
            ElevatedButton(
              onPressed: () async {
                final newName = nameController.text.trim().isEmpty
                    ? 'Student'
                    : nameController.text.trim();
                await SupabaseService.instance.updateStudentProfile(
                  name: newName,
                  branch: selectedBranch,
                  year: selectedYear,
                );

                if (ctx.mounted) Navigator.pop(ctx);
                _loadProfile();
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12)),
              ),
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );
  }

  void _signOut() async {
    await SupabaseService.instance.signOut();
    if (mounted) {
      Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute(builder: (_) => const LoginScreen()),
        (route) => false,
      );
    }
  }

  Future<void> _openSubscriptionPortal() async {
    final uri = Uri.parse('${AppStrings.webApiBaseUrl}/subscription');
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Scaffold(
        backgroundColor: AppColors.background,
        body: Center(
            child: CircularProgressIndicator(color: AppColors.primary)),
      );
    }

    final name = (_profile['name'] ?? 'Student').toString();
    final branch = (_profile['branch'] ?? 'Computer Science').toString();
    final year = (_profile['year'] ?? '1st Year').toString();
    final isPro = (_wallet?['plan'] == 'pro') || (_profile['is_pro'] == true);
    final cgBalance = _wallet?['balance'];
    final token = Supabase.instance.client.auth.currentSession?.accessToken;
    final hasCustomAvatar =
        _profile['avatar_type'] == 'uploaded' || _profile['avatar_url'] != null;

    final badges = <String>[
      if (_completedLessons >= 1) '⚡ First Sprint Completed',
      if (_completedLessons >= 3) '🧠 Systems Explorer',
      if (_quizAccuracy >= 80) '🎯 Quiz Ace (80%+)',
      '🔥 CampusGrow Pioneer',
    ];

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        title: const Text(
          'Student Profile',
          style: TextStyle(
              color: AppColors.textDark,
              fontWeight: FontWeight.bold,
              fontSize: 16),
        ),
        actions: [
          IconButton(
            onPressed: _showEditProfileDialog,
            icon: const Icon(Icons.edit_outlined, color: AppColors.primary),
            tooltip: 'Edit Profile',
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _loadProfile,
        color: AppColors.primary,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(20),
          child: Column(
            children: [
              // Avatar & Name Card
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: AppColors.border),
                ),
                child: Column(
                  children: [
                    GestureDetector(
                      onTap: _isUploadingAvatar ? null : _pickAndUploadAvatar,
                      child: Stack(
                        alignment: Alignment.bottomRight,
                        children: [
                          CircleAvatar(
                            radius: 38,
                            backgroundColor: AppColors.primaryMint,
                            backgroundImage: (hasCustomAvatar && token != null)
                                ? NetworkImage(
                                    '${AppStrings.webApiBaseUrl}/api/profile/avatar?v=$_avatarCacheKey',
                                    headers: {'Authorization': 'Bearer $token'},
                                  )
                                : null,
                            child: (!hasCustomAvatar || token == null)
                                ? Text(
                                    name.isNotEmpty
                                        ? name[0].toUpperCase()
                                        : 'S',
                                    style: const TextStyle(
                                        fontSize: 28,
                                        fontWeight: FontWeight.bold,
                                        color: AppColors.primary),
                                  )
                                : null,
                          ),
                          Container(
                            padding: const EdgeInsets.all(5),
                            decoration: const BoxDecoration(
                              color: AppColors.primary,
                              shape: BoxShape.circle,
                            ),
                            child: _isUploadingAvatar
                                ? const SizedBox(
                                    width: 12,
                                    height: 12,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      color: Colors.white,
                                    ),
                                  )
                                : const Icon(Icons.camera_alt,
                                    size: 12, color: Colors.white),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      name,
                      style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w900,
                          color: AppColors.textDark),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '$branch • $year',
                      style: const TextStyle(
                          fontSize: 12,
                          color: AppColors.textSecondary,
                          fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      alignment: WrapAlignment.center,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 12, vertical: 4),
                          decoration: BoxDecoration(
                            color: isPro
                                ? AppColors.primaryMint
                                : AppColors.background,
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(
                              color: isPro
                                  ? AppColors.primaryLight
                                  : AppColors.border,
                            ),
                          ),
                          child: Text(
                            isPro ? '⭐ CampusGrow Pro' : 'Free Plan',
                            style: TextStyle(
                              color: isPro
                                  ? AppColors.primaryDark
                                  : AppColors.textSecondary,
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                        if (cgBalance != null)
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 12, vertical: 4),
                            decoration: BoxDecoration(
                              color: const Color(0xFFECFDF5),
                              borderRadius: BorderRadius.circular(20),
                              border: Border.all(color: AppColors.primaryLight),
                            ),
                            child: Text(
                              '◆ $cgBalance CG Points',
                              style: const TextStyle(
                                color: AppColors.primaryDark,
                                fontSize: 11,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 16),

              // CG Points & Reminders Shortcuts
              Container(
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: AppColors.border),
                ),
                child: Column(
                  children: [
                    ListTile(
                      leading: const Icon(Icons.alarm_rounded,
                          color: AppColors.primary),
                      title: const Text('Study Reminders',
                          style: TextStyle(
                              fontWeight: FontWeight.w700, fontSize: 14)),
                      subtitle: const Text(
                          'Schedule daily or weekday study notifications',
                          style: TextStyle(fontSize: 11)),
                      trailing: const Icon(Icons.chevron_right),
                      onTap: () => Navigator.push(
                        context,
                        MaterialPageRoute(
                            builder: (_) => const StudyRemindersScreen()),
                      ),
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.workspace_premium_outlined,
                          color: AppColors.primary),
                      title: const Text('Manage CG Points & Plan',
                          style: TextStyle(
                              fontWeight: FontWeight.w700, fontSize: 14)),
                      subtitle: Text(
                          cgBalance != null
                              ? '$cgBalance CG Points available'
                              : 'View usage & subscription options',
                          style: const TextStyle(fontSize: 11)),
                      trailing: const Icon(Icons.open_in_new, size: 18),
                      onTap: _openSubscriptionPortal,
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 16),

              // Statistics Row
              Row(
                children: [
                  Expanded(
                    child: _buildStatTile('$_completedLessons', 'Lessons Done',
                        Icons.check_circle_outline_rounded),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _buildStatTile(
                        _quizzesTaken > 0 ? '$_quizAccuracy%' : '--',
                        'Quiz Score',
                        Icons.stars_rounded),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _buildStatTile('${badges.length}', 'Badges Earned',
                        Icons.military_tech_outlined),
                  ),
                ],
              ),

              const SizedBox(height: 20),

              // Badges Section
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: AppColors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Unlocked Badges',
                      style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.bold,
                          color: AppColors.textDark),
                    ),
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: badges.map(_buildBadgeChip).toList(),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 24),

              // Sign out button
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: _signOut,
                  style: OutlinedButton.styleFrom(
                    foregroundColor: Colors.red,
                    side: BorderSide(color: Colors.red.shade200),
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16)),
                  ),
                  child: const Text('Sign Out of CampusGrow',
                      style: TextStyle(fontWeight: FontWeight.bold)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildStatTile(String value, String label, IconData icon) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 10),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        children: [
          Icon(icon, color: AppColors.primary, size: 22),
          const SizedBox(height: 6),
          Text(
            value,
            style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w900,
                color: AppColors.textDark),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            style: const TextStyle(
                fontSize: 10,
                color: AppColors.textSecondary,
                fontWeight: FontWeight.w600),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }

  Widget _buildBadgeChip(String label) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: AppColors.background,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      child: Text(
        label,
        style: const TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.bold,
            color: AppColors.textDark),
      ),
    );
  }
}
