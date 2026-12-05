import { ALL_CURRICULUM_TRACKS, type CurriculumTrack } from "./courseCurriculum";
import { ENGINEERING_DOMAINS, type HubDomain } from "./engineeringHub";

export type CourseStatus = "published" | "coming_soon";

export interface StageLessonRef {
  id: string;
  title: string;
  route: string;
  duration: string;
  description: string;
}

export interface StageCourse {
  id: string;
  title: string;
  description: string;
  prerequisites: string[];
  status: CourseStatus;
  version: string;
  lastReviewed: string;
  sourceLabel: string;
  primaryRoute: string;
  lessons: StageLessonRef[];
}

export interface LearningStage {
  id: string;
  stageNumber: number;
  title: string;
  shortTitle: string;
  description: string;
  icon: string;
  recommendedYears: string[];
  courses: StageCourse[];
}

const TRACK_MAP = new Map<string, CurriculumTrack>(
  ALL_CURRICULUM_TRACKS.map((t) => [t.id, t])
);

const DOMAIN_MAP = new Map<string, HubDomain>(
  ENGINEERING_DOMAINS.map((d) => [d.id, d])
);

function courseFromTrack(
  trackId: string,
  overrides: {
    id?: string;
    title?: string;
    description?: string;
    prerequisites?: string[];
  } = {}
): StageCourse {
  const track = TRACK_MAP.get(trackId);
  if (!track) {
    return {
      id: overrides.id || trackId,
      title: overrides.title || trackId,
      description: overrides.description || "Curriculum track in preparation.",
      prerequisites: overrides.prerequisites || [],
      status: "coming_soon",
      version: "1.0.0",
      lastReviewed: "2026-12-05",
      sourceLabel: "Curriculum Roadmap",
      primaryRoute: "/learning-hub",
      lessons: [],
    };
  }

  return {
    id: overrides.id || track.id,
    title: overrides.title || track.title,
    description: overrides.description || track.subtitle,
    prerequisites: overrides.prerequisites || [],
    status: track.lessons.length > 0 ? "published" : "coming_soon",
    version: "2.0.0",
    lastReviewed: "2026-12-05",
    sourceLabel: `Year ${track.year} • ${track.category}`,
    primaryRoute: track.lessons[0]?.route || "/learning-hub",
    lessons: track.lessons.map((l) => ({
      id: l.id,
      title: l.title,
      route: l.route,
      duration: l.duration,
      description: l.description,
    })),
  };
}

function coursesFromDomain(
  domainId: string,
  prerequisites: string[] = []
): StageCourse[] {
  const domain = DOMAIN_MAP.get(domainId);
  if (!domain) return [];

  return domain.courses.map((course) => {
    const lessons: StageLessonRef[] = course.modules.flatMap((mod) =>
      mod.lessons.map((l) => ({
        id: l.id,
        title: l.title,
        route: `/lessons/${l.id}`,
        duration: l.duration || "35 min",
        description: l.overview,
      }))
    );

    return {
      id: course.id,
      title: course.title,
      description: course.subtitle,
      prerequisites,
      status: lessons.length > 0 ? "published" : "coming_soon",
      version: "1.5.0",
      lastReviewed: "2026-12-05",
      sourceLabel: domain.title,
      primaryRoute: lessons[0]?.route || `/explore?domain=${domain.id}`,
      lessons,
    };
  });
}

function comingSoonCourse(
  id: string,
  title: string,
  description: string,
  prerequisites: string[]
): StageCourse {
  return {
    id,
    title,
    description,
    prerequisites,
    status: "coming_soon",
    version: "0.1.0",
    lastReviewed: "2026-12-05",
    sourceLabel: "Planned Expansion",
    primaryRoute: "/learning-hub",
    lessons: [],
  };
}

