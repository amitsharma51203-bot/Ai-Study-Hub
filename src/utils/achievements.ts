import { Subject, CalendarTask, StudyRecord, SolvedSession } from "../types";

export interface Achievement {
  id: string;
  title: string;
  description: string;
  category: "time" | "streak" | "duration" | "practice" | "syllabus" | "task";
  iconName: string;
  xp: number;
  badgeColor: {
    bgLight: string;
    bgDark: string;
    borderLight: string;
    borderDark: string;
    textLight: string;
    textDark: string;
    glow: string;
  };
  checkUnlock: (ctx: AchievementContext) => {
    unlocked: boolean;
    currentProgress: number;
    maxProgress: number;
    progressUnit: string;
  };
}

export interface AchievementContext {
  subjects: Subject[];
  tasks: CalendarTask[];
  studyRecords: StudyRecord[];
  solvedSessions: SolvedSession[];
  streak: number;
}

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: "early_bird",
    title: "Early Bird 🌅",
    description: "Completed or logged a morning study session before 8:00 AM.",
    category: "time",
    iconName: "Sun",
    xp: 150,
    badgeColor: {
      bgLight: "bg-amber-100/90",
      bgDark: "bg-amber-950/80",
      borderLight: "border-amber-400",
      borderDark: "border-amber-600",
      textLight: "text-amber-900",
      textDark: "text-amber-200",
      glow: "shadow-amber-500/30"
    },
    checkUnlock: ({ studyRecords, tasks }) => {
      const earlyRecord = studyRecords.some((r) => {
        if (!r.timestamp) return false;
        const [h] = r.timestamp.split(":").map(Number);
        return h < 8;
      });
      const earlyTask = tasks.some((t) => {
        if (!t.completed || !t.startTime) return false;
        const [h] = t.startTime.split(":").map(Number);
        return h < 8;
      });
      const unlocked = earlyRecord || earlyTask;
      return {
        unlocked,
        currentProgress: unlocked ? 1 : 0,
        maxProgress: 1,
        progressUnit: "session"
      };
    }
  },
  {
    id: "night_owl",
    title: "Night Owl 🌙",
    description: "Logged a late night study session after 10:00 PM (22:00).",
    category: "time",
    iconName: "Moon",
    xp: 150,
    badgeColor: {
      bgLight: "bg-indigo-100/90",
      bgDark: "bg-indigo-950/80",
      borderLight: "border-indigo-400",
      borderDark: "border-indigo-600",
      textLight: "text-indigo-900",
      textDark: "text-indigo-200",
      glow: "shadow-indigo-500/30"
    },
    checkUnlock: ({ studyRecords, tasks }) => {
      const nightRecord = studyRecords.some((r) => {
        if (!r.timestamp) return false;
        const [h] = r.timestamp.split(":").map(Number);
        return h >= 22;
      });
      const nightTask = tasks.some((t) => {
        if (!t.completed || !t.startTime) return false;
        const [h] = t.startTime.split(":").map(Number);
        return h >= 22;
      });
      const unlocked = nightRecord || nightTask;
      return {
        unlocked,
        currentProgress: unlocked ? 1 : 0,
        maxProgress: 1,
        progressUnit: "session"
      };
    }
  },
  {
    id: "spark_starter",
    title: "Spark Starter ⚡",
    description: "Maintained a 3-day consecutive study streak.",
    category: "streak",
    iconName: "Zap",
    xp: 200,
    badgeColor: {
      bgLight: "bg-amber-100/90",
      bgDark: "bg-amber-950/80",
      borderLight: "border-amber-400",
      borderDark: "border-amber-500",
      textLight: "text-amber-950",
      textDark: "text-amber-100",
      glow: "shadow-amber-500/30"
    },
    checkUnlock: ({ streak }) => {
      return {
        unlocked: streak >= 3,
        currentProgress: Math.min(streak, 3),
        maxProgress: 3,
        progressUnit: "days"
      };
    }
  },
  {
    id: "week_warrior",
    title: "Week Warrior 🔥",
    description: "Maintained a 7-day unbroken study streak.",
    category: "streak",
    iconName: "Flame",
    xp: 500,
    badgeColor: {
      bgLight: "bg-orange-100/90",
      bgDark: "bg-orange-950/80",
      borderLight: "border-orange-500",
      borderDark: "border-orange-600",
      textLight: "text-orange-950",
      textDark: "text-orange-100",
      glow: "shadow-orange-500/40"
    },
    checkUnlock: ({ streak }) => {
      return {
        unlocked: streak >= 7,
        currentProgress: Math.min(streak, 7),
        maxProgress: 7,
        progressUnit: "days"
      };
    }
  },
  {
    id: "deep_learner",
    title: "Deep Learner 🧠",
    description: "Completed a continuous study timer session of 60 minutes or longer.",
    category: "duration",
    iconName: "Brain",
    xp: 300,
    badgeColor: {
      bgLight: "bg-purple-100/90",
      bgDark: "bg-purple-950/80",
      borderLight: "border-purple-400",
      borderDark: "border-purple-600",
      textLight: "text-purple-950",
      textDark: "text-purple-100",
      glow: "shadow-purple-500/30"
    },
    checkUnlock: ({ studyRecords }) => {
      const maxSessionSec = studyRecords.reduce((max, r) => Math.max(max, r.durationSeconds || 0), 0);
      const unlocked = maxSessionSec >= 3600;
      const progressMins = Math.floor(maxSessionSec / 60);
      return {
        unlocked,
        currentProgress: Math.min(progressMins, 60),
        maxProgress: 60,
        progressUnit: "mins"
      };
    }
  },
  {
    id: "scholar_10h",
    title: "Focused Scholar ⏱️",
    description: "Logged at least 10 total hours of study time across all tools.",
    category: "duration",
    iconName: "Clock",
    xp: 250,
    badgeColor: {
      bgLight: "bg-sky-100/90",
      bgDark: "bg-sky-950/80",
      borderLight: "border-sky-400",
      borderDark: "border-sky-600",
      textLight: "text-sky-950",
      textDark: "text-sky-100",
      glow: "shadow-sky-500/30"
    },
    checkUnlock: ({ studyRecords }) => {
      const totalSec = studyRecords.reduce((acc, r) => acc + (r.durationSeconds || 0), 0);
      const totalHrs = Math.floor(totalSec / 3600);
      return {
        unlocked: totalHrs >= 10,
        currentProgress: Math.min(totalHrs, 10),
        maxProgress: 10,
        progressUnit: "hrs"
      };
    }
  },
  {
    id: "champion_50h",
    title: "50 Hour Champion 🛡️",
    description: "Accumulated 50 total hours of dedicated study time.",
    category: "duration",
    iconName: "ShieldCheck",
    xp: 600,
    badgeColor: {
      bgLight: "bg-blue-100/90",
      bgDark: "bg-blue-950/80",
      borderLight: "border-blue-400",
      borderDark: "border-blue-600",
      textLight: "text-blue-950",
      textDark: "text-blue-100",
      glow: "shadow-blue-500/40"
    },
    checkUnlock: ({ studyRecords }) => {
      const totalSec = studyRecords.reduce((acc, r) => acc + (r.durationSeconds || 0), 0);
      const totalHrs = Math.floor(totalSec / 3600);
      return {
        unlocked: totalHrs >= 50,
        currentProgress: Math.min(totalHrs, 50),
        maxProgress: 50,
        progressUnit: "hrs"
      };
    }
  },
  {
    id: "club_100h",
    title: "100 Hour Club 💯",
    description: "Reached the legendary milestone of 100 total study hours!",
    category: "duration",
    iconName: "Trophy",
    xp: 1000,
    badgeColor: {
      bgLight: "bg-yellow-100/90",
      bgDark: "bg-amber-950/90",
      borderLight: "border-amber-400",
      borderDark: "border-amber-500",
      textLight: "text-amber-950",
      textDark: "text-amber-100",
      glow: "shadow-amber-400/60"
    },
    checkUnlock: ({ studyRecords }) => {
      const totalSec = studyRecords.reduce((acc, r) => acc + (r.durationSeconds || 0), 0);
      const totalHrs = Math.floor(totalSec / 3600);
      return {
        unlocked: totalHrs >= 100,
        currentProgress: Math.min(totalHrs, 100),
        maxProgress: 100,
        progressUnit: "hrs"
      };
    }
  },
  {
    id: "quiz_master",
    title: "Quiz Master 🎴",
    description: "Completed 5+ quiz/flashcard practice sessions.",
    category: "practice",
    iconName: "Layers",
    xp: 300,
    badgeColor: {
      bgLight: "bg-teal-100/90",
      bgDark: "bg-teal-950/80",
      borderLight: "border-teal-400",
      borderDark: "border-teal-600",
      textLight: "text-teal-950",
      textDark: "text-teal-100",
      glow: "shadow-teal-500/30"
    },
    checkUnlock: ({ solvedSessions }) => {
      const count = solvedSessions.length;
      return {
        unlocked: count >= 5,
        currentProgress: Math.min(count, 5),
        maxProgress: 5,
        progressUnit: "sessions"
      };
    }
  },
  {
    id: "high_scorer",
    title: "High Scorer 🎯",
    description: "Achieved 100% accuracy in a quiz/flashcard session.",
    category: "practice",
    iconName: "Target",
    xp: 250,
    badgeColor: {
      bgLight: "bg-rose-100/90",
      bgDark: "bg-rose-950/80",
      borderLight: "border-rose-400",
      borderDark: "border-rose-600",
      textLight: "text-rose-950",
      textDark: "text-rose-100",
      glow: "shadow-rose-500/30"
    },
    checkUnlock: ({ solvedSessions }) => {
      const perfectSession = solvedSessions.some((s) => {
        if (!s.questions || s.questions.length === 0) return false;
        return s.questions.every((q) => q.userAnswerIndex === q.correctIndex);
      });
      return {
        unlocked: perfectSession,
        currentProgress: perfectSession ? 1 : 0,
        maxProgress: 1,
        progressUnit: "perfect quiz"
      };
    }
  },
  {
    id: "task_crusher",
    title: "Task Crusher 📋",
    description: "Completed 5+ scheduled study tasks in your calendar.",
    category: "task",
    iconName: "CheckCircle2",
    xp: 300,
    badgeColor: {
      bgLight: "bg-emerald-100/90",
      bgDark: "bg-emerald-950/80",
      borderLight: "border-emerald-400",
      borderDark: "border-emerald-600",
      textLight: "text-emerald-950",
      textDark: "text-emerald-100",
      glow: "shadow-emerald-500/30"
    },
    checkUnlock: ({ tasks }) => {
      const completedCount = tasks.filter((t) => t.completed).length;
      return {
        unlocked: completedCount >= 5,
        currentProgress: Math.min(completedCount, 5),
        maxProgress: 5,
        progressUnit: "tasks"
      };
    }
  },
  {
    id: "curriculum_explorer",
    title: "Syllabus Explorer 📚",
    description: "Completed 10+ syllabus topics in your subjects.",
    category: "syllabus",
    iconName: "BookOpenCheck",
    xp: 350,
    badgeColor: {
      bgLight: "bg-violet-100/90",
      bgDark: "bg-violet-950/80",
      borderLight: "border-violet-400",
      borderDark: "border-violet-600",
      textLight: "text-violet-950",
      textDark: "text-violet-100",
      glow: "shadow-violet-500/30"
    },
    checkUnlock: ({ subjects }) => {
      let completedTopics = 0;
      subjects.forEach((s) => {
        s.topics.forEach((t) => {
          if (t.completed) completedTopics++;
        });
      });
      return {
        unlocked: completedTopics >= 10,
        currentProgress: Math.min(completedTopics, 10),
        maxProgress: 10,
        progressUnit: "topics"
      };
    }
  },
  {
    id: "halfway_peak",
    title: "Halfway Peak 🏔️",
    description: "Completed at least 50% of your total syllabus topics.",
    category: "syllabus",
    iconName: "Flag",
    xp: 500,
    badgeColor: {
      bgLight: "bg-cyan-100/90",
      bgDark: "bg-cyan-950/80",
      borderLight: "border-cyan-400",
      borderDark: "border-cyan-600",
      textLight: "text-cyan-950",
      textDark: "text-cyan-100",
      glow: "shadow-cyan-500/30"
    },
    checkUnlock: ({ subjects }) => {
      let total = 0;
      let completed = 0;
      subjects.forEach((s) => {
        s.topics.forEach((t) => {
          total++;
          if (t.completed) completed++;
        });
      });
      const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
      return {
        unlocked: total > 0 && pct >= 50,
        currentProgress: Math.min(pct, 50),
        maxProgress: 50,
        progressUnit: "%"
      };
    }
  },
  {
    id: "subject_master",
    title: "Subject Master 🎓",
    description: "Achieved 100% topic completion in at least 1 subject!",
    category: "syllabus",
    iconName: "GraduationCap",
    xp: 750,
    badgeColor: {
      bgLight: "bg-fuchsia-100/90",
      bgDark: "bg-fuchsia-950/80",
      borderLight: "border-fuchsia-400",
      borderDark: "border-fuchsia-600",
      textLight: "text-fuchsia-950",
      textDark: "text-fuchsia-100",
      glow: "shadow-fuchsia-500/40"
    },
    checkUnlock: ({ subjects }) => {
      const masterSubject = subjects.some((s) => {
        if (!s.topics || s.topics.length === 0) return false;
        return s.topics.every((t) => t.completed);
      });
      return {
        unlocked: masterSubject,
        currentProgress: masterSubject ? 1 : 0,
        maxProgress: 1,
        progressUnit: "subject"
      };
    }
  },
  {
    id: "master_strategist",
    title: "Master Strategist 📅",
    description: "Scheduled at least 5 study tasks in your calendar planner.",
    category: "task",
    iconName: "CalendarCheck",
    xp: 200,
    badgeColor: {
      bgLight: "bg-emerald-100/90",
      bgDark: "bg-emerald-950/80",
      borderLight: "border-emerald-400",
      borderDark: "border-emerald-600",
      textLight: "text-emerald-950",
      textDark: "text-emerald-100",
      glow: "shadow-emerald-500/30"
    },
    checkUnlock: ({ tasks }) => {
      const count = tasks.length;
      return {
        unlocked: count >= 5,
        currentProgress: Math.min(count, 5),
        maxProgress: 5,
        progressUnit: "scheduled"
      };
    }
  },
  {
    id: "daily_target_achiever",
    title: "Daily Target Achiever 🎯",
    description: "Completed 3 or more syllabus topics to smash your daily study goal!",
    category: "syllabus",
    iconName: "Target",
    xp: 300,
    badgeColor: {
      bgLight: "bg-emerald-100/90",
      bgDark: "bg-emerald-950/80",
      borderLight: "border-emerald-400",
      borderDark: "border-emerald-600",
      textLight: "text-emerald-950",
      textDark: "text-emerald-100",
      glow: "shadow-emerald-500/30"
    },
    checkUnlock: ({ subjects }) => {
      let completedTopics = 0;
      subjects.forEach((s) => {
        s.topics.forEach((t) => {
          if (t.completed || (t.subtopics && t.subtopics.length > 0 && t.subtopics.every((st) => st.completed))) {
            completedTopics++;
          }
        });
      });
      return {
        unlocked: completedTopics >= 3,
        currentProgress: Math.min(completedTopics, 3),
        maxProgress: 3,
        progressUnit: "topics"
      };
    }
  },
  {
    id: "subtopic_ninja",
    title: "Subtopic Ninja 🥷",
    description: "Completed 10 or more detailed subtopics across your subjects.",
    category: "syllabus",
    iconName: "BookOpenCheck",
    xp: 250,
    badgeColor: {
      bgLight: "bg-indigo-100/90",
      bgDark: "bg-indigo-950/80",
      borderLight: "border-indigo-400",
      borderDark: "border-indigo-600",
      textLight: "text-indigo-950",
      textDark: "text-indigo-100",
      glow: "shadow-indigo-500/30"
    },
    checkUnlock: ({ subjects }) => {
      let completedSubtopics = 0;
      subjects.forEach((s) => {
        s.topics.forEach((t) => {
          if (t.subtopics) {
            t.subtopics.forEach((st) => {
              if (st.completed) completedSubtopics++;
            });
          }
        });
      });
      return {
        unlocked: completedSubtopics >= 10,
        currentProgress: Math.min(completedSubtopics, 10),
        maxProgress: 10,
        progressUnit: "subtopics"
      };
    }
  }
];

