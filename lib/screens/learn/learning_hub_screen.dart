import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../constants/app_colors.dart';
import '../../data/curriculum_data.dart';
import 'lesson_detail_screen.dart';

class LearningHubScreen extends StatefulWidget {
  final int initialYear;

  const LearningHubScreen({super.key, this.initialYear = 1});

  @override
  State<LearningHubScreen> createState() => _LearningHubScreenState();
}

class _LearningHubScreenState extends State<LearningHubScreen> {
  late int _selectedYearIndex;
  String _searchQuery = '';
  Set<String> _completedSlugs = {};

  final List<String> _years = ['Year 1', 'Year 2', 'Year 3', 'Year 4'];
  final List<String> _yearSubtitles = [
    'Foundations & C Programming',
    'DSA, OOP & Core Systems',
    'Databases, Web & Cloud',
    'Architecture, AI & Placement',
  ];

  @override
  void initState() {
    super.initState();
    _selectedYearIndex = (widget.initialYear - 1).clamp(0, 3);
    _loadCompleted();
  }

  Future<void> _loadCompleted() async {
    final prefs = await SharedPreferences.getInstance();
    final list = prefs.getStringList('completed_lessons') ?? [];
    if (mounted) {
      setState(() => _completedSlugs = list.toSet());
    }
  }

