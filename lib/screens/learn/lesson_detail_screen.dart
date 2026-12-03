import 'package:flutter/material.dart';
import 'package:flutter_markdown/flutter_markdown.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../constants/app_colors.dart';
import '../../data/curriculum_data.dart';
import '../../services/supabase_service.dart';
import '../compiler/code_runner_screen.dart';

class LessonDetailScreen extends StatefulWidget {
  final String slug;
  final String title;
  final String domain;

  const LessonDetailScreen({
    super.key,
    required this.slug,
    required this.title,
    required this.domain,
  });

  @override
  State<LessonDetailScreen> createState() => _LessonDetailScreenState();
}

class _LessonDetailScreenState extends State<LessonDetailScreen> {
  bool _isCompleted = false;
  late final CurriculumModule? _module;

  @override
  void initState() {
    super.initState();
    _module = CurriculumData.bySlug(widget.slug);
    _loadCompletionStatus();
  }

  Future<void> _loadCompletionStatus() async {
    final prefs = await SharedPreferences.getInstance();
    final completed = prefs.getStringList('completed_lessons') ?? [];
    if (mounted && completed.contains(widget.slug)) {
      setState(() => _isCompleted = true);
    }
  }

  void _markAsDone() async {
    setState(() => _isCompleted = true);
    await SupabaseService.instance.recordLessonProgress(
      lessonSlug: widget.slug,
      completed: true,
    );

    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('🎉 Lesson completed and saved to your profile!'),
          backgroundColor: AppColors.primary,
        ),
      );
    }
  }

  void _openInCloudIde() {
    final code = _module?.codeSnippet ?? '';
    final lang = _module?.language ?? 'c';
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => CodeRunnerScreen(
          initialLanguage: lang,
          initialCode: code.isEmpty ? null : code,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final markdown = _module != null
        ? '${_module!.markdownContent}\n\n### Interactive Code Lab\n\n```${_module!.language}\n${_module!.codeSnippet}\n```'
        : '''
# ${widget.title}

Dive deep into core engineering concepts, architectural trade-offs, and hands-on coding exercises for **${widget.domain}**.

```c
#include <stdio.h>

int main() {
    printf("CampusGrow Engineering Lab Ready!\\n");
    return 0;
}
```
''';

    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded, color: AppColors.textDark, size: 20),
          onPressed: () => Navigator.pop(context, _isCompleted),
        ),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              (_module?.trackTitle ?? widget.domain).toUpperCase(),
              style: const TextStyle(fontSize: 10, color: AppColors.textSecondary, fontWeight: FontWeight.bold),
            ),
            Text(
              _module?.title ?? widget.title,
              style: const TextStyle(fontSize: 14, color: AppColors.textDark, fontWeight: FontWeight.bold),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
      ),
      body: Column(
        children: [
          Expanded(
            child: Markdown(
              data: markdown,
              selectable: true,
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
              styleSheet: MarkdownStyleSheet(
                h1: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: AppColors.textDark, height: 1.4),
                h2: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: AppColors.textDark, height: 1.4),
                h3: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold, color: AppColors.textDark, height: 1.4),
                p: const TextStyle(fontSize: 14, color: AppColors.textDark, height: 1.6),
                code: TextStyle(
                  backgroundColor: AppColors.background,
                  fontFamily: 'monospace',
                  fontSize: 12,
                  color: Colors.purple.shade900,
                ),
                codeblockDecoration: BoxDecoration(
                  color: const Color(0xFF0F172A),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AppColors.border),
                ),
                codeblockPadding: const EdgeInsets.all(16),
              ),
            ),
          ),

          // Bottom Action Bar
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.white,
              border: const Border(top: BorderSide(color: AppColors.border)),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.04),
                  blurRadius: 10,
                  offset: const Offset(0, -4),
                ),
              ],
            ),
            child: Row(
              children: [
                OutlinedButton.icon(
                  onPressed: _openInCloudIde,
                  icon: const Icon(Icons.play_arrow_rounded, size: 18),
                  label: const Text('Run Code', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12)),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.primary,
                    side: const BorderSide(color: AppColors.primary),
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: ElevatedButton(
                    onPressed: _isCompleted ? null : _markAsDone,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: _isCompleted ? AppColors.success : AppColors.primary,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      elevation: 0,
                    ),
                    child: Text(
                      _isCompleted ? '✓ Completed' : 'Mark as Complete →',
                      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