export interface UserLevelInfo {
  level: number;
  title: string;
  currentXp: number;
  nextLevelXp: number;
  totalUnlockedBadges: number;
  totalBadges: number;
}

export function calculateUserLevel(unlockedXp: number): UserLevelInfo {
  // Level curve: Level 1 = 0 XP, Level 2 = 300 XP, Level 3 = 700 XP, Level 4 = 1200 XP, Level 5 = 1800 XP, etc.
  const levels = [
    { level: 1, title: "Novice Scholar 📖", reqXp: 0 },
    { level: 2, title: "Apprentice Student ⚡", reqXp: 300 },
    { level: 3, title: "Dedicated Researcher 🧠", reqXp: 700 },
    { level: 4, title: "Curriculum Specialist 🏆", reqXp: 1200 },
    { level: 5, title: "Study Master 👑", reqXp: 1800 },
    { level: 6, title: "Grand Academician 🌟", reqXp: 2600 },
    { level: 7, title: "Legendary Scholar 💎", reqXp: 3500 },
    { level: 8, title: "Mythic Grandmaster 🌌", reqXp: 4600 },
    { level: 9, title: "Omniscient Genius 🔮", reqXp: 5900 },
    { level: 10, title: "Supreme Archmage ⚡", reqXp: 7500 },
  ];

  let currentLevel = levels[0];
  let nextLevel = levels[1];

  for (let i = levels.length - 1; i >= 0; i--) {
    if (unlockedXp >= levels[i].reqXp) {
      currentLevel = levels[i];
      nextLevel = levels[i + 1] || { level: levels[i].level + 1, title: "Infinity Grandmaster 🌠", reqXp: levels[i].reqXp + 1500 };
      break;
    }
  }

  return {
    level: currentLevel.level,
    title: currentLevel.title,
    currentXp: unlockedXp,
    nextLevelXp: nextLevel.reqXp,
    totalUnlockedBadges: 0, // updated dynamically
    totalBadges: ACHIEVEMENTS.length
  };
}

