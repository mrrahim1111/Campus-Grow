import 'package:flutter/material.dart';
import '../../constants/app_colors.dart';
import '../../services/api_service.dart';

class StudyRemindersScreen extends StatefulWidget {
  const StudyRemindersScreen({super.key});

  @override
  State<StudyRemindersScreen> createState() => _StudyRemindersScreenState();
}

class _StudyRemindersScreenState extends State<StudyRemindersScreen> {
  bool _isLoading = true;
  List<dynamic> _reminders = [];

  @override
  void initState() {
    super.initState();
    _loadReminders();
  }

  Future<void> _loadReminders() async {
    setState(() => _isLoading = true);
    final data = await MobileApiService.fetchReminders();
    if (mounted) {
      setState(() {
        _reminders = (data?['reminders'] as List<dynamic>?) ?? [];
        _isLoading = false;
      });
    }
  }

  void _showCreateDialog() {
    final titleCtrl = TextEditingController();
    final subjectCtrl = TextEditingController(text: 'Data Structures & Algorithms');
    String timeValue = '19:00';
    String repeatType = 'daily';

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          title: const Text(
            'New Study Reminder',
            style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16),
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: titleCtrl,
                  decoration: InputDecoration(
                    labelText: 'Reminder Title',
                    hintText: 'e.g. Revise Pointers & Memory',
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: subjectCtrl,
                  decoration: InputDecoration(
                    labelText: 'Subject / Goal',
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: timeValue,
                  decoration: InputDecoration(
                    labelText: 'Reminder Time',
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  items: const [
                    DropdownMenuItem(value: '07:00', child: Text('7:00 AM')),
                    DropdownMenuItem(value: '09:00', child: Text('9:00 AM')),
                    DropdownMenuItem(value: '17:00', child: Text('5:00 PM')),
                    DropdownMenuItem(value: '19:00', child: Text('7:00 PM')),
                    DropdownMenuItem(value: '20:30', child: Text('8:30 PM')),
                    DropdownMenuItem(value: '21:30', child: Text('9:30 PM')),
                  ],
                  onChanged: (v) => setDialogState(() => timeValue = v ?? '19:00'),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: repeatType,
                  decoration: InputDecoration(
                    labelText: 'Repeat',
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  items: const [
                    DropdownMenuItem(value: 'daily', child: Text('Daily')),
                    DropdownMenuItem(value: 'weekdays', child: Text('Weekdays')),
                    DropdownMenuItem(value: 'weekends', child: Text('Weekends')),
                    DropdownMenuItem(value: 'once', child: Text('Does not repeat')),
                  ],
                  onChanged: (v) => setDialogState(() => repeatType = v ?? 'daily'),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            ElevatedButton(
              onPressed: () async {
                final title = titleCtrl.text.trim();
                if (title.isEmpty) return;
                await MobileApiService.createReminder(
                  title: title,
                  subject: subjectCtrl.text.trim().isEmpty
                      ? 'Engineering Study'
                      : subjectCtrl.text.trim(),
                  reminderTime: timeValue,
                  repeatType: repeatType,
                );
                if (ctx.mounted) Navigator.pop(ctx);
                _loadReminders();
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              ),
              child: const Text('Save Reminder'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        title: const Text(
          'Study Reminders',
          style: TextStyle(color: AppColors.textDark, fontWeight: FontWeight.w800, fontSize: 17),
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _showCreateDialog,
        backgroundColor: AppColors.primary,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.add_alarm),
        label: const Text('Add Reminder', style: TextStyle(fontWeight: FontWeight.bold)),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: AppColors.primary))
          : RefreshIndicator(
              onRefresh: _loadReminders,
              color: AppColors.primary,
              child: _reminders.isEmpty
                  ? ListView(
                      padding: const EdgeInsets.all(24),
                      children: [
                        Container(
                          padding: const EdgeInsets.all(24),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(color: AppColors.border),
                          ),
                          child: const Column(
                            children: [
                              Icon(Icons.notifications_active_outlined, size: 42, color: AppColors.primary),
                              SizedBox(height: 12),
                              Text(
                                'No study reminders yet',
                                style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16, color: AppColors.textDark),
                              ),
                              SizedBox(height: 6),
                              Text(
                                'Create a daily or weekday study reminder to build a consistent engineering learning routine.',
                                textAlign: TextAlign.center,
                                style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
                              ),
                            ],
                          ),
                        ),
                      ],
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.fromLTRB(16, 16, 16, 90),
                      itemCount: _reminders.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 12),
                      itemBuilder: (context, index) {
                        final item = _reminders[index] as Map<String, dynamic>;
                        final id = item['id']?.toString() ?? '';
                        final enabled = item['enabled'] == true;
                        final title = item['title']?.toString() ?? 'Study Session';
                        final subject = item['subject']?.toString() ?? '';
                        final time = item['reminder_time']?.toString() ?? '';
                        final repeat = item['repeat_type']?.toString() ?? 'daily';

                        return Container(
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(color: enabled ? AppColors.primaryLight : AppColors.border),
                          ),
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      title,
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w800,
                                        fontSize: 14,
                                        color: AppColors.textDark,
                                      ),
                                    ),
                                    if (subject.isNotEmpty) ...[
                                      const SizedBox(height: 3),
                                      Text(
                                        subject,
                                        style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                                      ),
                                    ],
                                    const SizedBox(height: 6),
                                    Text(
                                      '$time • ${repeat.toUpperCase()}',
                                      style: const TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.bold,
                                        color: AppColors.primaryDark,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              Switch(
                                value: enabled,
                                activeThumbColor: AppColors.primary,
                                onChanged: (val) async {
                                  await MobileApiService.toggleReminder(id, val);
                                  _loadReminders();
                                },
                              ),
                              IconButton(
                                icon: const Icon(Icons.delete_outline, color: AppColors.error, size: 20),
                                onPressed: () async {
                                  await MobileApiService.deleteReminder(id);
                                  _loadReminders();
                                },
                              ),
                            ],
                          ),
                        );
                      },
                    ),
            ),
    );
  }
}