export const LEARNING_STAGES: LearningStage[] = [
  {
    id: "stage-1-foundations",
    stageNumber: 1,
    title: "Stage 1 — Computing & Engineering Foundations",
    shortTitle: "Computing Foundations",
    description:
      "Start from zero: how computers execute code, command-line mastery, Git & GitHub, debugging, and developer workflows.",
    icon: "🧭",
    recommendedYears: ["1st Year", "All Years"],
    courses: [
      courseFromTrack("engineering-essentials", {
        title: "Developer Tools, CLI, Git & Debugging",
        description:
          "Terminal navigation, Git version control, VS Code workflows, systematic debugging, and package managers.",
      }),
      courseFromTrack("computing-architecture-binary", {
        title: "How Computers Work: Binary, Logic Gates & Internet",
        description:
          "Number systems, binary arithmetic, Boolean logic, CPU execution cycle, DNS, HTTPS, and how web apps work.",
      }),
    ],
  },
  {
    id: "stage-2-languages",
    stageNumber: 2,
    title: "Stage 2 — Programming Languages",
    shortTitle: "Programming Languages",
    description:
      "Master systems programming in C, Python problem-solving, and explore specialized languages as your projects demand.",
    icon: "💻",
    recommendedYears: ["1st Year", "2nd Year"],
    courses: [
      courseFromTrack("c-foundation", {
        title: "C Programming & Memory Foundations",
        description:
          "Syntax, variables, operators, control flow, functions, arrays, strings, and pointers from first principles.",
        prerequisites: ["Developer Tools, CLI, Git & Debugging"],
      }),
      courseFromTrack("python-foundations", {
        title: "Python & Computational Thinking",
        description:
          "Clean Python syntax, collections, functions, and rapid problem-solving for automation and AI.",
        prerequisites: ["C Programming & Memory Foundations"],
      }),
      ...coursesFromDomain("programming-languages", [
        "C Programming & Memory Foundations",
      ]),
    ],
  },
  {
    id: "stage-3-core-cs",
    stageNumber: 3,
    title: "Stage 3 — Core Computer Science",
    shortTitle: "Core CS",
    description:
      "Essential engineering theory: Data Structures, Algorithms, OOP, DBMS, Operating Systems, Networks, and Computer Architecture.",
    icon: "🏛️",
    recommendedYears: ["2nd Year", "3rd Year"],
    courses: [
      courseFromTrack("dsa-mastery", {
        prerequisites: ["C Programming & Memory Foundations"],
      }),
      courseFromTrack("oop-mastery", {
        prerequisites: ["C Programming & Memory Foundations"],
      }),
      courseFromTrack("dbms-foundations", {
        prerequisites: ["DSA Mastery"],
      }),
      courseFromTrack("os-networks", {
        prerequisites: ["C Programming & Memory Foundations"],
      }),
      courseFromTrack("advanced-algorithms-theory", {
        prerequisites: ["Data Structures & Algorithms"],
      }),
      courseFromTrack("kernel-systems-internals", {
        prerequisites: ["Operating Systems & Computer Networks"],
      }),
    ],
  },
  {
    id: "stage-4-software-dev",
    stageNumber: 4,
    title: "Stage 4 — Software & Application Development",
    shortTitle: "Software & App Dev",
    description:
      "Build full-stack web apps, REST APIs, databases, and mobile applications with production architecture.",
    icon: "🧩",
    recommendedYears: ["2nd Year", "3rd Year"],
    courses: [
      courseFromTrack("webdev-fullstack", {
        prerequisites: ["Object-Oriented Programming (OOP)", "Database Management Systems & SQL"],
      }),
      ...coursesFromDomain("fullstack-web", ["Developer Tools, CLI, Git & Debugging"]),
      ...coursesFromDomain("mobile-engineering", ["Object-Oriented Programming (OOP)"]),
      courseFromTrack("dbms-engine-internals", {
        prerequisites: ["Database Management Systems & SQL"],
      }),
    ],
  },
  {
    id: "stage-5-ai-ml",
    stageNumber: 5,
    title: "Stage 5 — Artificial Intelligence, ML & AI Agents",
    shortTitle: "AI, ML & Agents",
    description:
      "Progress from Python/NumPy data foundations to neural networks, Transformers, RAG pipelines, and autonomous AI Agents.",
    icon: "🧠",
    recommendedYears: ["3rd Year", "4th Year"],
    courses: [
      courseFromTrack("aiml-specialization", {
        prerequisites: ["Python & Computational Thinking", "Data Structures & Algorithms"],
      }),
      ...coursesFromDomain("ai-ml-systems", ["Python & Computational Thinking"]),
      ...coursesFromDomain("generative-ai-agents", ["AI & Machine Learning Specialization"]),
    ],
  },
  {
    id: "stage-6-ai-tools",
    stageNumber: 6,
    title: "Stage 6 — AI Tools & Developer Productivity",
    shortTitle: "AI Tools",
    description:
      "Practical engineering workflows with modern AI coding assistants, model tooling, prompt debugging, and responsible AI practices.",
    icon: "⚡",
    recommendedYears: ["All Years"],
    courses: [
      ...coursesFromDomain("ai-developer-tools", ["Developer Tools, CLI, Git & Debugging"]),
    ],
  },
  {
    id: "stage-7-cloud-devops",
    stageNumber: 7,
    title: "Stage 7 — Cloud, DevOps & Deployment",
    shortTitle: "Cloud & DevOps",
    description:
      "Containers, Docker, Kubernetes, CI/CD pipelines, Infrastructure as Code, and reliable cloud deployments.",
    icon: "☁️",
    recommendedYears: ["3rd Year", "4th Year"],
    courses: [
      courseFromTrack("cloud-devops", {
        prerequisites: ["Operating Systems & Computer Networks", "Full-Stack Web Engineering"],
      }),
      ...coursesFromDomain("cloud-devops", ["Operating Systems & Computer Networks"]),
    ],
  },
  {
    id: "stage-8-cybersecurity",
    stageNumber: 8,
    title: "Stage 8 — Cybersecurity",
    shortTitle: "Cybersecurity",
    description:
      "Application security, memory safety, cryptography, threat modeling, and defensive engineering.",
    icon: "🛡️",
    recommendedYears: ["3rd Year", "4th Year"],
    courses: [
      courseFromTrack("cryptography-systems-security", {
        prerequisites: ["Operating Systems & Computer Networks", "C Programming & Memory Foundations"],
      }),
      ...coursesFromDomain("cybersecurity", ["Operating Systems & Computer Networks"]),
    ],
  },
  {
    id: "stage-9-data-engineering",
    stageNumber: 9,
    title: "Stage 9 — Data Engineering & Analytics",
    shortTitle: "Data Engineering",
    description:
      "Data pipelines, ETL/ELT, streaming with Kafka, Apache Spark, data warehousing, and analytics engineering.",
    icon: "📊",
    recommendedYears: ["3rd Year", "4th Year"],
    courses: [
      ...coursesFromDomain("data-engineering", ["Database Management Systems & SQL", "Python & Computational Thinking"]),
    ],
  },
  {
    id: "stage-10-advanced",
    stageNumber: 10,
    title: "Stage 10 — Advanced Engineering",
    shortTitle: "Advanced Systems",
    description:
      "Distributed consensus, fault tolerance, high-scale system design, blockchain, IoT, and edge systems.",
    icon: "⚙️",
    recommendedYears: ["3rd Year", "4th Year"],
    courses: [
      courseFromTrack("system-design", {
        prerequisites: ["Operating Systems & Computer Networks", "Database Management Systems & SQL"],
      }),
      courseFromTrack("distributed-systems-consensus", {
        prerequisites: ["High-Level System Design & Architecture"],
      }),
      ...coursesFromDomain("blockchain-web3", ["Data Structures & Algorithms"]),
      ...coursesFromDomain("iot-embedded", ["C Programming & Memory Foundations"]),
      ...coursesFromDomain("game-spatial", ["Object-Oriented Programming (OOP)"]),
    ],
  },
  {
    id: "stage-11-career",
    stageNumber: 11,
    title: "Stage 11 — Industry & Career Readiness",
    shortTitle: "Career Readiness",
    description:
      "Clean code, testing, DSA & system design interview prep, production capstones, and portfolio readiness.",
    icon: "🚀",
    recommendedYears: ["3rd Year", "4th Year", "Graduated / Other"],
    courses: [
      courseFromTrack("placement-sprint", {
        prerequisites: ["Data Structures & Algorithms", "High-Level System Design & Architecture"],
      }),
      courseFromTrack("internship-sprint", {
        prerequisites: ["Full-Stack Web Engineering"],
      }),
      ...coursesFromDomain("engineering-career-prep", ["Data Structures & Algorithms"]),
    ],
  },
];

