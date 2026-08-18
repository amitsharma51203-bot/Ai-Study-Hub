import React, { useState, useEffect } from "react";
import { Subject, CalendarTask, StudyRecord, SolvedSession, AppConfig, getThemeAccent, isTaskActiveOnDate, expandRecurringTasks } from "../types";
import { Sectograph } from "./Sectograph";
import { TaskAnalyticsView } from "./TaskAnalyticsView";
import { StudyTimingDialWidget, StudyCountdownWidget, StudyTimerStopwatchWidget } from "./DashboardWidgets";
import {
  SectographWidget,
  CoreMetricsWidget,
  SyllabusChecklistWidget,
  QuickNotesWidget,
  PaceEstimatorWidget,
  CompetitionHubWidget
} from "./ClassicDashboardWidgets";
import {
  Calendar,
  Clock,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Check,
  TrendingUp,
  Award,
  CheckSquare,
  Smartphone,
  Sparkles,
  BookOpen,
  Plus,
  Trash2,
  X,
  FileText,
  Pin,
  ListTodo,
  Percent,
  HelpCircle,
  CheckCircle,
  Calculator,
  Zap,
  Flame,
  Trophy,
  BarChart3,
  LayoutDashboard,
  Activity,
  ArrowUpRight
} from "lucide-react";
import { getTodayDateString, alarmSoundsList } from "../data";
import { playAlarmSound } from "../utils/audio";
import { calculateDailyStreak } from "../utils/streak";
import { ACHIEVEMENTS, calculateUserLevel } from "../utils/achievements";
import { formatTimeRangeTo12Hour, formatTimeTo12Hour } from "../utils/timeFormat";
import { motion, AnimatePresence } from "motion/react";

function getContrastTextColor(hexColor?: string) {
  if (!hexColor) return "#ffffff";
  const hex = hexColor.replace("#", "");
  if (hex.length === 6) {
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    const yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 140 ? "#000000" : "#ffffff";
  }
  return "#ffffff";
}

