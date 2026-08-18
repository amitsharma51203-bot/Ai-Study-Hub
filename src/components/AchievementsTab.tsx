import React, { useState, useEffect } from "react";
import { Subject, CalendarTask, StudyRecord, SolvedSession, AppConfig, CustomAchievementTask } from "../types";
import { ACHIEVEMENTS, Achievement, AchievementContext, calculateUserLevel, DEFAULT_CUSTOM_ACHIEVEMENT_TASKS } from "../utils/achievements";
import {
  Trophy,
  Award,
  Zap,
  Flame,
  Clock,
  Brain,
  ShieldCheck,
  Target,
  Layers,
  CheckCircle2,
  BookOpenCheck,
  Flag,
  GraduationCap,
  CalendarCheck,
  Sun,
  Moon,
  Sparkles,
  Lock,
  Check,
  Share2,
  X,
  ChevronRight,
  Medal,
  Star,
  Info,
  Gift,
  RefreshCw,
  Plus,
  Trash2,
  Edit3,
  CheckSquare,
  ArrowUpRight,
  ListTodo,
  TrendingUp,
  Compass,
  SmilePlus,
  Bot,
  Wand2
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface AchievementsTabProps {
  subjects: Subject[];
  tasks: CalendarTask[];
  studyRecords: StudyRecord[];
  solvedSessions: SolvedSession[];
  streak: number;
  config: AppConfig;
  targetExamDate?: string;
  targetExamTime?: string;
}

export const AchievementsTab: React.FC<AchievementsTabProps> = ({
  subjects,
  tasks,
  studyRecords,
  solvedSessions,
  streak,
  config,
  targetExamDate,
  targetExamTime
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedBadge, setSelectedBadge] = useState<Achievement | null>(null);
  const [copiedNotification, setCopiedNotification] = useState<boolean>(false);
  const [activeSubTab, setActiveSubTab] = useState<"all" | "tasks" | "badges">("all");

  // Custom User Achievement Tasks State (persisted in localStorage)
  const [customTasks, setCustomTasks] = useState<CustomAchievementTask[]>(() => {
    const saved = localStorage.getItem("ai_study_custom_achievement_tasks");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {
        // Fallback to default
      }
    }
    return DEFAULT_CUSTOM_ACHIEVEMENT_TASKS;
  });

  // Save custom tasks on change
  useEffect(() => {
    localStorage.setItem("ai_study_custom_achievement_tasks", JSON.stringify(customTasks));
  }, [customTasks]);

  // Manually Claimed System Badge IDs state
  const [claimedIds, setClaimedIds] = useState<string[]>(() => {
    const saved = localStorage.getItem("ai_study_claimed_achievement_ids");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [];
  });

  // Modal State for Creating / Editing Task
  const [isTaskModalOpen, setIsTaskModalOpen] = useState<boolean>(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);

  // Form State
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formCategory, setFormCategory] = useState<"custom" | "task" | "syllabus" | "practice" | "duration" | "streak">("task");
  const [formIcon, setFormIcon] = useState("Target");
  const [formColor, setFormColor] = useState("#6366f1");
  const [formMaxProgress, setFormMaxProgress] = useState(5);
  const [formProgressUnit, setFormProgressUnit] = useState("tasks");
  const [formXp, setFormXp] = useState(200);
  const [formAutoIncrement, setFormAutoIncrement] = useState<"none" | "calendar_task" | "syllabus_topic" | "quiz_session" | "study_minutes">("calendar_task");

  // Celebration Toast
  const [celebrationMessage, setCelebrationMessage] = useState<string | null>(null);

  const showCelebration = (msg: string) => {
    setCelebrationMessage(msg);
    setTimeout(() => {
      setCelebrationMessage(null);
    }, 3500);
  };

  // Syllabus completion & XP calculations
  let totalTopics = 0;
  let completedTopics = 0;
  let totalSubtopics = 0;
  let completedSubtopics = 0;

  subjects.forEach((sub) => {
    sub.topics.forEach((top) => {
      totalTopics++;
      if (top.completed || (top.subtopics && top.subtopics.length > 0 && top.subtopics.every((st) => st.completed))) {
        completedTopics++;
      }
      if (top.subtopics) {
        top.subtopics.forEach((st) => {
          totalSubtopics++;
          if (st.completed) completedSubtopics++;
        });
      }
    });
  });

  // Calculate remaining days for target pace
  const getRemainingDays = () => {
    if (!targetExamDate) return 30;
    const today = new Date();
    const target = new Date(`${targetExamDate}T${targetExamTime || "00:00"}`);
    const diffTime = target.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 1;
  };

  const remainingDays = getRemainingDays();
  const pendingTopics = Math.max(0, totalTopics - completedTopics);
  const calculatedPace = remainingDays > 0 ? Math.ceil(pendingTopics / remainingDays) : 1;

  // Custom or calculated Daily Target Goal (topics / day)
  const [dailyTargetGoal, setDailyTargetGoal] = useState<number>(() => {
    const saved = localStorage.getItem("ai_study_daily_target_topics");
    return saved ? parseInt(saved, 10) : Math.max(2, calculatedPace);
  });

  const updateDailyTarget = (val: number) => {
    const newVal = Math.max(1, val);
    setDailyTargetGoal(newVal);
    localStorage.setItem("ai_study_daily_target_topics", String(newVal));
  };

  const isDailyTargetMet = completedTopics >= dailyTargetGoal && dailyTargetGoal > 0;

  // Manual Daily Bonus Claim
  const todayKey = new Date().toISOString().slice(0, 10);
  const [claimedBonusDates, setClaimedBonusDates] = useState<string[]>(() => {
    const saved = localStorage.getItem("ai_study_claimed_bonus_dates");
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { return []; }
    }
    return [];
  });

  const isDailyBonusClaimed = claimedBonusDates.includes(todayKey);

  const claimDailyBonus = () => {
    if (!isDailyBonusClaimed) {
      const updated = [...claimedBonusDates, todayKey];
      setClaimedBonusDates(updated);
      localStorage.setItem("ai_study_claimed_bonus_dates", JSON.stringify(updated));
      showCelebration("🎉 Daily Goal Bonus Claimed! +150 XP Added!");
    }
  };

  const dailyBonusXp = isDailyBonusClaimed ? 150 : 0;

  // Smart AI Goal / Task Generator based on subjects, streak, and unlocked badges
  const generateSmartAITask = (options?: {
    category?: "custom" | "task" | "syllabus" | "practice" | "duration" | "streak" | "time";
    sourceBadge?: Achievement;
    subjectName?: string;
  }): CustomAchievementTask => {
    const subjectList = subjects.map(s => s.name).filter(Boolean);
    const chosenSubject = options?.subjectName || (subjectList.length > 0 ? subjectList[Math.floor(Math.random() * subjectList.length)] : "Core Study");
    
    // Choose category and map "time" to "duration"
    const rawCat = options?.category || options?.sourceBadge?.category;
    const cat: "custom" | "task" | "syllabus" | "practice" | "duration" | "streak" = 
      rawCat === "time" ? "duration" : rawCat || (["syllabus", "practice", "duration", "task", "streak"][Math.floor(Math.random() * 5)] as any);

    let title = "";
    let description = "";
    let maxProgress = 5;
    let progressUnit = "tasks";
    let xp = 250;
    let iconName = "Target";
    let color = "#6366f1";
    let autoIncrementType: "none" | "calendar_task" | "syllabus_topic" | "quiz_session" | "study_minutes" = "calendar_task";

    if (cat === "streak") {
      const targetStreak = Math.max(3, streak + Math.floor(Math.random() * 3) + 2);
      const streakTemplates = [
        {
          t: `🤖 AI Consistency Streak: Reach ${targetStreak} Days`,
          d: `Keep your study rhythm alive! Log in and study for ${targetStreak} consecutive days without breaking streak.`
        },
        {
          t: `⚡ AI Momentum: ${targetStreak}-Day Unbroken Streak`,
          d: `Build deep study discipline by maintaining an active study session for ${targetStreak} days straight.`
        }
      ];
      const pick = streakTemplates[Math.floor(Math.random() * streakTemplates.length)];
      title = pick.t;
      description = pick.d;
      maxProgress = targetStreak;
      progressUnit = "days";
      xp = targetStreak * 50;
      iconName = "Flame";
      color = "#f97316";
      autoIncrementType = "none";
    } else if (cat === "duration") {
      const minutesList = [45, 60, 90, 120, 150];
      const targetMins = minutesList[Math.floor(Math.random() * minutesList.length)];
      title = `🤖 AI Deep Focus: ${targetMins} Study Minutes in ${chosenSubject}`;
      description = `Use the Focus Timer to log ${targetMins} minutes of concentrated, uninterrupted study on ${chosenSubject}.`;
      maxProgress = targetMins;
      progressUnit = "mins";
      xp = Math.round(targetMins * 3.5);
      iconName = "Clock";
      color = "#3b82f6";
      autoIncrementType = "study_minutes";
    } else if (cat === "practice") {
      const count = Math.floor(Math.random() * 3) + 3; // 3 to 5
      title = `🤖 AI Active Recall: ${count} Quizzes in ${chosenSubject}`;
      description = `Test your retention by completing ${count} AI flashcard practice quiz rounds for ${chosenSubject}.`;
      maxProgress = count;
      progressUnit = "quizzes";
      xp = count * 70;
      iconName = "Layers";
      color = "#ec4899";
      autoIncrementType = "quiz_session";
    } else if (cat === "syllabus") {
      const count = Math.floor(Math.random() * 3) + 2; // 2 to 4
      title = `🤖 AI Syllabus Target: Conquer ${count} Topics in ${chosenSubject}`;
      description = `Cover and mark complete ${count} syllabus topics and subtopics for ${chosenSubject}.`;
      maxProgress = count;
      progressUnit = "topics";
      xp = count * 90;
      iconName = "BookOpenCheck";
      color = "#10b981";
      autoIncrementType = "syllabus_topic";
    } else {
      const count = Math.floor(Math.random() * 4) + 4; // 4 to 7
      title = `🤖 AI Productivity Sprint: Complete ${count} Planner Tasks`;
      description = `Organize and check off ${count} scheduled study tasks in your Study Tasks Roadmap.`;
      maxProgress = count;
      progressUnit = "tasks";
      xp = count * 50;
      iconName = "CheckCircle2";
      color = "#8b5cf6";
      autoIncrementType = "calendar_task";
    }

    return {
      id: `custom_task_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title,
      description,
      category: cat,
      iconName,
      color,
      currentProgress: 0,
      maxProgress,
      progressUnit,
      xp,
      completed: false,
      claimed: false,
      createdAt: new Date().toISOString(),
      autoIncrementType
    };
  };

  // Manual Trigger for AI Smart Task
  const handleGenerateAITask = () => {
    const newAiTask = generateSmartAITask();
    setCustomTasks(prev => [newAiTask, ...prev]);
    showCelebration(`🤖 AI created new study goal: "${newAiTask.title}" (+${newAiTask.xp} XP)!`);
  };

  // System Badges Claims with Automatic AI New Task Generation
  const claimAchievement = (id: string) => {
    if (!claimedIds.includes(id)) {
      const updated = [...claimedIds, id];
      setClaimedIds(updated);
      localStorage.setItem("ai_study_claimed_achievement_ids", JSON.stringify(updated));
      const foundBadge = ACHIEVEMENTS.find(a => a.id === id);

      // Automatically generate and add a new AI Task / Goal based on this badge
      const newAiTask = generateSmartAITask({ category: foundBadge?.category, sourceBadge: foundBadge });
      setCustomTasks(prev => [newAiTask, ...prev]);

      showCelebration(`🏆 Unlocked ${foundBadge?.title || "Badge"} (+${foundBadge?.xp || 100} XP)! 🤖 AI generated new goal: "${newAiTask.title}"!`);
    }
  };

  const unclaimAchievement = (id: string) => {
    const updated = claimedIds.filter((i) => i !== id);
    setClaimedIds(updated);
    localStorage.setItem("ai_study_claimed_achievement_ids", JSON.stringify(updated));
  };

  // Sync / Auto-Increment custom tasks with live state if enabled
  const completedCalendarTasksCount = tasks.filter(t => t.completed).length;
  const totalStudySeconds = studyRecords.reduce((acc, r) => acc + (r.durationSeconds || 0), 0);
  const totalStudyMins = Math.floor(totalStudySeconds / 60);
  const totalSolvedSessions = solvedSessions.length;

  // Custom Tasks Handlers
  const handleOpenCreateModal = () => {
    setEditingTaskId(null);
    setFormTitle("");
    setFormDescription("");
    setFormCategory("task");
    setFormIcon("Target");
    setFormColor("#6366f1");
    setFormMaxProgress(5);
    setFormProgressUnit("tasks");
    setFormXp(200);
    setFormAutoIncrement("calendar_task");
    setIsTaskModalOpen(true);
  };

  const handleOpenEditModal = (task: CustomAchievementTask) => {
    setEditingTaskId(task.id);
    setFormTitle(task.title);
    setFormDescription(task.description);
    setFormCategory(task.category);
    setFormIcon(task.iconName);
    setFormColor(task.color);
    setFormMaxProgress(task.maxProgress);
    setFormProgressUnit(task.progressUnit);
    setFormXp(task.xp);
    setFormAutoIncrement(task.autoIncrementType || "none");
    setIsTaskModalOpen(true);
  };

  const handleSaveCustomTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    if (editingTaskId) {
      // Update existing
      setCustomTasks(prev =>
        prev.map(t => {
          if (t.id === editingTaskId) {
            const isNowCompleted = t.currentProgress >= formMaxProgress;
            return {
              ...t,
              title: formTitle.trim(),
              description: formDescription.trim(),
              category: formCategory,
              iconName: formIcon,
              color: formColor,
              maxProgress: Math.max(1, formMaxProgress),
              progressUnit: formProgressUnit.trim() || "steps",
              xp: Math.max(20, formXp),
              autoIncrementType: formAutoIncrement,
              completed: isNowCompleted
            };
          }
          return t;
        })
      );
      showCelebration("✅ Achievement Task Updated!");
    } else {
      // Create New
      const newTask: CustomAchievementTask = {
        id: `custom_task_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        title: formTitle.trim(),
        description: formDescription.trim(),
        category: formCategory,
        iconName: formIcon,
        color: formColor,
        currentProgress: 0,
        maxProgress: Math.max(1, formMaxProgress),
        progressUnit: formProgressUnit.trim() || "tasks",
        xp: Math.max(20, formXp),
        completed: false,
        claimed: false,
        createdAt: new Date().toISOString(),
        autoIncrementType: formAutoIncrement
      };
      setCustomTasks(prev => [newTask, ...prev]);
      showCelebration("🎯 New Achievement Task Created! Complete it to earn XP!");
    }
    setIsTaskModalOpen(false);
  };

  // Step Progress Increment / Decrement
  const handleUpdateTaskProgress = (taskId: string, delta: number) => {
    setCustomTasks(prev =>
      prev.map(t => {
        if (t.id === taskId) {
          const next = Math.max(0, Math.min(t.maxProgress, t.currentProgress + delta));
          const isDone = next >= t.maxProgress;
          return {
            ...t,
            currentProgress: next,
            completed: isDone,
            completedAt: isDone ? (t.completedAt || new Date().toISOString()) : undefined
          };
        }
        return t;
      })
    );
  };

  // Mark Task Complete Instantly
  const handleMarkTaskComplete = (taskId: string) => {
    setCustomTasks(prev =>
      prev.map(t => {
        if (t.id === taskId) {
          return {
            ...t,
            currentProgress: t.maxProgress,
            completed: true,
            completedAt: new Date().toISOString()
          };
        }
        return t;
      })
    );
  };

  // Claim Custom Task XP and automatically create upgraded next-tier AI task
  const handleClaimTaskXp = (taskId: string) => {
    const task = customTasks.find(t => t.id === taskId);
    if (!task) return;

    // Automatically Level Up the task by creating the next tier AI task
    const nextMax = Math.round(task.maxProgress * 1.5) || (task.maxProgress + 5);
    const nextXp = Math.round(task.xp * 1.4);
    const nextLevelTask: CustomAchievementTask = {
      id: `custom_task_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: `${task.title.replace(/\s*\(Tier Level Up.*?\)/g, "").replace(/\s*\(Level Tier\)/g, "")} (Tier Level Up 🚀)`,
      description: `Upgraded milestone: complete ${nextMax} ${task.progressUnit} to earn bonus +${nextXp} XP!`,
      category: task.category,
      iconName: task.iconName,
      color: task.color,
      currentProgress: 0,
      maxProgress: nextMax,
      progressUnit: task.progressUnit,
      xp: nextXp,
      completed: false,
      claimed: false,
      createdAt: new Date().toISOString(),
      autoIncrementType: task.autoIncrementType
    };

    setCustomTasks(prev => [
      nextLevelTask,
      ...prev.map(t => (t.id === taskId ? { ...t, claimed: true } : t))
    ]);

    showCelebration(`🎉 Claimed +${task.xp} XP for "${task.title}"! 🚀 AI auto-added next goal: "${nextLevelTask.title}" (+${nextXp} XP)!`);
  };

  // Repeat Goal or Level Up Task (Continuous Task Creation Cycle)
  const handleLevelUpOrRepeatTask = (task: CustomAchievementTask, mode: "repeat" | "levelup") => {
    if (mode === "repeat") {
      // Reset current task to 0 for a fresh run
      setCustomTasks(prev =>
        prev.map(t => {
          if (t.id === task.id) {
            return {
              ...t,
              currentProgress: 0,
              completed: false,
              claimed: false,
              completedAt: undefined
            };
          }
          return t;
        })
      );
      showCelebration(`🔄 Goal "${task.title}" reset for a new cycle!`);
    } else {
      // Create Next Tier Level Up Task
      const nextMax = Math.round(task.maxProgress * 1.5) || (task.maxProgress + 5);
      const nextXp = Math.round(task.xp * 1.4);
      const nextLevelTask: CustomAchievementTask = {
        id: `custom_task_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        title: `${task.title} (Level Tier)`,
        description: `Upgraded milestone: complete ${nextMax} ${task.progressUnit} to earn bonus XP!`,
        category: task.category,
        iconName: task.iconName,
        color: task.color,
        currentProgress: 0,
        maxProgress: nextMax,
        progressUnit: task.progressUnit,
        xp: nextXp,
        completed: false,
        claimed: false,
        createdAt: new Date().toISOString(),
        autoIncrementType: task.autoIncrementType
      };
      setCustomTasks(prev => [nextLevelTask, ...prev]);
      showCelebration(`🚀 Created Higher Tier Goal: "${nextLevelTask.title}" (+${nextXp} XP)!`);
    }
  };

  // Delete Custom Task
  const handleDeleteCustomTask = (taskId: string) => {
    setCustomTasks(prev => prev.filter(t => t.id !== taskId));
  };

  // Preset Template Quick Fill
  const handleApplyPreset = (preset: {
    title: string;
    description: string;
    category: "custom" | "task" | "syllabus" | "practice" | "duration" | "streak";
    maxProgress: number;
    progressUnit: string;
    xp: number;
    icon: string;
    color: string;
    autoIncrement: "none" | "calendar_task" | "syllabus_topic" | "quiz_session" | "study_minutes";
  }) => {
    setFormTitle(preset.title);
    setFormDescription(preset.description);
    setFormCategory(preset.category);
    setFormMaxProgress(preset.maxProgress);
    setFormProgressUnit(preset.progressUnit);
    setFormXp(preset.xp);
    setFormIcon(preset.icon);
    setFormColor(preset.color);
    setFormAutoIncrement(preset.autoIncrement);
  };

  // Quick 1-Click Create Preset directly
  const handleQuickCreatePreset = (preset: {
    title: string;
    description: string;
    category: "custom" | "task" | "syllabus" | "practice" | "duration" | "streak";
    maxProgress: number;
    progressUnit: string;
    xp: number;
    icon: string;
    color: string;
    autoIncrement: "none" | "calendar_task" | "syllabus_topic" | "quiz_session" | "study_minutes";
  }) => {
    const newTask: CustomAchievementTask = {
      id: `custom_task_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: preset.title,
      description: preset.description,
      category: preset.category,
      iconName: preset.icon,
      color: preset.color,
      currentProgress: 0,
      maxProgress: preset.maxProgress,
      progressUnit: preset.progressUnit,
      xp: preset.xp,
      completed: false,
      claimed: false,
      createdAt: new Date().toISOString(),
      autoIncrementType: preset.autoIncrement
    };
    setCustomTasks(prev => [newTask, ...prev]);
    showCelebration(`✨ Added "${preset.title}" (+${preset.xp} XP) to your Achievement Goals!`);
  };

  const context: AchievementContext = {
    subjects,
    tasks,
    studyRecords,
    solvedSessions,
    streak
  };

  // Icon mapping helper
  const renderBadgeIcon = (iconName: string, className: string) => {
    switch (iconName) {
      case "Sun":
        return <Sun className={className} />;
      case "Moon":
        return <Moon className={className} />;
      case "Zap":
        return <Zap className={className} />;
      case "Flame":
        return <Flame className={className} />;
      case "Brain":
        return <Brain className={className} />;
      case "Clock":
        return <Clock className={className} />;
      case "ShieldCheck":
        return <ShieldCheck className={className} />;
      case "Trophy":
        return <Trophy className={className} />;
      case "Layers":
        return <Layers className={className} />;
      case "Target":
        return <Target className={className} />;
      case "CheckCircle2":
        return <CheckCircle2 className={className} />;
      case "BookOpenCheck":
        return <BookOpenCheck className={className} />;
      case "Flag":
        return <Flag className={className} />;
      case "GraduationCap":
        return <GraduationCap className={className} />;
      case "CalendarCheck":
        return <CalendarCheck className={className} />;
      case "Star":
        return <Star className={className} />;
      case "Sparkles":
        return <Sparkles className={className} />;
      default:
        return <Award className={className} />;
    }
  };

  // Evaluate all system achievements
  const evaluatedAchievements = ACHIEVEMENTS.map((ach) => {
    const status = ach.checkUnlock(context);
    return {
      ...ach,
      status
    };
  });

  // Calculate Claimed Badges XP
  const claimedBadges = evaluatedAchievements.filter((a) => claimedIds.includes(a.id));
  const badgeXp = claimedBadges.reduce((acc, a) => acc + a.xp, 0);

  // Calculate Claimed Custom Tasks XP
  const claimedCustomTasks = customTasks.filter(t => t.claimed);
  const customTasksXp = claimedCustomTasks.reduce((acc, t) => acc + t.xp, 0);

  // Ready to claim items
  const readyToClaimBadges = evaluatedAchievements.filter(
    (a) => a.status.unlocked && !claimedIds.includes(a.id)
  );
  const readyToClaimCustomTasks = customTasks.filter(t => t.completed && !t.claimed);
  const totalReadyToClaimCount = readyToClaimBadges.length + readyToClaimCustomTasks.length;
  const totalReadyToClaimXp = readyToClaimBadges.reduce((acc, a) => acc + a.xp, 0) + readyToClaimCustomTasks.reduce((acc, t) => acc + t.xp, 0);

  // Claim All Eligible (both system badges and custom tasks) with automatic AI goal creation
  const claimAllEligible = () => {
    // System Badges
    const eligibleBadges = evaluatedAchievements
      .filter((a) => a.status.unlocked || a.status.currentProgress >= a.status.maxProgress)
      .map((a) => a.id);
    const newBadgeIds = eligibleBadges.filter(id => !claimedIds.includes(id));
    const combinedBadges = Array.from(new Set([...claimedIds, ...eligibleBadges]));
    setClaimedIds(combinedBadges);
    localStorage.setItem("ai_study_claimed_achievement_ids", JSON.stringify(combinedBadges));

    // Custom Tasks
    const newlyClaimedCustomTasks = customTasks.filter(t => t.completed && !t.claimed);
    
    // Auto-generate AI tasks for newly claimed badges and tasks
    const generatedTasks: CustomAchievementTask[] = [];
    newBadgeIds.forEach(id => {
      const badge = ACHIEVEMENTS.find(a => a.id === id);
      if (badge) {
        generatedTasks.push(generateSmartAITask({ category: badge.category, sourceBadge: badge }));
      }
    });

    newlyClaimedCustomTasks.forEach(task => {
      const nextMax = Math.round(task.maxProgress * 1.5) || (task.maxProgress + 5);
      const nextXp = Math.round(task.xp * 1.4);
      generatedTasks.push({
        id: `custom_task_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        title: `${task.title.replace(/\s*\(Tier Level Up.*?\)/g, "").replace(/\s*\(Level Tier\)/g, "")} (Tier Level Up 🚀)`,
        description: `Upgraded milestone: complete ${nextMax} ${task.progressUnit} to earn bonus +${nextXp} XP!`,
        category: task.category,
        iconName: task.iconName,
        color: task.color,
        currentProgress: 0,
        maxProgress: nextMax,
        progressUnit: task.progressUnit,
        xp: nextXp,
        completed: false,
        claimed: false,
        createdAt: new Date().toISOString(),
        autoIncrementType: task.autoIncrementType
      });
    });

    setCustomTasks(prev => [
      ...generatedTasks,
      ...prev.map(t => (t.completed ? { ...t, claimed: true } : t))
    ]);

    showCelebration(`🎉 Claimed All Ready XP (+${totalReadyToClaimXp} XP)! 🤖 AI generated ${generatedTasks.length > 0 ? generatedTasks.length + ' new study goals!' : 'ready for next challenge!'}`);
  };

  // Total Combined XP
  const totalXp = badgeXp + customTasksXp + dailyBonusXp;
  const userLevel = calculateUserLevel(totalXp);
  userLevel.totalUnlockedBadges = claimedBadges.length + claimedCustomTasks.length;

  // Filtered System Badges
  const filteredAchievements = evaluatedAchievements.filter((a) => {
    if (selectedCategory === "all") return true;
    if (selectedCategory === "unlocked") return claimedIds.includes(a.id);
    if (selectedCategory === "ready") return a.status.unlocked && !claimedIds.includes(a.id);
    if (selectedCategory === "in_progress") return !claimedIds.includes(a.id);
    return a.category === selectedCategory;
  });

  // Filtered Custom Tasks
  const filteredCustomTasks = customTasks.filter((t) => {
    if (selectedCategory === "all") return true;
    if (selectedCategory === "unlocked") return t.claimed;
    if (selectedCategory === "ready") return t.completed && !t.claimed;
    if (selectedCategory === "in_progress") return !t.completed;
    return t.category === selectedCategory;
  });

  const handleShareBadge = (badge: Achievement) => {
    const shareText = `🏆 I unlocked the '${badge.title}' badge on AI Study Hub (+${badge.xp} XP)! 📚✨`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareText);
      setCopiedNotification(true);
      setTimeout(() => setCopiedNotification(false), 2500);
    }
  };

  // Presets list for quick selection
  const taskPresets = [
    {
      title: "Complete 5 Study Tasks",
      description: "Schedule and check off 5 tasks in your Calendar Planner.",
      category: "task" as const,
      maxProgress: 5,
      progressUnit: "tasks",
      xp: 250,
      icon: "CheckCircle2",
      color: "#6366f1",
      autoIncrement: "calendar_task" as const
    },
    {
      title: "45-Min Deep Focus Session",
      description: "Log 45 continuous minutes on the Study Timer.",
      category: "duration" as const,
      maxProgress: 45,
      progressUnit: "mins",
      xp: 300,
      icon: "Clock",
      color: "#ec4899",
      autoIncrement: "study_minutes" as const
    },
    {
      title: "Solve 20 Quiz MCQs",
      description: "Practice 20 question cards in the Flashcards Deck.",
      category: "practice" as const,
      maxProgress: 20,
      progressUnit: "questions",
      xp: 350,
      icon: "Layers",
      color: "#f59e0b",
      autoIncrement: "quiz_session" as const
    },
    {
      title: "Master 3 Syllabus Subtopics",
      description: "Check off 3 subtopics in Syllabus Manager.",
      category: "syllabus" as const,
      maxProgress: 3,
      progressUnit: "subtopics",
      xp: 200,
      icon: "BookOpenCheck",
      color: "#10b981",
      autoIncrement: "syllabus_topic" as const
    },
    {
      title: "Complete 1 Full Subject Chapter",
      description: "Finish all topics and concepts for one full chapter.",
      category: "custom" as const,
      maxProgress: 1,
      progressUnit: "chapter",
      xp: 400,
      icon: "GraduationCap",
      color: "#8b5cf6",
      autoIncrement: "none" as const
    },
    {
      title: "Score 100% in Daily Quiz",
      description: "Get every question correct in a practice session.",
      category: "practice" as const,
      maxProgress: 1,
      progressUnit: "perfect quiz",
      xp: 300,
      icon: "Target",
      color: "#ef4444",
      autoIncrement: "none" as const
    }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 animate-fadeIn">
      {/* CELEBRATION TOAST BANNER */}
      <AnimatePresence>
        {celebrationMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-6 right-6 z-50 bg-gradient-to-r from-amber-500 via-orange-500 to-indigo-600 text-white font-black px-6 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 border border-amber-300/40 select-none pointer-events-none"
          >
            <Sparkles className="w-5 h-5 text-white animate-spin" />
            <span className="text-sm">{celebrationMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* HEADER HERO BAR */}
      <div 
        className={`border-2 rounded-[2.5rem] p-6 sm:p-8 relative overflow-hidden shadow-xl transition-all duration-300 ${
          config.themeMode === "dark" 
            ? "bg-slate-900/90 border-slate-800 text-white shadow-indigo-950/40" 
            : "bg-white border-slate-200 text-slate-900 shadow-slate-200/80"
        }`}
      >
        {/* Background Decorative Accent */}
        <div className="absolute -right-12 -bottom-12 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-12 -top-12 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          {/* Level Info & Title */}
          <div className="space-y-3 flex-1">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30 px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-widest flex items-center gap-1.5 shadow-2xs">
                <Trophy className="w-4 h-4 text-amber-500 fill-amber-500 animate-bounce" />
                LEVEL {userLevel.level}
              </span>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {userLevel.title}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight flex items-center gap-3">
              <span>Achievements &amp; Tasks Hub</span>
              <Sparkles className="w-7 h-7 text-amber-500 animate-pulse hidden sm:inline-block" />
            </h1>

            <p className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              Complete study goals, smash daily syllabus targets, and continuously create new achievement tasks to level up your study rank!
            </p>

            {/* Level XP Progress Bar */}
            <div className="space-y-1.5 pt-2 max-w-md">
              <div className="flex justify-between text-xs font-black">
                <span className="text-slate-700 dark:text-slate-200 font-mono">
                  {userLevel.currentXp} Total XP
                </span>
                <span className="text-slate-500 dark:text-slate-400 font-mono">
                  Next Level: {userLevel.nextLevelXp} XP
                </span>
              </div>
              <div className="w-full bg-slate-200 dark:bg-slate-800 h-3.5 rounded-full overflow-hidden p-0.5 border border-slate-300/60 dark:border-slate-700">
                <div 
                  className="bg-gradient-to-r from-amber-500 via-orange-500 to-indigo-600 h-full rounded-full transition-all duration-700 shadow-sm"
                  style={{ width: `${Math.min(100, Math.round((userLevel.currentXp / userLevel.nextLevelXp) * 100))}%` }}
                />
              </div>
            </div>

            {/* Ready to Claim Notification Banner */}
            {totalReadyToClaimCount > 0 && (
              <div className="mt-4 p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/20 via-emerald-500/20 to-indigo-500/20 border border-amber-500/40 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-black text-amber-700 dark:text-amber-300">
                  <Gift className="w-5 h-5 text-amber-500 animate-bounce" />
                  <span>🎉 {totalReadyToClaimCount} Task(s) &amp; Badge(s) ready to claim!</span>
                </div>
                <button
                  onClick={claimAllEligible}
                  className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
                >
                  <Sparkles className="w-4 h-4" /> Claim All Ready XP (+{totalReadyToClaimXp} XP)
                </button>
              </div>
            )}
          </div>

          {/* Quick Metrics Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 w-full lg:w-auto shrink-0">
            {/* Total Goals / Badges Count */}
            <div className="bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 p-4 rounded-2xl flex flex-col justify-between shadow-2xs">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Award className="w-3.5 h-3.5 text-amber-500" /> COMPLETED
              </span>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-2xl sm:text-3xl font-black font-mono text-amber-600 dark:text-amber-400">
                  {userLevel.totalUnlockedBadges}
                </span>
                <span className="text-xs font-bold text-slate-400">
                  Goals
                </span>
              </div>
            </div>

            {/* Total XP Earned */}
            <div className="bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 p-4 rounded-2xl flex flex-col justify-between shadow-2xs">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-indigo-500" /> TOTAL XP
              </span>
              <div className="mt-2 text-2xl sm:text-3xl font-black font-mono text-indigo-600 dark:text-indigo-400">
                {totalXp}
              </div>
            </div>

            {/* Current Streak */}
            <div className="col-span-2 sm:col-span-1 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 p-4 rounded-2xl flex flex-col justify-between shadow-2xs">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-orange-500" /> STREAK
              </span>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-2xl sm:text-3xl font-black font-mono text-orange-600 dark:text-orange-400">
                  🔥 {streak}
                </span>
                <span className="text-xs font-bold text-slate-400">
                  Days
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================
          SECTION 1: ACTIVE ACHIEVEMENT TASKS (CREATE & COMPLETE NEW TASKS)
          ======================================================== */}
      <div className={`border-2 rounded-[2rem] p-6 shadow-lg transition-all ${
        config.themeMode === "dark" 
          ? "bg-slate-900 border-slate-800 text-white" 
          : "bg-white border-slate-200 text-slate-900"
      }`}>
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                <ListTodo className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-lg font-black tracking-tight flex items-center gap-2">
                  <span>Achievement Goals &amp; Tasks</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                    {customTasks.filter(t => !t.claimed).length} Active
                  </span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Task complete hota rahega aur naya task create hota rahega! Create custom milestones and level up continuously.
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons: AI Generate & Manual Create */}
          <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
            <button
              onClick={handleGenerateAITask}
              className="w-full sm:w-auto py-2.5 px-4 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-indigo-600 hover:from-amber-600 hover:to-indigo-700 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all cursor-pointer active:scale-95"
            >
              <Bot className="w-4 h-4 text-amber-200" />
              <span>✨ AI Generate Goal</span>
            </button>
            <button
              onClick={handleOpenCreateModal}
              className="w-full sm:w-auto py-2.5 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 transition-all cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4 stroke-[3]" /> + Create Custom Task
            </button>
          </div>
        </div>

        {/* Quick Add Preset Chips Bar */}
        <div className="pt-4 pb-2">
          <div className="flex items-center gap-2 text-xs font-black text-slate-500 dark:text-slate-400 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>1-Click Quick Add Presets:</span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none select-none">
            {taskPresets.map((preset, idx) => (
              <button
                key={`quick-preset-${idx}`}
                onClick={() => handleQuickCreatePreset(preset)}
                className="px-3 py-1.5 rounded-xl text-[11px] font-bold border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all duration-150 flex items-center gap-1.5 shrink-0 cursor-pointer shadow-2xs"
              >
                <span>{preset.title}</span>
                <span className="font-mono text-indigo-500 text-[10px] font-black">+{preset.xp} XP</span>
              </button>
            ))}
          </div>
        </div>

        {/* Custom Tasks Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-3">
          {filteredCustomTasks.map((task) => {
            const isCompleted = task.completed || task.currentProgress >= task.maxProgress;
            const isClaimed = task.claimed;
            const isReadyToClaim = isCompleted && !isClaimed;
            const pct = Math.min(100, Math.round((task.currentProgress / task.maxProgress) * 100));

            return (
              <div
                key={`custom-task-card-${task.id}`}
                className={`rounded-3xl border-2 p-5 flex flex-col justify-between transition-all duration-300 relative overflow-hidden group shadow-md hover:shadow-xl ${
                  isClaimed
                    ? config.themeMode === "dark"
                      ? "bg-slate-900/60 border-slate-800/80 text-slate-400"
                      : "bg-slate-50 border-slate-200 text-slate-500"
                    : isReadyToClaim
                    ? "bg-amber-500/10 border-amber-400 dark:border-amber-500 text-slate-900 dark:text-white shadow-lg shadow-amber-500/10"
                    : config.themeMode === "dark"
                    ? "bg-slate-900 border-slate-800 text-white hover:border-slate-700"
                    : "bg-white border-slate-200 text-slate-900 hover:border-slate-300"
                }`}
              >
                {/* Card Top: Icon, Category & Actions */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center border shadow-sm shrink-0"
                      style={{
                        backgroundColor: `${task.color}20`,
                        borderColor: `${task.color}40`,
                        color: task.color
                      }}
                    >
                      {renderBadgeIcon(task.iconName, "w-6 h-6")}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] uppercase font-black tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                          {task.category}
                        </span>
                        <span className="text-[9.5px] font-black px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-mono">
                          +{task.xp} XP
                        </span>
                      </div>
                      <h3 className="text-sm font-black tracking-tight line-clamp-1 mt-1 text-slate-900 dark:text-white">
                        {task.title}
                      </h3>
                    </div>
                  </div>

                  {/* Edit / Delete menu */}
                  <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleOpenEditModal(task)}
                      className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-400 cursor-pointer"
                      title="Edit Goal"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteCustomTask(task.id)}
                      className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-rose-400 cursor-pointer"
                      title="Delete Goal"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Card Middle: Description */}
                {task.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 font-medium line-clamp-2 my-3 leading-relaxed">
                    {task.description}
                  </p>
                )}

                {/* Card Bottom: Interactive Progress Bar & Stepper */}
                <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 mt-2">
                  <div className="flex justify-between items-center text-[10px] font-black">
                    <span className="text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Progress ({pct}%)
                    </span>
                    <span className="font-mono text-slate-700 dark:text-slate-300 font-bold">
                      {task.currentProgress} / {task.maxProgress} {task.progressUnit}
                    </span>
                  </div>

                  <div className="w-full bg-slate-200 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: isClaimed ? "#10b981" : isReadyToClaim ? "#f59e0b" : task.color
                      }}
                    />
                  </div>

                  {/* Interactive Progress Step Controls */}
                  {!isClaimed && (
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        onClick={() => handleUpdateTaskProgress(task.id, -1)}
                        disabled={task.currentProgress <= 0}
                        className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center font-black text-xs hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer shadow-2xs"
                        title="Step Down"
                      >
                        -
                      </button>

                      <button
                        onClick={() => handleUpdateTaskProgress(task.id, 1)}
                        disabled={isCompleted}
                        className="flex-1 py-1.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-indigo-500/20 hover:text-indigo-600 dark:hover:text-indigo-400 border border-slate-200 dark:border-slate-700 font-black text-xs transition-all flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[3]" /> +1 Step
                      </button>

                      <button
                        onClick={() => handleMarkTaskComplete(task.id)}
                        disabled={isCompleted}
                        className="py-1.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-500/20 hover:text-emerald-600 dark:hover:text-emerald-400 border border-slate-200 dark:border-slate-700 font-black text-xs transition-all flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                        title="Mark 100% Complete"
                      >
                        <CheckSquare className="w-3.5 h-3.5" /> Full
                      </button>
                    </div>
                  )}

                  {/* Primary Action Button (Claim / Level Up / Repeat) */}
                  <div className="pt-1">
                    {isReadyToClaim ? (
                      <button
                        onClick={() => handleClaimTaskXp(task.id)}
                        className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer animate-pulse"
                      >
                        <Gift className="w-4 h-4" /> Claim +{task.xp} XP Now!
                      </button>
                    ) : isClaimed ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs font-black bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">
                          <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                            <Check className="w-4 h-4 stroke-[3]" /> Claimed (+{task.xp} XP)
                          </span>
                          <span className="text-[10px] text-slate-400">Completed 🎉</span>
                        </div>

                        {/* Continuous Task Loop Controls */}
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleLevelUpOrRepeatTask(task, "levelup")}
                            className="flex-1 py-2 px-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-[11px] transition-all flex items-center justify-center gap-1 shadow-sm cursor-pointer"
                            title="Create next higher target"
                          >
                            <TrendingUp className="w-3.5 h-3.5" /> Level Up Goal 🚀
                          </button>
                          <button
                            onClick={() => handleLevelUpOrRepeatTask(task, "repeat")}
                            className="py-2 px-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-[11px] transition-all flex items-center justify-center gap-1 cursor-pointer"
                            title="Reset and repeat goal"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Repeat
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[10px] font-semibold text-slate-500 text-center pt-0.5">
                        In Progress ({task.maxProgress - task.currentProgress} {task.progressUnit} left)
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {filteredCustomTasks.length === 0 && (
          <div className="text-center py-8 space-y-2 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-200 dark:border-slate-800 mt-3">
            <Compass className="w-10 h-10 text-slate-400 mx-auto" />
            <h3 className="text-sm font-black text-slate-700 dark:text-slate-300">
              No tasks in this category
            </h3>
            <p className="text-xs text-slate-500">
              Click &quot;+ Create New Goal / Task&quot; above to add your next study milestone!
            </p>
          </div>
        )}
      </div>

      {/* ========================================================
          SECTION 2: DAILY SYLLABUS TARGET & XP ENGINE CARD
          ======================================================== */}
      <div className={`border-2 rounded-[2rem] p-6 shadow-lg transition-all ${
        config.themeMode === "dark" 
          ? "bg-slate-900 border-slate-800 text-white" 
          : "bg-white border-slate-200 text-slate-900"
      }`}>
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
                <Target className="w-5 h-5" />
              </span>
              <h2 className="text-lg font-black tracking-tight">Daily Syllabus Target &amp; Level XP</h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Completing topics &amp; subtopics in Syllabus Manager instantly builds XP to level up your profile!
            </p>
          </div>

          {/* Target Pace Control */}
          <div className="flex items-center gap-3 bg-slate-100 dark:bg-slate-800/80 p-2 rounded-2xl border border-slate-200 dark:border-slate-700/80">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 pl-2">
              Daily Target:
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => updateDailyTarget(dailyTargetGoal - 1)}
                className="w-7 h-7 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 flex items-center justify-center font-black text-sm hover:bg-slate-50 dark:hover:bg-slate-600 cursor-pointer shadow-2xs"
              >
                -
              </button>
              <span className="font-mono font-black text-sm text-indigo-600 dark:text-indigo-400 px-1">
                {dailyTargetGoal} Topics
              </span>
              <button
                onClick={() => updateDailyTarget(dailyTargetGoal + 1)}
                className="w-7 h-7 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 flex items-center justify-center font-black text-sm hover:bg-slate-50 dark:hover:bg-slate-600 cursor-pointer shadow-2xs"
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* Daily Target Progress & Bonus Status */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-5">
          {/* Progress Box */}
          <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-2">
            <div className="flex justify-between items-center text-xs font-black">
              <span className="text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Topics Progress
              </span>
              <span className="font-mono text-indigo-600 dark:text-indigo-400 font-bold">
                {completedTopics} / {dailyTargetGoal} Goal
              </span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-slate-700 h-2.5 rounded-full overflow-hidden">
              <div 
                className="bg-indigo-600 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, Math.round((completedTopics / Math.max(1, dailyTargetGoal)) * 100))}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
              Overall: {completedTopics} of {totalTopics} syllabus topics done.
            </p>
          </div>

          {/* Daily Goal Bonus Banner */}
          <div className={`p-4 rounded-2xl border flex flex-col justify-between ${
            isDailyTargetMet
              ? isDailyBonusClaimed
                ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-950 dark:text-emerald-200"
                : "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100 shadow-md"
              : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/60"
          }`}>
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-amber-500" /> DAILY TARGET BONUS
            </span>
            <div className="mt-2 flex flex-col justify-between space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xl font-black font-mono text-amber-500">
                    +150 XP
                  </span>
                  <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                    {isDailyTargetMet 
                      ? isDailyBonusClaimed ? "🎉 Daily Goal Bonus Claimed!" : "🎯 Daily Goal Achieved! Claim Bonus Below:" 
                      : `Complete ${Math.max(0, dailyTargetGoal - completedTopics)} more topic(s)`}
                  </p>
                </div>
              </div>

              {isDailyTargetMet && (
                isDailyBonusClaimed ? (
                  <div className="flex items-center gap-1.5 text-xs font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">
                    <Check className="w-4 h-4 text-emerald-500 stroke-[3]" />
                    <span>Bonus +150 XP Claimed Today!</span>
                  </div>
                ) : (
                  <button
                    onClick={claimDailyBonus}
                    className="w-full py-2 bg-gradient-to-r from-amber-500 to-emerald-500 hover:from-amber-600 hover:to-emerald-600 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer animate-pulse"
                  >
                    <Gift className="w-4 h-4" /> Claim +150 XP Bonus Now!
                  </button>
                )
              )}
            </div>
          </div>

          {/* Syllabus Progress Box */}
          <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <BookOpenCheck className="w-3.5 h-3.5 text-indigo-500" /> SYLLABUS TRACKER
            </span>
            <div className="flex justify-between items-center text-xs font-bold pt-1">
              <span className="text-slate-600 dark:text-slate-300">
                Completed Topics:
              </span>
              <span className="font-mono text-indigo-600 dark:text-indigo-400 font-extrabold">
                {completedTopics} / {totalTopics}
              </span>
            </div>
            <div className="flex justify-between items-center text-xs font-bold">
              <span className="text-slate-600 dark:text-slate-300">
                Completed Subtopics:
              </span>
              <span className="font-mono text-indigo-600 dark:text-indigo-400 font-extrabold">
                {completedSubtopics} / {totalSubtopics}
              </span>
            </div>
          </div>

          {/* Claimed XP Summary Box */}
          <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-amber-500" /> CLAIMED XP SUMMARY
            </span>
            <div className="flex justify-between items-center text-xs font-bold pt-1">
              <span className="text-slate-600 dark:text-slate-300">
                Badges &amp; Goals XP:
              </span>
              <span className="font-mono text-amber-600 dark:text-amber-400 font-extrabold">
                +{badgeXp + customTasksXp} XP
              </span>
            </div>
            <div className="flex justify-between items-center text-xs font-bold">
              <span className="text-slate-600 dark:text-slate-300">
                Daily Goal Bonus:
              </span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400 font-extrabold">
                +{dailyBonusXp} XP
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================
          SECTION 3: SYSTEM MILESTONE BADGES (FILTERABLE)
          ======================================================== */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Award className="w-6 h-6 text-amber-500" />
            <span>Mastery Milestone Badges</span>
          </h2>

          {/* FILTER BUTTONS ROW */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none select-none max-w-full">
            {[
              { id: "all", label: `All (${evaluatedAchievements.length})`, icon: Medal },
              { id: "ready", label: `Ready 🎁 (${readyToClaimBadges.length})`, icon: Gift },
              { id: "unlocked", label: `Claimed 🏆 (${claimedBadges.length})`, icon: Trophy },
              { id: "in_progress", label: `In Progress ⏳`, icon: Clock },
              { id: "streak", label: "Streaks ⚡", icon: Flame },
              { id: "duration", label: "Study Duration ⏱️", icon: Clock },
              { id: "practice", label: "Practice 🎴", icon: Layers },
              { id: "syllabus", label: "Syllabus 📚", icon: BookOpenCheck },
              { id: "task", label: "Tasks 📋", icon: CalendarCheck }
            ].map((btn) => {
              const isActive = selectedCategory === btn.id;
              return (
                <button
                  key={`ach-filter-${btn.id}`}
                  onClick={() => setSelectedCategory(btn.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all duration-200 flex items-center gap-1.5 shrink-0 cursor-pointer ${
                    isActive
                      ? "bg-indigo-600 text-white shadow-md scale-105"
                      : config.themeMode === "dark"
                      ? "bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800"
                      : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span>{btn.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ACHIEVEMENTS GRID */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredAchievements.map((badge) => {
            const isCriteriaMet = badge.status.unlocked;
            const isClaimed = claimedIds.includes(badge.id);
            const isReadyToClaim = isCriteriaMet && !isClaimed;
            const pct = Math.min(100, Math.round((badge.status.currentProgress / badge.status.maxProgress) * 100));

            return (
              <div
                key={`badge-card-${badge.id}`}
                onClick={() => setSelectedBadge(badge)}
                className={`rounded-3xl border-2 p-5 flex flex-col justify-between transition-all duration-300 cursor-pointer relative overflow-hidden group shadow-md hover:-translate-y-1 hover:shadow-xl ${
                  isClaimed
                    ? config.themeMode === "dark"
                      ? `${badge.badgeColor.bgDark} ${badge.badgeColor.borderDark} text-white shadow-lg ${badge.badgeColor.glow}`
                      : `${badge.badgeColor.bgLight} ${badge.badgeColor.borderLight} text-slate-900 shadow-md`
                    : isReadyToClaim
                    ? "bg-amber-500/10 border-amber-400 dark:border-amber-500 text-slate-900 dark:text-white shadow-lg shadow-amber-500/10"
                    : config.themeMode === "dark"
                    ? "bg-slate-900/60 border-slate-800/80 text-slate-400 hover:border-slate-700"
                    : "bg-slate-100/80 border-slate-200 text-slate-500 hover:border-slate-300"
                }`}
              >
                {/* Top Row: Icon Badge & Status Tag */}
                <div className="flex items-start justify-between gap-3">
                  {/* Visual Circle Badge */}
                  <div 
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center border-2 transition-transform duration-300 group-hover:scale-110 shadow-sm ${
                      isClaimed
                        ? config.themeMode === "dark"
                          ? "bg-slate-900/90 border-amber-400 text-amber-400"
                          : "bg-white border-amber-500 text-amber-600 shadow-amber-200"
                        : isReadyToClaim
                        ? "bg-amber-500 text-slate-950 border-amber-400 animate-pulse"
                        : "bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400 dark:text-slate-500"
                    }`}
                  >
                    {renderBadgeIcon(badge.iconName, `w-7 h-7 ${isClaimed || isReadyToClaim ? "animate-pulse" : "opacity-60"}`)}
                  </div>

                  {/* Status Badge Tag */}
                  <div className="flex items-center gap-1.5">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1 border ${
                      isClaimed
                        ? "bg-emerald-500 text-white border-emerald-400 shadow-2xs"
                        : isReadyToClaim
                        ? "bg-amber-500 text-slate-950 border-amber-400 animate-bounce shadow-md"
                        : "bg-slate-200/80 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-slate-300 dark:border-slate-700"
                    }`}>
                      {isClaimed ? (
                        <>
                          <Check className="w-3 h-3 stroke-[3]" /> CLAIMED
                        </>
                      ) : isReadyToClaim ? (
                        <>
                          <Gift className="w-3 h-3" /> READY!
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3" /> LOCKED
                        </>
                      )}
                    </span>
                    <span className="px-2 py-1 rounded-full text-[10px] font-black bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border border-indigo-500/20">
                      +{badge.xp} XP
                    </span>
                  </div>
                </div>

                {/* Middle Row: Title & Description */}
                <div className="my-4 space-y-1">
                  <h3 className={`text-base font-black truncate tracking-tight ${
                    isClaimed || isReadyToClaim ? "text-slate-900 dark:text-white" : "text-slate-700 dark:text-slate-300"
                  }`}>
                    {badge.title}
                  </h3>
                  <p className="text-xs font-medium leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-2">
                    {badge.description}
                  </p>
                </div>

                {/* Bottom Row: Progress Bar & Requirements */}
                <div className="space-y-2 pt-2 border-t border-slate-200/50 dark:border-slate-800/50">
                  <div className="flex justify-between items-center text-[10px] font-black">
                    <span className="text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Progress
                    </span>
                    <span className="font-mono text-slate-700 dark:text-slate-200">
                      {badge.status.currentProgress} / {badge.status.maxProgress} {badge.status.progressUnit}
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full transition-all duration-500 ${
                        isClaimed ? "bg-emerald-500" : isReadyToClaim ? "bg-amber-500" : "bg-indigo-500"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {/* Manual Claim / Mark Complete Action Button */}
                  <div className="pt-1">
                    {isReadyToClaim ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          claimAchievement(badge.id);
                        }}
                        className="w-full py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer animate-pulse"
                      >
                        <Gift className="w-4 h-4" /> Claim +{badge.xp} XP Now!
                      </button>
                    ) : !isClaimed ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          claimAchievement(badge.id);
                        }}
                        className="w-full py-1.5 bg-slate-200/80 dark:bg-slate-800 hover:bg-amber-500/20 hover:text-amber-600 dark:hover:text-amber-300 text-slate-600 dark:text-slate-300 font-bold text-[11px] rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer border border-slate-300/60 dark:border-slate-700/60"
                      >
                        <Check className="w-3.5 h-3.5" /> Mark Complete &amp; Claim +{badge.xp} XP
                      </button>
                    ) : (
                      <div className="flex items-center justify-between text-xs font-black pt-1">
                        <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <Check className="w-4 h-4 stroke-[3]" /> Claimed (+{badge.xp} XP)
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            unclaimAchievement(badge.id);
                          }}
                          className="text-[10px] text-slate-400 hover:text-rose-500 underline font-semibold cursor-pointer"
                        >
                          Reset
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ========================================================
          MODAL: CREATE / EDIT ACHIEVEMENT GOAL OR TASK
          ======================================================== */}
      <AnimatePresence>
        {isTaskModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className={`w-full max-w-xl border-2 rounded-[2.5rem] p-6 sm:p-8 space-y-5 shadow-2xl relative max-h-[92vh] overflow-y-auto ${
                config.themeMode === "dark" 
                  ? "bg-slate-900 border-slate-800 text-white" 
                  : "bg-white border-slate-200 text-slate-900"
              }`}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 rounded-2xl bg-indigo-600 text-white shadow-md">
                    <Target className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-black tracking-tight">
                      {editingTaskId ? "Edit Achievement Goal" : "Create New Achievement Task"}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Set a milestone target, progress unit, and XP reward
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsTaskModalOpen(false)}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Quick Template Presets selector inside modal */}
              {!editingTaskId && (
                <div className="space-y-2">
                  <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider block">
                    Choose Template Preset (Optional)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {taskPresets.map((pr, i) => (
                      <button
                        key={`preset-item-${i}`}
                        type="button"
                        onClick={() => handleApplyPreset(pr)}
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-500 text-left bg-slate-50 dark:bg-slate-800/50 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 transition-all cursor-pointer"
                      >
                        <div className="font-bold text-xs truncate text-slate-800 dark:text-slate-200">{pr.title}</div>
                        <div className="text-[10px] text-indigo-500 font-mono font-bold">+{pr.xp} XP • {pr.maxProgress} {pr.progressUnit}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Form Content */}
              <form onSubmit={handleSaveCustomTask} className="space-y-4">
                {/* Title */}
                <div>
                  <label className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                    Goal / Task Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Solve 25 Physics Practice Problems"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-sm outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                    Description / Details
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g., Complete numerical questions from Kinematics and Laws of Motion."
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    className="w-full px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Category & Auto Increment */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                      Category
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-bold outline-none"
                    >
                      <option value="task">Task Planner 📋</option>
                      <option value="syllabus">Syllabus 📚</option>
                      <option value="practice">Practice / Quiz 🎴</option>
                      <option value="duration">Study Duration ⏱️</option>
                      <option value="streak">Streak ⚡</option>
                      <option value="custom">Custom Goal 🎯</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                      Auto Progress Sync
                    </label>
                    <select
                      value={formAutoIncrement}
                      onChange={(e) => setFormAutoIncrement(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-bold outline-none"
                    >
                      <option value="none">Manual Step Buttons Only</option>
                      <option value="calendar_task">Auto-sync Calendar Tasks</option>
                      <option value="syllabus_topic">Auto-sync Syllabus Topics</option>
                      <option value="quiz_session">Auto-sync Quiz Questions</option>
                      <option value="study_minutes">Auto-sync Timer Minutes</option>
                    </select>
                  </div>
                </div>

                {/* Target Progress & Unit & XP */}
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                      Target Count *
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      required
                      value={formMaxProgress}
                      onChange={(e) => setFormMaxProgress(parseInt(e.target.value) || 1)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono font-bold outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                      Progress Unit
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. tasks"
                      value={formProgressUnit}
                      onChange={(e) => setFormProgressUnit(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-bold outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                      XP Reward
                    </label>
                    <input
                      type="number"
                      min={20}
                      max={2000}
                      step={10}
                      required
                      value={formXp}
                      onChange={(e) => setFormXp(parseInt(e.target.value) || 100)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 text-xs font-mono font-black outline-none"
                    />
                  </div>
                </div>

                {/* Color & Icon Picker */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                      Color Theme
                    </label>
                    <div className="flex items-center gap-2 flex-wrap">
                      {["#6366f1", "#10b981", "#f59e0b", "#ec4899", "#ef4444", "#8b5cf6", "#06b6d4", "#3b82f6"].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setFormColor(c)}
                          className={`w-6 h-6 rounded-full border transition-all cursor-pointer ${
                            formColor === c ? "ring-2 ring-white scale-125 shadow-md border-white" : "border-black/20"
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                      Badge Icon
                    </label>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {["Target", "CheckCircle2", "Clock", "Layers", "BookOpenCheck", "Trophy", "Zap", "Flame", "GraduationCap", "Star"].map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => setFormIcon(ic)}
                          className={`p-1.5 rounded-lg border cursor-pointer ${
                            formIcon === ic
                              ? "bg-indigo-600 text-white border-indigo-500 shadow-sm"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          {renderBadgeIcon(ic, "w-4 h-4")}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Modal Footer Actions */}
                <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsTaskModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs shadow-md shadow-indigo-600/30 cursor-pointer flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                    {editingTaskId ? "Save Changes" : "Create & Start Goal"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================
          DETAILED BADGE INSPECTION MODAL (SYSTEM BADGES)
          ======================================================== */}
      <AnimatePresence>
        {selectedBadge && (() => {
          const badgeStatus = selectedBadge.checkUnlock(context);
          const isBadgeClaimed = claimedIds.includes(selectedBadge.id);
          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className={`w-full max-w-lg border-2 rounded-[2.5rem] p-6 sm:p-8 space-y-6 shadow-2xl relative ${
                  config.themeMode === "dark" 
                    ? "bg-slate-900 border-slate-800 text-white" 
                    : "bg-white border-slate-200 text-slate-900"
                }`}
              >
                {/* Close Button */}
                <button
                  onClick={() => setSelectedBadge(null)}
                  className="absolute top-6 right-6 p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>

                {/* Modal Header */}
                <div className="flex flex-col items-center text-center space-y-3">
                  <div className={`w-20 h-20 rounded-3xl flex items-center justify-center border-2 shadow-lg ${
                    isBadgeClaimed
                      ? "bg-emerald-500/20 border-emerald-500 text-emerald-500 shadow-emerald-500/20"
                      : badgeStatus.unlocked
                      ? "bg-amber-500/20 border-amber-500 text-amber-500 shadow-amber-500/20"
                      : "bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400"
                  }`}>
                    {renderBadgeIcon(selectedBadge.iconName, "w-10 h-10 animate-bounce")}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-center gap-2">
                      <span className={`px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                        isBadgeClaimed
                          ? "bg-emerald-500 text-white border-emerald-400"
                          : badgeStatus.unlocked
                          ? "bg-amber-500 text-slate-950 border-amber-400"
                          : "bg-slate-200 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700"
                      }`}>
                        {isBadgeClaimed ? "CLAIMED BADGE 🎉" : badgeStatus.unlocked ? "READY TO CLAIM 🎁" : "LOCKED MILESTONE 🔒"}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30">
                        +{selectedBadge.xp} XP REWARD
                      </span>
                    </div>

                    <h2 className="text-2xl font-black pt-1">
                      {selectedBadge.title}
                    </h2>
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300 max-w-sm mx-auto">
                      {selectedBadge.description}
                    </p>
                  </div>
                </div>

                {/* Requirement & Progress Card */}
                <div className="bg-slate-50 dark:bg-slate-800/80 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
                  <div className="flex justify-between items-center text-xs font-black">
                    <span className="text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Target Progress
                    </span>
                    <span className="font-mono text-indigo-600 dark:text-indigo-400 font-extrabold">
                      {badgeStatus.currentProgress} / {badgeStatus.maxProgress} {badgeStatus.progressUnit}
                    </span>
                  </div>

                  <div className="w-full bg-slate-200 dark:bg-slate-900 h-3 rounded-full overflow-hidden p-0.5">
                    <div 
                      className={`h-full rounded-full transition-all duration-500 ${
                        isBadgeClaimed ? "bg-emerald-500" : badgeStatus.unlocked ? "bg-amber-500" : "bg-indigo-600"
                      }`}
                      style={{ width: `${Math.min(100, Math.round((badgeStatus.currentProgress / badgeStatus.maxProgress) * 100))}%` }}
                    />
                  </div>

                  <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300 flex items-start gap-1.5 pt-1">
                    <Info className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                    <span>
                      {isBadgeClaimed
                        ? "Badge is claimed! XP has been added to your profile level."
                        : badgeStatus.unlocked 
                        ? "Requirements met! Click the button below to claim your XP."
                        : `Keep studying to reach ${badgeStatus.maxProgress} ${badgeStatus.progressUnit}, or mark completed manually.`}
                    </span>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="flex flex-col sm:flex-row gap-3">
                  {!isBadgeClaimed ? (
                    <button
                      onClick={() => {
                        claimAchievement(selectedBadge.id);
                        setSelectedBadge(null);
                      }}
                      className="flex-1 py-3 px-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      Mark Completed &amp; Claim +{selectedBadge.xp} XP
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        unclaimAchievement(selectedBadge.id);
                      }}
                      className="flex-1 py-3 px-4 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-black text-xs rounded-xl border border-rose-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Reset / Unclaim Badge
                    </button>
                  )}

                  {badgeStatus.unlocked && (
                    <button
                      onClick={() => handleShareBadge(selectedBadge)}
                      className="py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" />
                      {copiedNotification ? "Copied! 🎉" : "Share Brag"}
                    </button>
                  )}

                  <button
                    onClick={() => setSelectedBadge(null)}
                    className="py-3 px-4 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-black text-xs rounded-xl transition-all cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
};