export interface RecommendedLessonResult {
  stageTitle: string;
  courseTitle: string;
  lesson: StageLessonRef;
  reason: string;
  completedCount: number;
  totalPublishedLessons: number;
}

export function getRecommendedNextLesson(params: {
  completedSlugs: Set<string>;
  year?: string | null;
  branch?: string | null;
  goal?: string | null;
}): RecommendedLessonResult | null {
  const { completedSlugs, year, branch } = params;

  const allPublished: Array<{
    stage: LearningStage;
    course: StageCourse;
    lesson: StageLessonRef;
  }> = [];

  for (const stage of LEARNING_STAGES) {
    for (const course of stage.courses) {
      if (course.status !== "published") continue;
      for (const lesson of course.lessons) {
        allPublished.push({ stage, course, lesson });
      }
    }
  }

  if (allPublished.length === 0) return null;

  const completedCount = allPublished.filter(
    ({ lesson }) =>
      completedSlugs.has(lesson.id) ||
      completedSlugs.has(lesson.route.replace("/lessons/", ""))
  ).length;

  // Prefer branch-relevant stage if student already finished foundations
  const lowerBranch = (branch || "").toLowerCase();
  const isAiBranch =
    lowerBranch.includes("ai") ||
    lowerBranch.includes("csm") ||
    lowerBranch.includes("cai") ||
    lowerBranch.includes("aid");
  const isDataBranch = lowerBranch.includes("csd");
  const isSecBranch = lowerBranch.includes("csc");

  const nextPending = allPublished.find(
    ({ lesson }) =>
      !completedSlugs.has(lesson.id) &&
      !completedSlugs.has(lesson.route.replace("/lessons/", ""))
  );

  const chosen = nextPending || allPublished[0];

  let reason = `Next step in ${chosen.stage.shortTitle}`;
  if (completedCount === 0) {
    reason = `Recommended starting point for ${year || "engineering students"} to build core fundamentals first.`;
  } else if (isAiBranch && chosen.stage.stageNumber >= 5) {
    reason = `Aligned with your ${branch} specialization after completing earlier foundations.`;
  } else if (isDataBranch && chosen.stage.stageNumber === 9) {
    reason = `Matches your ${branch} data engineering focus.`;
  } else if (isSecBranch && chosen.stage.stageNumber === 8) {
    reason = `Matches your ${branch} cybersecurity focus.`;
  } else {
    reason = `Builds directly on your ${completedCount} completed lesson${completedCount === 1 ? "" : "s"} in ${chosen.course.title}.`;
  }

  return {
    stageTitle: chosen.stage.title,
    courseTitle: chosen.course.title,
    lesson: chosen.lesson,
    reason,
    completedCount,
    totalPublishedLessons: allPublished.length,
  };
}