  Future<void> _openModule(CurriculumModule module) async {
    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => LessonDetailScreen(
          slug: module.slug,
          title: module.title,
          domain: _years[_selectedYearIndex],
        ),
      ),
    );
    _loadCompleted();
  }

  @override
  Widget build(BuildContext context) {
    final allYearModules = CurriculumData.byYear(_selectedYearIndex + 1);
    final yearCompletedCount =
        allYearModules.where((m) => _completedSlugs.contains(m.slug)).length;
    final yearProgress = allYearModules.isEmpty
        ? 0.0
        : yearCompletedCount / allYearModules.length;

    // Pick the first incomplete module in the selected year as "Up Next"
    CurriculumModule? nextModule;
    int nextModuleStep = 1;
    for (var i = 0; i < allYearModules.length; i++) {
      if (!_completedSlugs.contains(allYearModules[i].slug)) {
        nextModule = allYearModules[i];
        nextModuleStep = i + 1;
        break;
      }
    }

    final filteredModules = allYearModules.where((m) {
      if (_searchQuery.isEmpty) return true;
      final q = _searchQuery.toLowerCase();
      return m.title.toLowerCase().contains(q) ||
          m.trackTitle.toLowerCase().contains(q) ||
          m.desc.toLowerCase().contains(q);
    }).toList();

    // Group filtered modules by trackTitle while preserving order
    final Map<String, List<CurriculumModule>> groupedTracks = {};
    for (final m in filteredModules) {
      groupedTracks.putIfAbsent(m.trackTitle, () => []).add(m);
    }
    final trackEntries = groupedTracks.entries.toList();

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        title: const Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Learning Hub',
              style: TextStyle(
                color: AppColors.textDark,
                fontWeight: FontWeight.w900,
                fontSize: 18,
              ),
            ),
            Text(
              'Follow your step-by-step engineering path',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontWeight: FontWeight.w500,
                fontSize: 11,
              ),
            ),
          ],
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 16),
            child: Center(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: AppColors.primaryMint,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Text(
                  '${_completedSlugs.length}/${CurriculumData.allModules.length} Done',
                  style: const TextStyle(
                    color: AppColors.primaryDark,
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
      body: Column(
        children: [
          // Year Selector + Progress + Search
          Container(
            color: Colors.white,
            padding: const EdgeInsets.fromLTRB(16, 6, 16, 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: List.generate(_years.length, (index) {
                    final isSelected = _selectedYearIndex == index;
                    return Expanded(
                      child: GestureDetector(
                        onTap: () => setState(() => _selectedYearIndex = index),
                        child: Container(
                          margin: const EdgeInsets.symmetric(horizontal: 4),
                          padding: const EdgeInsets.symmetric(vertical: 10),
                          decoration: BoxDecoration(
                            color: isSelected
                                ? AppColors.primary
                                : AppColors.background,
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: Text(
                            _years[index],
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              color: isSelected
                                  ? Colors.white
                                  : AppColors.textSecondary,
                              fontWeight: FontWeight.bold,
                              fontSize: 12,
                            ),
                          ),
                        ),
                      ),
                    );
                  }),
                ),
                const SizedBox(height: 10),
                // Year Progress Summary
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        '${_years[_selectedYearIndex]}: ${_yearSubtitles[_selectedYearIndex]}',
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: AppColors.textDark,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    Text(
                      '$yearCompletedCount / ${allYearModules.length} completed',
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: AppColors.primaryDark,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                ClipRRect(
                  borderRadius: BorderRadius.circular(8),
                  child: LinearProgressIndicator(
                    value: yearProgress,
                    minHeight: 6,
                    backgroundColor: AppColors.background,
                    valueColor: const AlwaysStoppedAnimation<Color>(
                      AppColors.primary,
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  onChanged: (val) => setState(() => _searchQuery = val),
                  decoration: InputDecoration(
                    hintText: 'Search topics in ${_years[_selectedYearIndex]}...',
                    hintStyle: const TextStyle(
                      fontSize: 12,
                      color: AppColors.textMuted,
                    ),
                    prefixIcon: const Icon(
                      Icons.search,
                      size: 18,
                      color: AppColors.textMuted,
                    ),
                    contentPadding: const EdgeInsets.symmetric(vertical: 10),
                    filled: true,
                    fillColor: AppColors.background,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: BorderSide.none,
                    ),
                  ),
                ),
              ],
            ),
          ),

          // Scrollable Path: Continue Card + Track-Grouped Modules
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
              children: [
                if (_searchQuery.isEmpty) ...[
                  _buildContinueCard(
                    nextModule: nextModule,
                    nextStep: nextModuleStep,
                    totalInYear: allYearModules.length,
                    yearCompletedCount: yearCompletedCount,
                  ),
                  const SizedBox(height: 20),
                ],
                if (filteredModules.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 48),
                    child: Center(
                      child: Text(
                        'No matching modules found.',
                        style: TextStyle(
                          color: AppColors.textSecondary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  )
                else
                  ...trackEntries.map((entry) {
                    final trackTitle = entry.key;
                    final modules = entry.value;
                    final doneInTrack = modules
                        .where((m) => _completedSlugs.contains(m.slug))
                        .length;
                    return _buildTrackSection(
                      trackTitle: trackTitle,
                      modules: modules,
                      doneInTrack: doneInTrack,
                      nextSlug: nextModule?.slug,
                    );
                  }),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildContinueCard({
    required CurriculumModule? nextModule,
    required int nextStep,
    required int totalInYear,
    required int yearCompletedCount,
  }) {
    if (nextModule == null) {
      return Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            colors: [Color(0xFF0F3D2E), Color(0xFF16865A)],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
          borderRadius: BorderRadius.circular(22),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              '✓ YEAR COMPLETE',
              style: TextStyle(
                color: Color(0xFFA7F3D0),
                fontSize: 11,
                fontWeight: FontWeight.w800,
                letterSpacing: 1.0,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              'You finished all $totalInYear modules in ${_years[_selectedYearIndex]}!',
              style: const TextStyle(
                color: Colors.white,
                fontSize: 17,
                fontWeight: FontWeight.w800,
              ),
            ),
            const SizedBox(height: 12),
            if (_selectedYearIndex < _years.length - 1)
              ElevatedButton(
                onPressed: () =>
                    setState(() => _selectedYearIndex = _selectedYearIndex + 1),
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.white,
                  foregroundColor: AppColors.primaryDark,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                child: Text(
                  'Move to ${_years[_selectedYearIndex + 1]} →',
                  style: const TextStyle(fontWeight: FontWeight.w800),
                ),
              ),
          ],
        ),
      );
    }

    final isFirst = yearCompletedCount == 0;
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFF0B2533), Color(0xFF16865A)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(22),
        boxShadow: [
          BoxShadow(
            color: AppColors.primary.withValues(alpha: 0.22),
            blurRadius: 16,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  isFirst
                      ? 'START HERE • STEP 1 OF $totalInYear'
                      : 'CONTINUE NEXT • STEP $nextStep OF $totalInYear',
                  style: const TextStyle(
                    color: Color(0xFFA7F3D0),
                    fontSize: 10,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.7,
                  ),
                ),
              ),
              Text(
                nextModule.duration,
                style: const TextStyle(
                  color: Colors.white70,
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            nextModule.trackTitle,
            style: const TextStyle(
              color: Color(0xFFD1FAE5),
              fontSize: 11,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            nextModule.title,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 17,
              fontWeight: FontWeight.w800,
              height: 1.25,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            nextModule.desc,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: Colors.white70,
              fontSize: 12,
              height: 1.35,
            ),
          ),
          const SizedBox(height: 14),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: () => _openModule(nextModule),
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.white,
                foregroundColor: const Color(0xFF0B2533),
                padding: const EdgeInsets.symmetric(vertical: 12),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
              child: Text(
                isFirst ? 'Start First Lesson →' : 'Continue Learning →',
                style: const TextStyle(
                  fontWeight: FontWeight.w900,
                  fontSize: 13,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTrackSection({
    required String trackTitle,
    required List<CurriculumModule> modules,
    required int doneInTrack,
    required String? nextSlug,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.only(bottom: 10, left: 2, right: 2),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text(
                    trackTitle,
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w900,
                      color: AppColors.textDark,
                    ),
                  ),
                ),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: doneInTrack == modules.length
                        ? Colors.green.shade50
                        : Colors.white,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: AppColors.border),
                  ),
                  child: Text(
                    '$doneInTrack/${modules.length} done',
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w800,
                      color: doneInTrack == modules.length
                          ? Colors.green.shade800
                          : AppColors.textSecondary,
                    ),
                  ),
                ),
              ],
            ),
          ),
          ...List.generate(modules.length, (idx) {
            final module = modules[idx];
            final isDone = _completedSlugs.contains(module.slug);
            final isUpNext = module.slug == nextSlug;

            return Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: GestureDetector(
                onTap: () => _openModule(module),
                child: Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(
                      color: isDone
                          ? AppColors.success
                          : isUpNext
                              ? AppColors.primary
                              : AppColors.border,
                      width: (isDone || isUpNext) ? 1.5 : 1,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.02),
                        blurRadius: 8,
                        offset: const Offset(0, 3),
                      ),
                    ],
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 30,
                        height: 30,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: isDone
                              ? Colors.green.shade50
                              : isUpNext
                                  ? AppColors.primaryMint
                                  : AppColors.background,
                          shape: BoxShape.circle,
                        ),
                        child: isDone
                            ? Icon(
                                Icons.check,
                                size: 16,
                                color: Colors.green.shade700,
                              )
                            : Text(
                                '${idx + 1}',
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w900,
                                  color: isUpNext
                                      ? AppColors.primaryDark
                                      : AppColors.textSecondary,
                                ),
                              ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    module.title,
                                    style: const TextStyle(
                                      fontSize: 14,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.textDark,
                                    ),
                                  ),
                                ),
                                if (isUpNext)
                                  Container(
                                    margin: const EdgeInsets.only(left: 6),
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 7,
                                      vertical: 2,
                                    ),
                                    decoration: BoxDecoration(
                                      color: AppColors.primaryMint,
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                    child: const Text(
                                      'UP NEXT',
                                      style: TextStyle(
                                        fontSize: 9,
                                        fontWeight: FontWeight.w900,
                                        color: AppColors.primaryDark,
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text(
                              module.desc,
                              style: const TextStyle(
                                fontSize: 12,
                                color: AppColors.textSecondary,
                                height: 1.3,
                              ),
                            ),
                            const SizedBox(height: 8),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  '${module.lessonsCount} lessons · ${module.duration}',
                                  style: const TextStyle(
                                    fontSize: 11,
                                    color: AppColors.textMuted,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                Text(
                                  isDone ? 'Review →' : 'Open →',
                                  style: const TextStyle(
                                    color: AppColors.primary,
                                    fontSize: 12,
                                    fontWeight: FontWeight.w900,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            );
          }),
        ],
      ),
    );
  }
}