interface DashboardTabProps {
  subjects: Subject[];
  setSubjects: React.Dispatch<React.SetStateAction<Subject[]>>;
  tasks: CalendarTask[];
  setTasks: React.Dispatch<React.SetStateAction<CalendarTask[]>>;
  studyRecords: StudyRecord[];
  setStudyRecords: React.Dispatch<React.SetStateAction<StudyRecord[]>>;
  solvedSessions: SolvedSession[];
  setSolvedSessions: React.Dispatch<React.SetStateAction<SolvedSession[]>>;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  configSectographView: "6H" | "12H" | "24H";
  setConfigSectographView: (view: "6H" | "12H" | "24H") => void;
  targetExamDate: string;
  targetExamTime?: string;
  config: AppConfig;
  setConfig?: React.Dispatch<React.SetStateAction<AppConfig>>;
  customSounds?: any[];
  onOpenTab?: (tabName: string) => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  subjects,
  setSubjects,
  tasks,
  setTasks,
  studyRecords,
  setStudyRecords,
  solvedSessions,
  setSolvedSessions,
  selectedDate,
  setSelectedDate,
  configSectographView,
  setConfigSectographView,
  targetExamDate,
  targetExamTime = "00:00",
  config,
  setConfig,
  customSounds = [],
  onOpenTab
}) => {
  const todayStr = getTodayDateString();
  const themeAccent = getThemeAccent(config);

  // Dashboard Sub-view switcher: Overview vs Task Analytics
  const [dashboardSubView, setDashboardSubView] = useState<"overview" | "analytics">("overview");

  // Daily Streak calculation
  const streakInfo = calculateDailyStreak(studyRecords, solvedSessions, tasks);

  // Achievements calculation
  const dashAchievementsContext = { subjects, tasks, studyRecords, solvedSessions, streak: streakInfo.streak };
  const dashUnlockedBadges = ACHIEVEMENTS.filter((a) => a.checkUnlock(dashAchievementsContext).unlocked);
  const dashTotalXp = dashUnlockedBadges.reduce((sum, a) => sum + a.xp, 0);
  const dashUserLevel = calculateUserLevel(dashTotalXp);

  // Helper to style Sectograph view buttons with selected theme's dark/vibrant colors
  const getSectographButtonClass = (vMode: "6H" | "12H" | "24H") => {
    const isSelected = configSectographView === vMode;
    if (!isSelected) {
      return "text-slate-400 hover:text-slate-200 cursor-pointer bg-transparent";
    }
    return "bg-[#2100ff] text-white border border-indigo-500 font-black rounded-full shadow-sm cursor-pointer ring-2 ring-indigo-400";
  };

  // 1. Exam Countdown Helper
  const getDaysRemaining = () => {
    const today = new Date();
    const target = new Date(`${targetExamDate}T${targetExamTime || "00:00"}`);

    const diff = target.getTime() - today.getTime();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return days > 0 ? days : 0;
  };

  const daysRemaining = getDaysRemaining();

  // 2. Total Stopwatch and Timer Recorded Total Time
  const getTotalRecordedTimeStr = () => {
    let totalSecs = 0;
    studyRecords.forEach((rec) => {
      totalSecs += rec.durationSeconds;
    });
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;

    if (hrs > 0) {
      return `${hrs}h ${mins}m`;
    } else if (mins > 0) {
      return `${mins}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  };

  // 3. Syllabus Progress & Percentage Circle Helpers
  const getSyllabusProgress = () => {
    let total = 0;
    let completed = 0;
    subjects.forEach((sub) => {
      sub.topics.forEach((top) => {
        total++;
        if (top.completed || (top.subtopics && top.subtopics.length > 0 && top.subtopics.every((st) => st.completed))) {
          completed++;
        }
      });
    });
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    const pending = total - completed;
    return { percent, completed, total, pending };
  };

  const { percent: overallPercent, completed: overallCompleted, total: overallTotal, pending: overallPending } = getSyllabusProgress();

  // SVG parameters for progress circle
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (overallPercent / 100) * circumference;

  // 4. Topic per day pace calculation
  const topicsPerDayPace = daysRemaining > 0 ? (overallPending / daysRemaining).toFixed(2) : "0.00";

  // Syllabus progress checklist state
  const [expandedSubjectId, setExpandedSubjectId] = useState<string | null>(null);

  const [currentTime, setCurrentTime] = useState(new Date());
  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0
  });

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const calculateTime = () => {
      const now = new Date().getTime();
      const target = new Date(`${targetExamDate}T${targetExamTime || "00:00"}`).getTime();
      const diff = target - now;

      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        return;
      }

      const d = Math.floor(diff / (1000 * 60 * 60 * 24));
      const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const s = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft({ days: d, hours: h, minutes: m, seconds: s });
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [targetExamDate, targetExamTime]);

  const getCountdownToStart = (startTime: string, now: Date) => {
    const [sh, sm] = startTime.split(":").map(Number);
    const target = new Date(now);
    target.setHours(sh, sm, 0, 0);
    
    let diffMs = target.getTime() - now.getTime();
    if (diffMs < 0) return null;
    
    const diffSecs = Math.floor(diffMs / 1000);
    const hrs = Math.floor(diffSecs / 3600);
    const mins = Math.floor((diffSecs % 3600) / 60);
    const secs = diffSecs % 60;
    
    const text = hrs > 0
      ? `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")} left`
      : `${mins}:${String(secs).padStart(2, "0")} left`;

    return {
      text,
      isOneHourOrMore: diffSecs >= 3600
    };
  };

  // Filter tasks for selected date and calculate statistics
  const todaysTasks = tasks.filter((t) => t.date === selectedDate);

  const totalMinutes = todaysTasks.reduce((acc, t) => {
    const [sh, sm] = t.startTime.split(":").map(Number);
    const [eh, em] = t.endTime.split(":").map(Number);
    let diffMins = (eh * 60 + em) - (sh * 60 + sm);
    if (diffMins < 0) diffMins += 24 * 60; // handle overnight
    return acc + diffMins;
  }, 0);

  const totalHoursStr = (totalMinutes / 60).toFixed(1);

  // Identify current active task
  const currentHourDec = currentTime.getHours() + currentTime.getMinutes() / 60;
  
  const currentTask = todaysTasks.find((t) => {
    const [sh, sm] = t.startTime.split(":").map(Number);
    const [eh, em] = t.endTime.split(":").map(Number);
    const startDec = sh + sm / 60;
    let endDec = eh + em / 60;
    if (endDec < startDec) endDec += 24;
    return currentHourDec >= startDec && currentHourDec < endDec;
  });

  // Next 12 hours tasks logic
  const currentMinutes = currentTime.getHours() * 60 + currentTime.getMinutes();
  const upcomingTasksFiltered = todaysTasks
    .filter((task) => {
      if (!task.startTime || !task.endTime) return false;
      const [sh, sm] = task.startTime.split(":").map(Number);
      const startMinutes = sh * 60 + sm;
      // Only include tasks strictly starting in the future within the next 12 hours (720 minutes)
      return startMinutes > currentMinutes && startMinutes <= currentMinutes + 720;
    })
    .sort((a, b) => {
      const [ah, am] = a.startTime.split(":").map(Number);
      const [bh, bm] = b.startTime.split(":").map(Number);
      return (ah * 60 + am) - (bh * 60 + bm);
    });

  const handleToggleTopicCompleted = (subjectId: string, topicId: string) => {
    setSubjects((prev) =>
      prev.map((sub) => {
        if (sub.id !== subjectId) return sub;
        return {
          ...sub,
          topics: sub.topics.map((top) =>
            top.id === topicId ? { ...top, completed: !top.completed } : top
          )
        };
      })
    );
  };

  // === FLOATING COMPANION WIDGET STATES ===
  const [isWidgetOpen, setIsWidgetOpen] = useState(false);
  const [widgetTab, setWidgetTab] = useState<"notes" | "sectograph" | "syllabus" | "pace" | "countdown">("notes");
  
  // Quick Notes Text Scratchpad
  const [quickNotesText, setQuickNotesText] = useState<string>(() => {
    return localStorage.getItem("ai_study_quick_notes") || "";
  });
  
  // Quick Checklist Reminders
  const [quickChecklist, setQuickChecklist] = useState<Array<{ id: string; text: string; completed: boolean }>>(() => {
    const saved = localStorage.getItem("ai_study_quick_checklist");
    return saved ? JSON.parse(saved) : [
      { id: "1", text: "Memorize integration by parts formula", completed: false },
      { id: "2", text: "Complete Indus Valley map practice", completed: false },
      { id: "3", text: "Revise UPSC/SSC historical discoveries list", completed: false }
    ];
  });
  
  const [newTodoText, setNewTodoText] = useState("");

  // Live Sync with localStorage
  useEffect(() => {
    localStorage.setItem("ai_study_quick_notes", quickNotesText);
  }, [quickNotesText]);

  useEffect(() => {
    localStorage.setItem("ai_study_quick_checklist", JSON.stringify(quickChecklist));
  }, [quickChecklist]);

  // Checklist Actions
  const handleAddTodo = () => {
    if (!newTodoText.trim()) return;
    const newItem = {
      id: Date.now().toString(),
      text: newTodoText.trim(),
      completed: false
    };
    setQuickChecklist([...quickChecklist, newItem]);
    setNewTodoText("");
  };

  const handleToggleTodo = (id: string) => {
    setQuickChecklist(prev => prev.map(item => item.id === id ? { ...item, completed: !item.completed } : item));
  };

  const handleDeleteTodo = (id: string) => {
    setQuickChecklist(prev => prev.filter(item => item.id !== id));
  };

  // Preset Insert Templates
  const handleInsertTemplate = (type: "math" | "physics" | "general") => {
    let templateText = "";
    if (type === "math") {
      templateText = `\n--- 📐 Math Formulas ---\n• Quadratic: x = (-b ± √(b²-4ac)) / 2a\n• Euler's Identity: e^(iπ) + 1 = 0\n• Derivative of sin(x) = cos(x)\n• Derivative of ln(x) = 1/x\n• Euler's Polyhedron: V - E + F = 2\n`;
    } else if (type === "physics") {
      templateText = `\n--- ⚡ Physics Constants & Formulas ---\n• Speed of light (c) = 3 * 10^8 m/s\n• Einstein Mass-Energy: E = mc²\n• Newton's 2nd Law: F = ma\n• Schrödinger Eq: iℏ ∂/∂t Ψ = Ĥ Ψ\n• Gravity: F = G*(m1*m2)/r²\n`;
    } else {
      templateText = `\n--- 🗓️ Study Reminders Checklist ---\n[ ] Revise cheat sheets daily\n[ ] Study active recall questions twice\n[ ] Track timing dial slices carefully\n`;
    }
    setQuickNotesText(prev => prev + templateText);
  };

  // Dynamic states for Pace calculation inside floating widget
  const [simulatedChapters, setSimulatedChapters] = useState(overallPending.toString());
  const [simulatedDays, setSimulatedDays] = useState(daysRemaining > 0 ? daysRemaining.toString() : "30");
  const [simulatedPace, setSimulatedPace] = useState("");

  // Widget Permissions & Selection (localStorage persisted)
  const [enabledWidgets, setEnabledWidgets] = useState(() => {
    const saved = localStorage.getItem("ai_study_enabled_widgets");
    const defaults = {
      studyTimingDial: true,
      studyCountdown: true,
      coreMetrics: true,
      syllabusChecklist: true,
    };
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return { ...defaults, ...parsed };
      } catch (e) {}
    }
    return defaults;
  });

  // Custom ordering for widgets (localStorage persisted)
  const [widgetOrder, setWidgetOrder] = useState<string[]>(() => {
    const saved = localStorage.getItem("ai_study_widget_order");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const keys = ["studyTimingDial", "studyCountdown", "coreMetrics", "syllabusChecklist"];
          const combined = [...parsed].filter(k => keys.includes(k) && k !== "sectograph");
          keys.forEach(k => {
            if (!combined.includes(k)) combined.push(k);
          });
          return combined;
        }
      } catch (e) {}
    }
    return [
      "studyTimingDial",
      "studyCountdown",
      "coreMetrics",
      "syllabusChecklist"
    ];
  });

  useEffect(() => {
    localStorage.setItem("ai_study_widget_order", JSON.stringify(widgetOrder));
  }, [widgetOrder]);

  const handleMoveWidget = (index: number, direction: "up" | "down") => {
    const newOrder = [...widgetOrder];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newOrder.length) return;
    
    // Swap elements
    const temp = newOrder[index];
    newOrder[index] = newOrder[targetIndex];
    newOrder[targetIndex] = temp;
    setWidgetOrder(newOrder);
  };

  const [showWidgetConfig, setShowWidgetConfig] = useState(false);
  const [expandUpcoming, setExpandUpcoming] = useState(false);
  const [dashboardTaskOption, setDashboardTaskOption] = useState<"active" | "upcoming" | "both">("both");
  const touchStartY = React.useRef<number | null>(null);
  const pointerStartY = React.useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY.current === null) return;
    const diffY = touchStartY.current - e.touches[0].clientY;
    if (diffY > 30) {
      setExpandUpcoming(true);
      touchStartY.current = null;
    } else if (diffY < -30) {
      setExpandUpcoming(false);
      touchStartY.current = null;
    }
  };

  const handleTouchEnd = () => {
    touchStartY.current = null;
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    pointerStartY.current = e.clientY;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (pointerStartY.current === null) return;
    const diffY = pointerStartY.current - e.clientY;
    if (diffY > 30) {
      setExpandUpcoming(true);
      pointerStartY.current = null;
    } else if (diffY < -30) {
      setExpandUpcoming(false);
      pointerStartY.current = null;
    }
  };

  const handlePointerUp = () => {
    pointerStartY.current = null;
  };

  // Days left for next unit exam
  const [dayUnitExam, setDayUnitExam] = useState<number>(() => {
    const saved = localStorage.getItem("ai_study_day_unit_exam");
    return saved ? parseInt(saved) : 7;
  });

  useEffect(() => {
    localStorage.setItem("ai_study_enabled_widgets", JSON.stringify(enabledWidgets));
  }, [enabledWidgets]);

  useEffect(() => {
    localStorage.setItem("ai_study_day_unit_exam", dayUnitExam.toString());
  }, [dayUnitExam]);

  useEffect(() => {
    setSimulatedChapters(overallPending.toString());
  }, [overallPending]);

  useEffect(() => {
    const ch = parseFloat(simulatedChapters) || 0;
    const d = parseFloat(simulatedDays) || 1;
    setSimulatedPace(d > 0 ? (ch / d).toFixed(2) : "0.00");
  }, [simulatedChapters, simulatedDays]);

  return (
    <div className="space-y-6 w-full max-w-7xl mx-auto px-1 sm:px-4">
      {/* Top Sub-view Navigation Switcher */}
      <div className={`flex items-center justify-between gap-3 p-2 rounded-2xl border shadow-sm flex-wrap ${
        config.themeMode === "light" ? "bg-white border-slate-200" : "bg-[#161B22] border-slate-800"
      }`}>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDashboardSubView("overview")}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
              dashboardSubView === "overview"
                ? "bg-indigo-600 text-white shadow-md scale-105"
                : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard Overview</span>
          </button>

          <button
            type="button"
            onClick={() => setDashboardSubView("analytics")}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
              dashboardSubView === "analytics"
                ? "bg-indigo-600 text-white shadow-md scale-105"
                : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <BarChart3 className="w-4 h-4 text-emerald-400" />
            <span>Task Analytics &amp; Peak Productivity</span>
            <span className="text-[9px] bg-emerald-500 text-slate-950 font-black px-2 py-0.5 rounded-full uppercase tracking-wider animate-pulse">
              NEW
            </span>
          </button>
        </div>

        <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 hidden sm:flex items-center gap-1.5 px-3">
          <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
          <span>Productivity Suggestions Active</span>
        </div>
      </div>

      {dashboardSubView === "analytics" ? (
        <TaskAnalyticsView
          tasks={tasks}
          studyRecords={studyRecords}
          solvedSessions={solvedSessions}
          config={config}
          onNavigateToScheduler={() => onOpenTab && onOpenTab("scheduler")}
          onNavigateToTimer={() => onOpenTab && onOpenTab("timer")}
        />
      ) : (
        <>
      {/* Main Bento Grid Row 1: Sectograph & Stats Sub-grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
        
        {/* SECTOGRAPH TIMING DIAL - Oceanic Cyan & Sapphire Dual-Tone */}
        <div 
          style={{ 
            background: "#081326",
            backgroundImage: "radial-gradient(circle at 10% 15%, rgba(6, 182, 212, 0.22) 0%, transparent 55%), radial-gradient(circle at 90% 85%, rgba(37, 99, 235, 0.22) 0%, transparent 55%), linear-gradient(180deg, #0d1e3d 0%, #081326 100%)",
            borderColor: "#0284c7",
            boxShadow: "0 10px 30px -10px rgba(6, 182, 212, 0.4), 0 4px 18px -4px rgba(37, 99, 235, 0.3)"
          }}
          className={`md:col-span-5 border border-t-4 rounded-[2rem] p-6 flex flex-col justify-between shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${
          config.themeMode === "light"
            ? "border-slate-200 border-t-cyan-500 text-slate-900 shadow-slate-100/80"
            : "border-slate-800 border-t-cyan-400 text-white shadow-black/40"
        }`}>
          <div 
            style={{ 
              background: "linear-gradient(135deg, rgba(6, 182, 212, 0.20) 0%, rgba(37, 99, 235, 0.15) 100%)", 
              border: "1px solid rgba(6, 182, 212, 0.4)",
              boxShadow: "0 0 15px rgba(6, 182, 212, 0.15)"
            }} 
            className="w-full flex items-center justify-between pb-3 p-2.5 rounded-2xl"
          >
            <h3 className="font-extrabold text-xs uppercase tracking-widest flex items-center gap-2">
              <span 
                style={{ 
                  background: "linear-gradient(135deg, #06b6d4, #3b82f6)",
                  boxShadow: "0 0 10px #06b6d4" 
                }} 
                className="w-3 h-3 rounded-full shrink-0 animate-pulse" 
              />
              <span 
                className="font-black tracking-wider"
                style={{
                  backgroundImage: "linear-gradient(135deg, #ffffff 60%, #38bdf8 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent"
                }}
              >
                SECTOGRAPH TIMING DIAL
              </span>
            </h3>
            <span 
              style={{ 
                background: "linear-gradient(135deg, #06b6d4, #2563eb)", 
                color: "#ffffff",
                boxShadow: "0 0 10px rgba(6, 182, 212, 0.5)"
              }} 
              className="text-[10px] font-black px-2.5 py-0.5 rounded-full border border-white/20 tracking-widest uppercase animate-pulse"
            >
              LIVE
            </span>
          </div>

          <div className="w-full flex justify-center items-center py-4 relative my-auto">
            <Sectograph
              tasks={tasks}
              selectedDate={selectedDate}
              viewMode={configSectographView}
              themeMode={config.themeMode}
            />
          </div>

          <div className="flex flex-col items-center gap-4 mt-2">
            {/* View Mode Buttons Selector inside a pill shape */}
            <div 
              style={{ 
                background: "linear-gradient(135deg, rgba(15, 23, 42, 0.95), rgba(8, 19, 38, 0.95))",
                borderColor: "rgba(6, 182, 212, 0.4)",
                boxShadow: "0 4px 14px rgba(6, 182, 212, 0.2)"
              }} 
              className="flex p-1.5 rounded-full border gap-1.5 shadow-md"
            >
              {(["6H", "12H", "24H"] as const).map((vMode) => {
                const isSelected = configSectographView === vMode;
                let btnStyle: React.CSSProperties = { color: "#94a3b8", backgroundColor: "transparent" };
                if (isSelected) {
                  btnStyle = { 
                    background: "linear-gradient(135deg, #06b6d4, #2563eb)", 
                    color: "#ffffff",
                    boxShadow: "0 0 12px rgba(6, 182, 212, 0.6)"
                  };
                }
                return (
                  <button
                    key={`sectograph-view-${vMode}`}
                    onClick={() => setConfigSectographView(vMode)}
                    style={btnStyle}
                    className={`text-[10px] font-black py-1 px-4 rounded-full transition-all cursor-pointer ${
                      isSelected
                        ? "shadow-md ring-1 ring-cyan-300 scale-105"
                        : "hover:text-white hover:bg-slate-800/60"
                    }`}
                  >
                    {vMode}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* BENTO STATS & ACTIVE / UPCOMING TASKS CONTAINER */}
        <div className="md:col-span-7 flex flex-col justify-between gap-6">
          
          {/* STUDY TASKS ROADMAP - Neon Violet & Magenta Dual-Tone */}
          <div 
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            style={{ 
              background: "#190a2a",
              backgroundImage: "radial-gradient(circle at 10% 15%, rgba(139, 92, 246, 0.22) 0%, transparent 55%), radial-gradient(circle at 90% 85%, rgba(236, 72, 153, 0.22) 0%, transparent 55%), linear-gradient(180deg, #260f3d 0%, #190a2a 100%)",
              borderColor: "#a855f7",
              boxShadow: "0 10px 30px -10px rgba(139, 92, 246, 0.4), 0 4px 18px -4px rgba(236, 72, 153, 0.3)"
            }} 
            className={`border border-t-4 rounded-[1.75rem] p-4 sm:p-5 flex flex-col justify-between shadow-md transition-all duration-300 ${
              config.themeMode === "light"
                ? "border-t-purple-600 text-slate-900 shadow-purple-100/80"
                : "border-t-purple-400 text-white shadow-black/40"
            }`}
          >
            {/* Header with Single Option Selector Buttons */}
            <div 
              style={{
                background: "linear-gradient(135deg, rgba(139, 92, 246, 0.18) 0%, rgba(236, 72, 153, 0.12) 100%)",
                border: "1px solid rgba(168, 85, 247, 0.35)",
                boxShadow: "0 0 15px rgba(139, 92, 246, 0.15)"
              }}
              className="flex items-center justify-between gap-2 flex-wrap pb-3 p-2.5 rounded-2xl"
            >
              <div className="flex items-center gap-2.5">
                <div 
                  style={{ 
                    background: "linear-gradient(135deg, #8b5cf6, #ec4899)",
                    boxShadow: "0 0 12px rgba(139, 92, 246, 0.5)"
                  }} 
                  className="p-2 text-white rounded-full shrink-0 border border-white/20"
                >
                  <Zap className="w-4 h-4 fill-white animate-bounce" />
                </div>
                <div>
                  <span 
                    className="text-[11px] font-black uppercase tracking-widest block"
                    style={{
                      backgroundImage: "linear-gradient(135deg, #ffffff 60%, #f472b6 100%)",
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent"
                    }}
                  >
                    STUDY TASKS ROADMAP
                  </span>
                  <span className="text-[9px] font-bold text-pink-300/80">
                    Active &amp; Upcoming schedule
                  </span>
                </div>
              </div>

              {/* Option Switcher: Active / Upcoming / Both */}
              <div 
                style={{
                  background: "linear-gradient(135deg, rgba(15, 23, 42, 0.9), rgba(27, 10, 42, 0.9))",
                  borderColor: "rgba(168, 85, 247, 0.4)"
                }}
                className="flex items-center p-1 rounded-xl border gap-1 shadow-md"
              >
                <button
                  onClick={() => setDashboardTaskOption("active")}
                  style={dashboardTaskOption === "active" ? {
                    background: "linear-gradient(135deg, #8b5cf6, #ec4899)",
                    boxShadow: "0 0 10px rgba(139, 92, 246, 0.6)"
                  } : undefined}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                    dashboardTaskOption === "active"
                      ? "text-white shadow-xs scale-105 border border-white/20"
                      : "text-purple-300 hover:text-white hover:bg-purple-950/60"
                  }`}
                >
                  ⚡ Active
                </button>
                <button
                  onClick={() => setDashboardTaskOption("upcoming")}
                  style={dashboardTaskOption === "upcoming" ? {
                    background: "linear-gradient(135deg, #8b5cf6, #ec4899)",
                    boxShadow: "0 0 10px rgba(139, 92, 246, 0.6)"
                  } : undefined}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                    dashboardTaskOption === "upcoming"
                      ? "text-white shadow-xs scale-105 border border-white/20"
                      : "text-purple-300 hover:text-white hover:bg-purple-950/60"
                  }`}
                >
                  📅 Upcoming ({upcomingTasksFiltered.length})
                </button>
                <button
                  onClick={() => setDashboardTaskOption("both")}
                  style={dashboardTaskOption === "both" ? {
                    background: "linear-gradient(135deg, #8b5cf6, #ec4899)",
                    boxShadow: "0 0 10px rgba(139, 92, 246, 0.6)"
                  } : undefined}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                    dashboardTaskOption === "both"
                      ? "text-white shadow-xs scale-105 border border-white/20"
                      : "text-purple-300 hover:text-white hover:bg-purple-950/60"
                  }`}
                >
                  👁️ Both
                </button>
              </div>
            </div>

            {/* Content Area Based on Selected Single Option */}
            <div className="mt-3 space-y-3">
              {/* Active Task Section */}
              {(dashboardTaskOption === "active" || dashboardTaskOption === "both") && (
                <div className={`p-3 rounded-2xl border transition-all ${
                  config.themeMode === "dark" 
                    ? "bg-indigo-950/60 border-indigo-800/80 text-white" 
                    : "bg-white/80 border-indigo-200/80 text-slate-900"
                }`}>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[9px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" /> Current Active Session:
                    </span>
                    {currentTask && (
                      <span className="text-[9px] font-mono font-black text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded border border-rose-200 dark:border-rose-900">
                        {formatTimeRangeTo12Hour(currentTask.startTime, currentTask.endTime, currentTask.allDay)}
                      </span>
                    )}
                  </div>

                  <h4 className="text-sm sm:text-base font-black truncate uppercase tracking-tight flex items-center gap-2">
                    {currentTask ? (
                      <span className="bg-indigo-100 dark:bg-indigo-900/80 text-indigo-950 dark:text-indigo-100 px-2.5 py-1 rounded-lg border border-indigo-300 dark:border-indigo-700 font-extrabold">
                        {currentTask.title}
                      </span>
                    ) : (
                      <span className="italic font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700">
                        Free Hour - No Active Study Block
                      </span>
                    )}
                  </h4>
                </div>
              )}

              {/* Upcoming Tasks Section */}
              {(dashboardTaskOption === "upcoming" || dashboardTaskOption === "both") && (
                <div className={`p-3 rounded-2xl border transition-all ${
                  config.themeMode === "dark" 
                    ? "bg-purple-950/40 border-purple-900/60 text-white" 
                    : "bg-purple-50/70 border-purple-200/80 text-slate-900"
                }`}>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[9px] font-black uppercase tracking-widest text-purple-700 dark:text-purple-300 flex items-center gap-1">
                      ⚡ Upcoming Tasks:
                    </span>
                    <span className="text-[9px] font-black text-purple-600 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/60 px-2 py-0.5 rounded-full border border-purple-200 dark:border-purple-800">
                      {upcomingTasksFiltered.length} Scheduled
                    </span>
                  </div>

                  <div className={`space-y-2 ${expandUpcoming ? "max-h-[160px] overflow-y-auto pr-1 scrollbar-thin" : ""}`}>
                    {(expandUpcoming ? upcomingTasksFiltered : upcomingTasksFiltered.slice(0, 2)).map((task, idx) => {
                      const countdownInfo = getCountdownToStart(task.startTime, currentTime);
                      return (
                        <div 
                          key={`tab-upcoming-${task.id}`} 
                          className="flex items-center justify-between text-xs py-1.5 px-2 rounded-xl bg-white/60 dark:bg-slate-900/60 border border-purple-100 dark:border-purple-900/40 min-w-0 w-full gap-2 shadow-2xs"
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span className="w-2.5 h-2.5 rounded-full shrink-0 animate-pulse" style={{ backgroundColor: task.color || "#10B981" }} />
                            <div className="flex items-center gap-1.5 min-w-0 flex-1 whitespace-nowrap overflow-hidden text-ellipsis">
                              <span className="text-[10px] font-black font-mono text-purple-900 dark:text-purple-200 shrink-0">
                                [{formatTimeRangeTo12Hour(task.startTime, task.endTime, task.allDay)}]
                              </span>
                              <span className="font-extrabold truncate text-[11px] flex-1 text-slate-900 dark:text-slate-100">
                                {task.title}
                              </span>
                            </div>
                          </div>
                          {countdownInfo && (
                            <span 
                              style={{
                                color: countdownInfo.isOneHourOrMore ? "#00e676" : "#ff4d4d",
                                backgroundColor: countdownInfo.isOneHourOrMore ? "#003314" : "#380000",
                                borderColor: countdownInfo.isOneHourOrMore ? "#00e676" : "#ff4d4d"
                              }}
                              className="text-[9px] font-black px-2 py-0.5 rounded-md shrink-0 font-mono border shadow-2xs"
                            >
                              {countdownInfo.text}
                            </span>
                          )}
                        </div>
                      );
                    })}
                    {upcomingTasksFiltered.length === 0 && (
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-extrabold italic text-center py-2">
                        No upcoming study tasks scheduled in next 12 hours
                      </div>
                    )}
                  </div>

                  {upcomingTasksFiltered.length > 2 && (
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpandUpcoming(!expandUpcoming);
                      }}
                      className="mt-2 text-center text-[9px] font-black text-purple-700 dark:text-purple-300 bg-purple-500/10 hover:bg-purple-500/20 py-1 px-3 rounded-full cursor-pointer flex items-center justify-center gap-1 transition-all w-full"
                    >
                      {expandUpcoming ? (
                        <>
                          <ChevronDown className="w-3.5 h-3.5 animate-bounce" /> COLLAPSE UPCOMING LIST
                        </>
                      ) : (
                        <>
                          <ChevronUp className="w-3.5 h-3.5 animate-bounce" /> VIEW ALL ({upcomingTasksFiltered.length}) UPCOMING TASKS
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-4 md:gap-6 w-full">

            {/* Card: DAILY STREAK */}
            <div 
              style={{ 
                backgroundColor: config.themeMode === "dark" ? "#28170c" : "#ffeedb",
                borderColor: config.themeMode === "dark" ? "#f59e0b" : "#f59e0b"
              }}
              className={`border border-t-4 rounded-2xl sm:rounded-[1.75rem] p-2.5 sm:p-4 md:p-5 flex flex-col justify-between shadow-md transition-all duration-300 min-h-[130px] sm:min-h-[155px] hover:-translate-y-0.5 hover:shadow-lg ${
                config.themeMode === "light"
                  ? "border-slate-200 border-t-amber-600 text-slate-900 shadow-slate-100/80"
                  : "border-slate-800 border-t-amber-500 text-white shadow-black/40"
              }`}
            >
              <div className="flex items-center justify-between gap-1 flex-wrap sm:flex-nowrap">
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  <div style={{ backgroundColor: "#ff5500" }} className="p-1 sm:p-2 text-white rounded-full shrink-0">
                    <Flame className="w-3 h-3 sm:w-4 sm:h-4 text-white fill-white animate-bounce" />
                  </div>
                  <span className="text-[8px] sm:text-[10px] font-black uppercase tracking-widest truncate text-amber-900 dark:text-amber-200">
                    DAILY STREAK
                  </span>
                </div>
                {streakInfo.isStudiedToday ? (
                  <span className="text-[8px] sm:text-[9px] font-black px-1.5 sm:px-2 py-0.5 rounded-full uppercase tracking-wider bg-emerald-600 text-white shadow-2xs shrink-0 animate-pulse">
                    Active 🔥
                  </span>
                ) : streakInfo.streak > 0 ? (
                  <span className="text-[8px] sm:text-[9px] font-black px-1.5 sm:px-2 py-0.5 rounded-full uppercase tracking-wider bg-amber-500 text-white shadow-2xs shrink-0">
                    Pending
                  </span>
                ) : (
                  <span className="text-[8px] sm:text-[9px] font-black px-1.5 sm:px-2 py-0.5 rounded-full uppercase tracking-wider bg-slate-500 text-white shadow-2xs shrink-0">
                    Start
                  </span>
                )}
              </div>
              <div className="mt-1.5 sm:mt-2.5 my-auto">
                <h4 className="text-base sm:text-2xl md:text-3xl font-black font-mono tracking-tight flex items-baseline gap-1 leading-none text-amber-600 dark:text-amber-400">
                  <span>🔥 {streakInfo.streak}</span>
                  <span className="text-[10px] sm:text-xs uppercase font-extrabold tracking-wider">{streakInfo.streak === 1 ? "Day" : "Days"}</span>
                </h4>
                <p className="text-[8px] sm:text-[10px] font-black mt-1 sm:mt-1.5 leading-tight truncate text-amber-800 dark:text-amber-300">
                  {streakInfo.isStudiedToday 
                    ? "Completed Today! 🎉" 
                    : streakInfo.streak > 0 
                    ? "Study today!" 
                    : "Complete a session!"}
                </p>
              </div>
            </div>

            {/* Card 3: TOTAL STUDY HOUR */}
            <div 
              style={{ 
                backgroundColor: config.themeMode === "dark" ? "#131e3a" : "#dbe2ff",
                borderColor: config.themeMode === "dark" ? "#3b82f6" : "#3b82f6"
              }}
              className={`border border-t-4 rounded-2xl sm:rounded-[1.75rem] p-2.5 sm:p-4 md:p-5 flex flex-col justify-between shadow-md transition-all duration-300 min-h-[130px] sm:min-h-[155px] hover:-translate-y-0.5 hover:shadow-lg ${
                config.themeMode === "light"
                  ? "border-slate-200 border-t-blue-600 text-slate-900 shadow-slate-100/80"
                  : "border-slate-800 border-t-blue-500 text-white shadow-black/40"
              }`}
            >
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <div style={{ backgroundColor: "#002ec5" }} className="p-1 sm:p-2 text-white rounded-full shrink-0">
                  <Clock className="w-3 h-3 sm:w-4 sm:h-4 text-white" />
                </div>
                <span className="text-[8px] sm:text-[10px] font-black uppercase tracking-widest truncate text-blue-900 dark:text-blue-200">
                  TOTAL STUDY HOUR
                </span>
              </div>
              <div className="mt-1.5 sm:mt-2.5 my-auto">
                <h4 className="text-base sm:text-2xl md:text-3xl font-black text-blue-700 dark:text-blue-400 font-mono tracking-tight leading-none truncate">
                  {getTotalRecordedTimeStr()}
                </h4>
                <p className="text-[8px] sm:text-[10px] font-black mt-1 sm:mt-1.5 leading-tight truncate text-blue-800 dark:text-blue-300">
                  Stopwatch &amp; Timer total
                </p>
              </div>
            </div>

            {/* Card 4: TARGET PACE */}
            <div 
              style={{ 
                backgroundColor: config.themeMode === "dark" ? "#28170e" : "#fbf4e9",
                borderColor: config.themeMode === "dark" ? "#ea580c" : "#f97316"
              }}
              className={`border border-t-4 rounded-2xl sm:rounded-[1.75rem] p-2.5 sm:p-4 md:p-5 flex flex-col justify-between shadow-md transition-all duration-300 min-h-[130px] sm:min-h-[155px] hover:-translate-y-0.5 hover:shadow-lg ${
                config.themeMode === "light"
                  ? "border-slate-200 border-t-orange-600 text-slate-900 shadow-slate-100/80"
                  : "border-slate-800 border-t-orange-500 text-white shadow-black/40"
              }`}
            >
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <div style={{ backgroundColor: "#c75a11" }} className="p-1 sm:p-2 text-white rounded-full shrink-0">
                  <TrendingUp className="w-3 h-3 sm:w-4 sm:h-4 text-white" />
                </div>
                <span className="text-[8px] sm:text-[10px] font-black uppercase tracking-widest truncate text-orange-900 dark:text-orange-200">
                  TARGET PACE
                </span>
              </div>
              <div className="mt-1.5 sm:mt-2.5 my-auto">
                <h4 className="text-base sm:text-2xl md:text-3xl font-black font-mono tracking-tight flex items-baseline gap-1 leading-none text-orange-600 dark:text-orange-400">
                  <span>{topicsPerDayPace}</span>
                  <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-orange-700 dark:text-orange-300">/ Day</span>
                </h4>
                <p className="text-[8px] sm:text-[10px] font-black mt-1 sm:mt-1.5 leading-tight truncate text-amber-800 dark:text-amber-300">
                  <span className="font-black">{overallPending}</span> topics left
                </p>
              </div>
            </div>

          </div>

          {/* Bottom Total Scheduled Study Time Info Line */}
          <div 
            style={{ backgroundColor: config.themeMode === "dark" ? "#1e293b" : "#d4d4d4" }}
            className="flex items-center justify-between p-4.5 rounded-2xl border text-xs font-black shadow-xs border-slate-700 dark:border-slate-800 text-white"
          >
            <span 
              className="tracking-wide uppercase text-[10px] font-extrabold px-3 py-1 rounded-lg bg-amber-100 dark:bg-amber-950 text-blue-900 dark:text-amber-200 border-2 border-amber-500"
            >
              TOTAL SCHEDULED STUDY TIME
            </span>
            <span className="font-black font-mono text-sm leading-none px-3 py-1 rounded-lg border text-pink-600 dark:text-pink-300 bg-slate-200 dark:bg-slate-900 border-pink-500">
              {totalHoursStr} Hours ({todaysTasks.length} Blocks)
            </span>
          </div>

          {/* Achievements & Level Showcase Banner Card */}
          <div 
            onClick={() => onOpenTab && onOpenTab("achievements")}
            className="flex flex-col sm:flex-row items-center justify-between p-4 sm:p-5 rounded-2xl border-2 text-xs font-black shadow-md border-amber-400 dark:border-amber-600/80 bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-indigo-500/15 cursor-pointer hover:scale-[1.01] transition-all duration-200 gap-3 group"
          >
            <div className="flex items-center gap-3.5 w-full sm:w-auto">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 flex items-center justify-center shrink-0 shadow-md group-hover:scale-110 transition-transform">
                <Trophy className="w-6 h-6 fill-slate-950 animate-bounce" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-500/30">
                    LEVEL {dashUserLevel.level} • {dashUserLevel.title}
                  </span>
                  <span className="bg-amber-500 text-slate-950 text-[9px] font-black px-2 py-0.5 rounded-full shadow-2xs">
                    +{dashTotalXp} XP
                  </span>
                </div>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>{dashUnlockedBadges.length} Achievements Unlocked</span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">({ACHIEVEMENTS.length} Available Badges)</span>
                </h4>
              </div>
            </div>

            <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end text-indigo-700 dark:text-indigo-300 font-black text-xs group-hover:translate-x-1 transition-transform">
              <span>View Badges &amp; Hall of Fame</span>
              <ChevronRight className="w-4 h-4" />
            </div>
          </div>

          {/* Task Analytics & Peak Productivity Insight Summary Card */}
          <div 
            onClick={() => setDashboardSubView("analytics")}
            className="flex flex-col sm:flex-row items-center justify-between p-4 sm:p-5 rounded-2xl border-2 text-xs font-black shadow-md border-indigo-500/80 bg-gradient-to-r from-indigo-900/50 via-purple-900/40 to-emerald-900/40 cursor-pointer hover:scale-[1.01] transition-all duration-200 gap-3 group text-white"
          >
            <div className="flex items-center gap-3.5 w-full sm:w-auto">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shrink-0 shadow-md group-hover:scale-110 transition-transform">
                <BarChart3 className="w-6 h-6 animate-pulse" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300 bg-emerald-500/20 px-2 py-0.5 rounded-full border border-emerald-500/30">
                    Productivity Insights Ready
                  </span>
                  <span className="bg-indigo-500 text-white text-[9px] font-black px-2 py-0.5 rounded-full shadow-2xs">
                    24H Peak Analysis
                  </span>
                </div>
                <h4 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                  <span>Task Analytics &amp; Peak Productivity Suggestions</span>
                </h4>
                <p className="text-[10px] text-slate-300 font-medium">
                  Analyze past task completions &amp; focus timer sessions to optimize your daily study schedule!
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end text-emerald-300 font-black text-xs group-hover:translate-x-1 transition-transform">
              <span>View Full Analytics Charts &amp; Suggestions</span>
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
        </div>

      </div>

      {/* Main Bento Grid Row 2: Target Exam Countdown & Syllabus Checklist */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
        
        {/* TARGET EXAM COUNTDOWN */}
        <div 
          style={{ backgroundColor: config.themeMode === "dark" ? "#2a1618" : "#ffe5e5" }}
          className={`md:col-span-5 border rounded-[2rem] p-6 space-y-5 shadow-md flex flex-col justify-between transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${
            config.themeMode === "light"
              ? "border-slate-200 shadow-slate-100/80"
              : "border-slate-800 shadow-black/40"
          }`}
        >
          <div className="flex flex-col sm:flex-row justify-between sm:items-center border-b border-slate-100 dark:border-slate-800/60 pb-3 gap-2 shrink-0">
            <div>
              <h3 className="font-extrabold text-xs flex items-center gap-1.5 uppercase tracking-widest text-red-500">
                <Calendar className="w-4 h-4 text-red-500 shrink-0" /> 
                <span className="font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-rose-500 to-orange-500 dark:from-red-400 dark:via-rose-400 dark:to-orange-400">
                  TARGET EXAM COUNTDOWN
                </span>
              </h3>
              <p className="text-[10px] font-bold mt-1 font-mono text-slate-900 dark:text-slate-200">
                Exam Date: <span className="font-black text-slate-900 dark:text-slate-100">{new Date(`${targetExamDate}T${targetExamTime}`).toLocaleDateString("en-US", { weekday: "short", year: "numeric", month: "short", day: "numeric" })}</span> at <span className="font-black text-slate-900 dark:text-slate-100">{targetExamTime}</span>
              </p>
            </div>
            <div className="flex items-center gap-1 bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 border border-red-200/50 dark:border-red-950/40 rounded-xl px-3 py-1.5 text-[10px] font-black uppercase self-start sm:self-auto shadow-xs">
              <span className="animate-pulse">🔥 {overallPercent}% Prepared</span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2.5 sm:gap-3.5 my-auto">
            {[
              { label: "DAYS", value: timeLeft.days, color: "text-red-600 dark:text-red-400", boxStyle: { backgroundColor: config.themeMode === "dark" ? "#1a0e10" : "#ffffff" }, labelStyle: { color: "#ff0004" }, valStyle: { color: "#ff000b" } },
              { label: "HOURS", value: timeLeft.hours, color: "text-indigo-600 dark:text-indigo-400", boxStyle: { backgroundColor: config.themeMode === "dark" ? "#1a0e10" : "#ffffff" }, labelStyle: { color: "#0014ff" }, valStyle: { color: "#0014ff" } },
              { label: "MINUTES", value: timeLeft.minutes, color: "text-amber-600 dark:text-amber-400", boxStyle: { backgroundColor: config.themeMode === "dark" ? "#1a0e10" : "#ffffff" }, labelStyle: { color: "#ff8c00" }, valStyle: { color: "#ff8c00" } },
              { label: "SECONDS", value: timeLeft.seconds, color: "text-emerald-600 dark:text-emerald-400", boxStyle: { backgroundColor: config.themeMode === "dark" ? "#1a0e10" : "#ffffff" }, labelStyle: { color: "#00ff85" }, valStyle: { color: "#00ff5e" } }
            ].map((item) => (
              <div 
                key={`countdown-box-${item.label}`} 
                style={item.boxStyle}
                className="border p-3.5 rounded-2xl flex flex-col items-center justify-center text-center shadow-xs transition-colors border-slate-700 dark:border-slate-800"
              >
                <span style={item.valStyle} className="text-2xl sm:text-3xl font-black font-mono tracking-wider">
                  {String(item.value).padStart(2, "0")}
                </span>
                <span style={item.labelStyle} className="text-[8px] uppercase font-black tracking-widest mt-1.5">
                  {item.label}
                </span>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800/60 pt-4 space-y-2.5 shrink-0">
            <div className="flex justify-between items-center text-xs">
              <span className="font-extrabold flex items-center gap-2 text-black dark:text-white">
                <Award className="w-4.5 h-4.5 text-emerald-500 shrink-0" />
                <span className="font-black uppercase tracking-wider text-[10px] text-transparent bg-clip-text bg-gradient-to-r from-pink-600 via-red-500 to-orange-500 dark:from-pink-400 dark:via-red-400 dark:to-orange-400">
                  Syllabus Coverage
                </span>
              </span>
              <span 
                className="font-black font-mono text-xs px-2 py-0.5 rounded-md border shadow-xs transition-all duration-355"
                style={{
                  color: config.themeMode === "light" ? `hsl(${overallPercent * 1.25}, 85%, 40%)` : `hsl(${overallPercent * 1.25}, 85%, 60%)`,
                  borderColor: config.themeMode === "light" ? `hsl(${overallPercent * 1.25}, 80%, 88%)` : `hsl(${overallPercent * 1.25}, 60%, 25%)`,
                  backgroundColor: config.themeMode === "light" ? `hsl(${overallPercent * 1.25}, 85%, 96%)` : `hsl(${overallPercent * 1.25}, 40%, 12%)`
                }}
              >
                {overallPercent}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-900 rounded-full overflow-hidden border border-slate-200/40 dark:border-slate-950">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ 
                  width: `${overallPercent}%`,
                  backgroundColor: `hsl(${overallPercent * 1.25}, 85%, 45%)`
                }}
              />
            </div>
            <p className="text-[10px] font-bold leading-relaxed text-slate-800 dark:text-slate-200">
              Completed <strong className="text-red-600 dark:text-red-400 font-extrabold">{overallCompleted}</strong> out of <strong className="text-indigo-600 dark:text-indigo-400 font-extrabold">{overallTotal}</strong> topics in your curriculum. Keep moving forward to reach your target master goal!
            </p>
          </div>
        </div>

        {/* SYLLABUS PROGRESS CHECKLIST */}
        <div 
          style={{ backgroundColor: config.themeMode === "dark" ? "#0a261a" : "#e5f8f0" }}
          className={`md:col-span-7 border rounded-[2rem] p-6 space-y-4 shadow-md flex flex-col justify-between transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${
            config.themeMode === "light"
              ? "border-slate-200 text-black shadow-slate-100/80"
              : "border-slate-800 text-white shadow-black/40"
          }`}
        >
          <div className="border-b border-slate-100 dark:border-slate-800/60 pb-3 flex items-center justify-between shrink-0">
            <h3 className="font-extrabold text-xs flex items-center gap-1.5 uppercase tracking-widest text-black dark:text-white">
              <CheckSquare className="text-emerald-500 w-4.5 h-4.5 shrink-0" /> 
              <span className="font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-teal-500 to-cyan-500 dark:from-emerald-400 dark:via-teal-400 dark:to-cyan-400">
                SYLLABUS PROGRESS CHECKLIST
              </span>
            </h3>
            <span style={{ color: "#01c084", backgroundColor: "#cffeef" }} className="text-[9px] font-black py-1 px-2.5 rounded-lg uppercase border border-emerald-100 shadow-xs">
              Progress
            </span>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[300px] pr-1.5 scrollbar-thin flex-1 my-auto">
            {subjects.length === 0 ? (
              <div className={`text-center py-8 text-black dark:text-slate-300 text-[11px] font-black leading-relaxed border border-dashed rounded-2xl p-4 ${
                config.themeMode === "light" ? "bg-slate-50 border-slate-200" : "bg-[#1F2937]/30 border-slate-800"
              }`}>
                No subjects in syllabus. <br />
                Go to the <span className="text-indigo-600 dark:text-indigo-400 font-black underline cursor-pointer">Syllabus Manager</span> tab to add your subjects!
              </div>
            ) : (
              subjects.map((sub, idx) => {
                const totalTopics = sub.topics.length;
                const completedTopics = sub.topics.filter(
                  (t) => t.completed || (t.subtopics && t.subtopics.length > 0 && t.subtopics.every((st) => st.completed))
                ).length;
                const topicPercent = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

                let totalTasks = 0;
                let completedTasks = 0;
                sub.topics.forEach((t) => {
                  if (t.subtopics && t.subtopics.length > 0) {
                    t.subtopics.forEach((st) => {
                      totalTasks++;
                      if (st.completed) completedTasks++;
                    });
                  } else {
                    totalTasks++;
                    if (t.completed) completedTasks++;
                  }
                });
                const taskPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
                const isOpen = expandedSubjectId === sub.id;

                const subHex = sub.color || "#6366f1";
                let rowStyle: React.CSSProperties = { 
                  backgroundColor: config.themeMode === "dark" ? `${subHex}12` : `${subHex}0A`,
                  borderColor: `${subHex}30`
                };
                let headerStyle: React.CSSProperties = { 
                  backgroundColor: `${subHex}22`,
                  borderBottom: `2.5px solid ${subHex}`
                };

                return (
                  <div 
                    key={`checklist-sub-${sub.id}`} 
                    style={rowStyle}
                    className="rounded-xl overflow-hidden shadow-xs border transition-colors hover:border-slate-300 dark:hover:border-slate-700"
                  >
                    <div
                      onClick={() => setExpandedSubjectId(isOpen ? null : sub.id)}
                      style={headerStyle}
                      className="p-3 flex items-center justify-between gap-3 cursor-pointer transition-all duration-150"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                         {/* Left dot with set subject color */}
                         <span style={{ backgroundColor: subHex }} className="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs ring-2 ring-white/80" />
                         {/* Subject title badge matching selected subject color */}
                         <span 
                           style={{ 
                             backgroundColor: subHex, 
                             color: getContrastTextColor(subHex),
                             border: `1.5px solid ${subHex}` 
                           }}
                           className="font-black text-xs truncate uppercase tracking-tight px-2.5 py-1 rounded-lg shadow-2xs"
                         >
                           {sub.name}
                         </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span style={{ color: sub.color, backgroundColor: "#ffffff" }} className="text-[10px] font-black font-mono px-2 py-0.5 rounded-md border border-slate-200 shadow-2xs" title="Topics Completion Percentage">
                          Topics: {topicPercent}%
                        </span>
                        <span style={{ color: "#000000", backgroundColor: "#ffffff" }} className="text-[10px] font-black font-mono px-2 py-0.5 rounded-md border border-slate-200 shadow-2xs" title="Tasks Completion Percentage">
                          Tasks: {taskPercent}%
                        </span>
                        <ChevronRight className={`w-3.5 h-3.5 transition-transform text-slate-700 ${isOpen ? "rotate-90" : ""}`} />
                      </div>
                    </div>

                    {/* Visual Progress Bar Section */}
                    <div className="px-3 py-2 bg-white/80 dark:bg-slate-900/80 border-t border-b border-slate-200/80 dark:border-slate-800 space-y-2">
                      {/* Topics Progress */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] font-black">
                          <span className="text-slate-700 dark:text-slate-200 flex items-center gap-1.5 truncate">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: sub.color }} />
                            Topics Progress: <strong className="text-black dark:text-white font-extrabold">{completedTopics} / {totalTopics}</strong> topics completed
                          </span>
                          <span 
                            className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider shrink-0 shadow-2xs border"
                            style={{
                              backgroundColor: `${sub.color}18`,
                              color: sub.color,
                              borderColor: `${sub.color}35`
                            }}
                          >
                            {topicPercent === 100 ? "Topics Done 🎉" : `Topics: ${topicPercent}%`}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-200/90 dark:bg-slate-800 rounded-full overflow-hidden p-0.5 border border-slate-300/60 dark:border-slate-700/60 shadow-inner">
                          <div
                            className="h-full rounded-full transition-all duration-500 ease-out shadow-xs"
                            style={{
                              width: `${topicPercent}%`,
                              backgroundColor: sub.color
                            }}
                          />
                        </div>
                      </div>

                      {/* Tasks Progress */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] font-black">
                          <span className="text-slate-700 dark:text-slate-200 flex items-center gap-1.5 truncate">
                            <span className="w-2 h-2 rounded-full shrink-0 bg-indigo-500" />
                            Tasks Progress: <strong className="text-black dark:text-white font-extrabold">{completedTasks} / {totalTasks}</strong> tasks completed
                          </span>
                          <span 
                            className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider shrink-0 shadow-2xs border bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800"
                          >
                            {taskPercent === 100 ? "Tasks 100% 🎉" : `Tasks: ${taskPercent}%`}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-200/90 dark:bg-slate-800 rounded-full overflow-hidden p-0.5 border border-slate-300/60 dark:border-slate-700/60 shadow-inner">
                          <div
                            className="h-full bg-indigo-600 rounded-full transition-all duration-500 ease-out shadow-xs"
                            style={{
                              width: `${taskPercent}%`
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="p-3 border-t text-xs space-y-2 max-h-40 overflow-y-auto bg-transparent border-slate-200 text-slate-900">
                        {sub.topics.length === 0 ? (
                          <p className="text-black italic font-black">No topics inside this subject yet.</p>
                        ) : (
                          sub.topics.map((topic) => (
                            <div
                              key={`checklistTopic-${topic.id}`}
                              style={{ backgroundColor: "#ffffff", borderColor: `${sub.color}50` }}
                              className="flex items-center justify-between gap-2 p-2.5 rounded-lg border text-black font-extrabold shadow-2xs hover:shadow-xs transition-all"
                            >
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <span style={{ backgroundColor: sub.color }} className="w-2 h-2 rounded-full shrink-0" />
                                <span className={`font-black ${
                                  topic.completed 
                                    ? "line-through text-slate-500" 
                                    : "text-black"
                                }`}>
                                  {topic.name}
                                </span>
                              </div>
                              <button
                                onClick={() => handleToggleTopicCompleted(sub.id, topic.id)}
                                style={{ 
                                  backgroundColor: topic.completed ? sub.color : "transparent",
                                  borderColor: sub.color 
                                }}
                                className="w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all cursor-pointer text-white shadow-xs"
                              >
                                {topic.completed && <Check className="w-3 h-3 stroke-[3]" />}
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>

      {/* Widget Control Room Collapsible Section at the very bottom */}
      <div className={`p-4 rounded-2xl border shadow-sm ${
        config.themeMode === "light" 
          ? "bg-white border-slate-200 text-black" 
          : "bg-[#161B22] border-slate-800 text-white"
      }`}>
        <div className="flex justify-between items-center">
          <div>
            <h3 className="font-extrabold text-xs flex items-center gap-2 uppercase tracking-wider text-indigo-600">
              <Smartphone className="w-4 h-4" /> App Widget Manager
            </h3>
            <p className="text-[9px] text-black dark:text-slate-400 font-black mt-0.5">Toggle and organize widget data sources</p>
          </div>
          <button
            onClick={() => setShowWidgetConfig(!showWidgetConfig)}
            className={`px-3 py-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer flex items-center gap-1 ${
              showWidgetConfig
                ? "bg-indigo-600 text-white animate-pulse"
                : config.themeMode === "light"
                  ? "bg-slate-100 hover:bg-slate-200 text-black border border-slate-200"
                  : "bg-slate-800 hover:bg-slate-700 text-white border border-slate-700"
            }`}
          >
            <span>Widget Layout Settings</span>
            <ChevronRight className={`w-3 h-3 transition-transform ${showWidgetConfig ? "rotate-90" : ""}`} />
          </button>
        </div>

        <AnimatePresence>
          {showWidgetConfig && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="space-y-3 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800/40">
                <p className="text-[9px] text-black dark:text-white uppercase font-black tracking-widest">Reorder Widgets (Drag &amp; Drop or use indicators to arrange)</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {widgetOrder.map((key, index) => {
                    const labelMap: Record<string, string> = {
                      studyTimingDial: "🕒 Sectograph & Timing Dial Widget",
                      studyCountdown: "📊 Study Countdown Widget",
                      coreMetrics: "📈 Core Performance Metrics",
                      syllabusChecklist: "✔️ Syllabus Checklist Tracker"
                    };
                    const label = labelMap[key] || key;

                    return (
                      <div
                        key={key}
                        className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                          config.themeMode === "light"
                            ? "bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100"
                            : "bg-[#1f2937]/30 border-slate-800 text-white hover:bg-[#1f2937]"
                        }`}
                      >
                        <span className="text-[10px] font-bold leading-none">{label}</span>

                        <div className="flex gap-1 shrink-0">
                          <button
                            onClick={() => handleMoveWidget(index, "up")}
                            disabled={index === 0}
                            className="p-1 rounded hover:bg-indigo-500/10 cursor-pointer disabled:opacity-30 disabled:pointer-events-none text-slate-400 hover:text-slate-200"
                            title="Move Up"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleMoveWidget(index, "down")}
                            disabled={index === widgetOrder.length - 1}
                            className="p-1 rounded hover:bg-indigo-500/10 cursor-pointer disabled:opacity-30 disabled:pointer-events-none text-slate-400 hover:text-slate-200"
                            title="Move Down"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      </>
      )}

    </div>
  );
};