export const DEFAULT_CUSTOM_ACHIEVEMENT_TASKS = [
  {
    id: "task_init_1",
    title: "Complete Today's Study Schedule",
    description: "Mark off 3 scheduled tasks in your calendar planner.",
    category: "task" as const,
    iconName: "CheckCircle2",
    color: "#6366f1",
    currentProgress: 0,
    maxProgress: 3,
    progressUnit: "tasks",
    xp: 200,
    completed: false,
    claimed: false,
    createdAt: new Date().toISOString(),
    autoIncrementType: "calendar_task" as const
  },
  {
    id: "task_init_2",
    title: "Master 2 Syllabus Topics",
    description: "Mark 2 topics or subtopics completed in Syllabus Manager.",
    category: "syllabus" as const,
    iconName: "BookOpenCheck",
    color: "#10b981",
    currentProgress: 0,
    maxProgress: 2,
    progressUnit: "topics",
    xp: 250,
    completed: false,
    claimed: false,
    createdAt: new Date().toISOString(),
    autoIncrementType: "syllabus_topic" as const
  },
  {
    id: "task_init_3",
    title: "Solve 15 MCQs / Flashcards",
    description: "Practice and answer 15 questions in the Flashcards & Quiz Deck.",
    category: "practice" as const,
    iconName: "Layers",
    color: "#f59e0b",
    currentProgress: 0,
    maxProgress: 15,
    progressUnit: "questions",
    xp: 300,
    completed: false,
    claimed: false,
    createdAt: new Date().toISOString(),
    autoIncrementType: "quiz_session" as const
  },
  {
    id: "task_init_4",
    title: "Deep Focus 45-Min Timer",
    description: "Log at least 45 minutes of continuous study focus in Study Timer.",
    category: "duration" as const,
    iconName: "Clock",
    color: "#ec4899",
    currentProgress: 0,
    maxProgress: 45,
    progressUnit: "mins",
    xp: 350,
    completed: false,
    claimed: false,
    createdAt: new Date().toISOString(),
    autoIncrementType: "study_minutes" as const
  }
];

