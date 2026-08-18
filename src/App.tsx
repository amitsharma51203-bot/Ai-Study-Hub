import React, { useState, useEffect, useRef } from "react";
import { Subject, CalendarTask, SolvedSession, StudyRecord, AppConfig, getThemeAccent, UserProfile, isTaskActiveOnDate, expandRecurringTasks } from "./types";
import {
  initialSubjects,
  initialTasks,
  defaultAppConfig,
  getTodayDateString,
  alarmSoundsList
} from "./data";
import { DashboardTab } from "./components/DashboardTab";
import { TaskSchedulerTab } from "./components/TaskSchedulerTab";
import { SyllabusManagerTab } from "./components/SyllabusManagerTab";
import { FlashcardsTab } from "./components/FlashcardsTab";
import { StudyTimerTab } from "./components/StudyTimerTab";
import { PaceCalculatorTab } from "./components/PaceCalculatorTab";
import { AIAssistantTab } from "./components/AIAssistantTab";
import { SettingsTab } from "./components/SettingsTab";
import { AchievementsTab } from "./components/AchievementsTab";
import { motion } from "motion/react";
import { playAlarmSound } from "./utils/audio";
import { calculateDailyStreak } from "./utils/streak";
import { CustomSoundMetadata, getAllCustomSounds } from "./utils/customSoundsDb";
import {
  LayoutDashboard,
  CalendarDays,
  CheckSquare,
  Sparkles,
  Hourglass,
  TrendingUp,
  Bot,
  Settings,
  GraduationCap,
  Layers,
  Timer,
  BookOpen,
  Bell,
  Target,
  ChevronRight,
  X,
  Clock,
  Flame,
  Sun,
  Moon,
  Trophy
} from "lucide-react";

export default function App() {
  const todayStr = getTodayDateString();

  // Active alarm state and audio references for global high-fidelity reminders
  const [activeAlarmTask, setActiveAlarmTask] = useState<CalendarTask | null>(null);
  const [firedAlarms, setFiredAlarms] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("ai_study_fired_alarms");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const alarmIntervalRef = useRef<any>(null);
  const alarmTimeoutRef = useRef<any>(null);
  const activeAudioSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const [isAlarmPlaying, setIsAlarmPlaying] = useState(false);

  useEffect(() => {
    localStorage.setItem("ai_study_fired_alarms", JSON.stringify(firedAlarms));
  }, [firedAlarms]);

  // Request system notification permission automatically on load for device home screen reminders
  useEffect(() => {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission().then((permission) => {
        console.log("System notification permission status:", permission);
      });
    }
  }, []);

  useEffect(() => {
    return () => {
      if (alarmIntervalRef.current) clearInterval(alarmIntervalRef.current);
      if (alarmTimeoutRef.current) clearTimeout(alarmTimeoutRef.current);
    };
  }, []);

  const stopTuTuAlarm = () => {
    setIsAlarmPlaying(false);
    if (alarmIntervalRef.current) {
      clearInterval(alarmIntervalRef.current);
      alarmIntervalRef.current = null;
    }
    if (alarmTimeoutRef.current) {
      clearTimeout(alarmTimeoutRef.current);
      alarmTimeoutRef.current = null;
    }
    
    // Stop all playing custom sound buffer sources immediately
    activeAudioSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch (e) {
        // already stopped or finished playing
      }
    });
    activeAudioSourcesRef.current = [];
  };

  const playTuTuAlarm = (soundId?: string) => {
    if (isAlarmPlaying) {
      stopTuTuAlarm();
      return;
    }

    setIsAlarmPlaying(true);

    const triggerSound = async () => {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContextClass) return;
        const ctx = new AudioContextClass();
        const selectedSound = soundId || config?.alarmSound || "tutu";
        
        await playAlarmSound(ctx, selectedSound, (source) => {
          activeAudioSourcesRef.current.push(source);
        });
      } catch (err) {
        console.error("Failed to play synthesized alarm sound", err);
      }
    };

    triggerSound();
    
    // Custom imported sound tracks are long, loop them slowly (every 10 seconds) to prevent heavy noise overlapping!
    const isCustom = soundId && soundId.startsWith("custom_");
    const intervalTime = isCustom ? 10000 : 1600;

    alarmIntervalRef.current = setInterval(triggerSound, intervalTime);

    alarmTimeoutRef.current = setTimeout(() => {
      stopTuTuAlarm();
    }, 45000);
  };

  const playGentleChime = () => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);
      
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.65);
    } catch (e) {
      console.error("Failed to play gentle chime", e);
    }
  };

  // App component state definition


  const tabsList = [
    { id: "dashboard", name: "Dashboard", icon: LayoutDashboard },
    { id: "achievements", name: "Achievements", icon: Trophy },
    { id: "scheduler", name: "Task Scheduler", icon: CalendarDays },
    { id: "syllabus", name: "Syllabus Manager", icon: BookOpen },
    { id: "flashcards", name: "Flashcards", icon: Layers },
    { id: "timer", name: "Study Timer", icon: Timer },
    { id: "pace", name: "Study Pace", icon: TrendingUp },
    { id: "assistant", name: "AI Assistant", icon: Bot },
    { id: "settings", name: "Preferences", icon: Settings },
  ];

  // Selected date for scheduler & sectograph
  const [selectedDate, setSelectedDate] = useState(todayStr);

  // Live time state for header clock
  const [currentTime, setCurrentTime] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Core Hydrated State
  const [subjects, setSubjects] = useState<Subject[]>(() => {
    const saved = localStorage.getItem("ai_study_subjects");
    return saved ? JSON.parse(saved) : initialSubjects;
  });

  const [tasks, setTasks] = useState<CalendarTask[]>(() => {
    const saved = localStorage.getItem("ai_study_tasks");
    return saved ? JSON.parse(saved) : initialTasks;
  });

  const [solvedSessions, setSolvedSessions] = useState<SolvedSession[]>(() => {
    const saved = localStorage.getItem("ai_study_solved_sessions");
    return saved ? JSON.parse(saved) : [];
  });

  const [studyRecords, setStudyRecords] = useState<StudyRecord[]>(() => {
    const saved = localStorage.getItem("ai_study_records");
    return saved ? JSON.parse(saved) : [];
  });

  const [config, setConfig] = useState<AppConfig>(() => {
    const saved = localStorage.getItem("ai_study_config");
    return saved ? JSON.parse(saved) : defaultAppConfig;
  });

  const [targetExamDate, setTargetExamDate] = useState<string>(() => {
    const saved = localStorage.getItem("ai_study_target_exam_date");
    if (saved) return saved;
    const d = new Date();
    d.setDate(d.getDate() + 30);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  });

  const [targetExamTime, setTargetExamTime] = useState<string>(() => {
    const saved = localStorage.getItem("ai_study_target_exam_time");
    return saved || "09:00";
  });

  // Active Tab
  const [activeTab, setActiveTab] = useState<
    "dashboard" | "achievements" | "scheduler" | "syllabus" | "flashcards" | "timer" | "pace" | "assistant" | "settings"
  >("dashboard");

  // Alert/Reminder Enable Toggle (Saved in LocalStorage)
  const [remindersEnabled, setRemindersEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem("ai_study_reminders_enabled");
    return saved !== "false"; // Default to true if not set
  });

  // Track toggling state changes
  useEffect(() => {
    localStorage.setItem("ai_study_reminders_enabled", String(remindersEnabled));
  }, [remindersEnabled]);

  // Loaded Custom Sound metadata list state
  const [customSounds, setCustomSounds] = useState<CustomSoundMetadata[]>([]);

  const refreshCustomSounds = async () => {
    try {
      const list = await getAllCustomSounds();
      setCustomSounds(list);
    } catch (err) {
      console.error("Failed to fetch custom sounds:", err);
    }
  };

  useEffect(() => {
    refreshCustomSounds();
  }, []);

  // Background reminder scheduler checker
  useEffect(() => {
    const checkReminders = () => {
      if (!remindersEnabled) return;
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = String(now.getMonth() + 1).padStart(2, "0");
      const currentDay = String(now.getDate()).padStart(2, "0");
      const todayStr = `${currentYear}-${currentMonth}-${currentDay}`;

      const currentHour = now.getHours();
      const currentMinute = now.getMinutes();
      const currentTimeInMin = currentHour * 60 + currentMinute;

      const todaysExpandedTasks = expandRecurringTasks(tasks, todayStr);

      todaysExpandedTasks.forEach((task) => {
        // If task has No Reminder, do NOT trigger any sound or alarm
        if (!task.reminder || task.reminder === "none") {
          return;
        }

        const [startH, startM] = task.startTime.split(":").map(Number);
        if (isNaN(startH) || isNaN(startM)) return;
        const taskStartInMin = startH * 60 + startM;

        let offsetMinutes = 0;
        if (task.reminder === "5m") offsetMinutes = 5;
        else if (task.reminder === "10m") offsetMinutes = 10;
        else if (task.reminder === "30m") offsetMinutes = 30;
        else if (task.reminder === "1h") offsetMinutes = 60;
        else return; // If invalid or unknown reminder, skip

        const triggerTimeInMin = taskStartInMin - offsetMinutes;

        if (currentTimeInMin === triggerTimeInMin) {
          const alarmKey = `${task.id}-${todayStr}-${triggerTimeInMin}`;
          if (!firedAlarms.includes(alarmKey)) {
            setFiredAlarms((prev) => [...prev, alarmKey]);
            setActiveAlarmTask(task);
            playTuTuAlarm(task.alarmSound);

            if (typeof Notification !== "undefined" && Notification.permission === "granted") {
              try {
                const sObj = alarmSoundsList.find(s => s.id === task.alarmSound);
                const soundName = sObj ? `${sObj.icon} ${sObj.name}` : "🔊 Tu Tu Alarm";

                const n = new Notification(`🔔 Study Reminder: ${task.title}`, {
                  body: `Starts in ${task.reminder}! (Sound: ${soundName})\nClick to open AI Study Hub and get started. 📚✨`,
                  tag: `${task.id}-${triggerTimeInMin}`,
                  icon: "https://cdn-icons-png.flaticon.com/512/3119/3119338.png", // Beautiful golden bell icon
                  badge: "https://cdn-icons-png.flaticon.com/512/1827/1827379.png", // Small monochrome status badge
                  vibrate: [200, 100, 200, 100, 300], // Native app vibration rhythm
                  requireInteraction: true, // Persist on screen like WhatsApp & Facebook until clicked
                  silent: false,
                } as any);

                n.onclick = () => {
                  window.focus();
                  setActiveAlarmTask(task);
                };
              } catch (e) {
                console.error("Notification trigger error", e);
              }
            }
          }
        }
      });
    };

    const timerId = setInterval(checkReminders, 10000);
    checkReminders();

    return () => clearInterval(timerId);
  }, [tasks, firedAlarms, isAlarmPlaying]);

  const renderDescriptionWithLinks = (text?: string) => {
    if (!text || text.trim() === "") {
      return (
        <span className="text-slate-500 dark:text-slate-400 italic">
          Focus on your goal and make it happen!
        </span>
      );
    }

    // Regex to match URLs starting with http://, https://, or www.
    const urlRegex = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;
    const parts = text.split(urlRegex);

    return parts.map((part, index) => {
      if (part.match(urlRegex)) {
        let href = part;
        if (!href.match(/^https?:\/\//i)) {
          href = "https://" + href;
        }
        const isYoutube = part.toLowerCase().includes("youtube.com") || part.toLowerCase().includes("youtu.be");
        return (
          <a
            key={index}
            href={href}
            target="_blank"
            referrerPolicy="no-referrer"
            rel="noopener noreferrer"
            className="text-indigo-600 dark:text-indigo-400 font-black underline inline-flex items-center gap-1 hover:brightness-110 break-all mx-1"
          >
            {isYoutube ? "📺 YouTube Link" : part}
          </a>
        );
      }
      return <span key={index} className="break-words">{part}</span>;
    });
  };

  // Daily Streak calculation
  const streakInfo = calculateDailyStreak(studyRecords, solvedSessions, tasks);

  // Save states to local storage automatically
  useEffect(() => {
    localStorage.setItem("ai_study_subjects", JSON.stringify(subjects));
  }, [subjects]);

  useEffect(() => {
    localStorage.setItem("ai_study_tasks", JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem("ai_study_solved_sessions", JSON.stringify(solvedSessions));
  }, [solvedSessions]);

  useEffect(() => {
    localStorage.setItem("ai_study_records", JSON.stringify(studyRecords));
  }, [studyRecords]);

  useEffect(() => {
    localStorage.setItem("ai_study_config", JSON.stringify(config));
  }, [config]);

  useEffect(() => {
    localStorage.setItem("ai_study_target_exam_date", targetExamDate);
  }, [targetExamDate]);

  useEffect(() => {
    localStorage.setItem("ai_study_target_exam_time", targetExamTime);
  }, [targetExamTime]);



  // Color Mapping for application-wide custom themes
  const activeColorTheme = config.themeColor || "indigo";

  const getCustomThemeStyles = () => {
    if (config.themeMode !== "light" || config.lightPreset !== "custom") {
      return {};
    }
    
    const hex = config.customLightColor || "#C90000";
    
    // Convert hex to HSL
    const cleanHex = hex.replace(/^#/, "");
    const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
    const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
    const b = parseInt(cleanHex.substring(4, 6), 16) / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    let l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r:
          h = (g - b) / d + (g < b ? 6 : 0);
          break;
        case g:
          h = (b - r) / d + 2;
          break;
        case b:
          h = (r - g) / d + 4;
          break;
      }
      h /= 6;
    }

    const hue = Math.round(h * 360);
    const sat = Math.round(s * 100);
    
    return {
      "--bg-app": `hsl(${hue}, ${Math.min(sat, 30)}%, 98%)`,
      "--bg-card": "#ffffff",
      "--bg-inner": `hsl(${hue}, ${Math.min(sat, 40)}%, 94%)`,
      "--text-main": `hsl(${hue}, ${Math.max(sat, 70)}%, 15%)`,
      "--text-bold": `hsl(${hue}, ${Math.max(sat, 80)}%, 8%)`,
      "--text-muted": `hsl(${hue}, ${Math.max(sat, 65)}%, 25%)`,
      "--text-desc": `hsl(${hue}, ${Math.max(sat, 60)}%, 35%)`,
      "--border-main": `hsl(${hue}, ${Math.min(sat, 50)}%, 85%)`,
      
      // Theme accents based on custom theme
      "--theme-accent-text": `hsl(${hue}, ${Math.max(sat, 85)}%, 42%)`,
      "--theme-accent-bg": `hsl(${hue}, ${Math.max(sat, 85)}%, 42%)`,
      "--theme-accent-border": `hsl(${hue}, ${Math.min(sat, 60)}%, 75%)`,
      "--theme-accent-bg-light": `hsl(${hue}, ${Math.min(sat, 50)}%, 94%)`,
      "--theme-accent-text-hover": `hsl(${hue}, ${Math.max(sat, 85)}%, 32%)`,
      "--theme-accent-bg-selected": `hsl(${hue}, ${Math.max(sat, 85)}%, 35%)`,
    } as React.CSSProperties;
  };

  const getThemeAccentClass = () => {
    switch (activeColorTheme) {
      case "emerald":
        return "text-emerald-400 border-emerald-500/30 bg-emerald-500/10";
      case "rose":
        return "text-rose-400 border-rose-500/30 bg-rose-500/10";
      case "sky":
        return "text-sky-400 border-sky-500/30 bg-sky-500/10";
      case "amber":
        return "text-amber-400 border-amber-500/30 bg-amber-500/10";
      case "violet":
        return "text-violet-400 border-violet-500/30 bg-violet-500/10";
      default:
        return "text-indigo-400 border-indigo-500/30 bg-indigo-500/10";
    }
  };

  const getThemeButtonClass = () => {
    switch (activeColorTheme) {
      case "emerald":
        return "bg-emerald-600 hover:bg-emerald-500 text-white";
      case "rose":
        return "bg-rose-600 hover:bg-rose-500 text-white";
      case "sky":
        return "bg-sky-600 hover:bg-sky-500 text-white";
      case "amber":
        return "bg-amber-600 hover:bg-amber-500 text-white";
      case "violet":
        return "bg-violet-600 hover:bg-violet-500 text-white";
      default:
        return "bg-indigo-600 hover:bg-indigo-500 text-white";
    }
  };

  const accent = getThemeAccent(config);

  return (
    <div 
      style={{ ...getCustomThemeStyles(), backgroundColor: config.themeMode === "dark" ? "#090d16" : "#f1f5f9" }}
      className={`min-h-screen flex flex-col md:flex-row font-sans selection:bg-indigo-500/30 animate-fadeIn ${
        config.themeMode === "light" 
          ? `theme-light-${config.lightPreset} text-[var(--text-main)]` 
          : "dark theme-dark text-slate-100 bg-slate-950"
      }`}
    >
      {/* ========================================================
          1. DESKTOP VERTICAL SIDEBAR (VISIBLE ON MD AND ABOVE)
          ======================================================== */}
      <aside className="hidden md:flex w-28 h-screen sticky top-0 bg-gradient-to-b from-[#4F46E5] via-[#7C3AED] to-[#FF6B4A] flex-col items-center py-6 shrink-0 z-50 text-white shadow-xl select-none">
        {/* Top App Icon */}
        <div className="flex flex-col items-center shrink-0 mb-8">
          <div 
            style={{
              backgroundColor: "#eb2525",
              borderColor: "#c8002a",
              borderWidth: "1.5px",
              borderStyle: "solid"
            }}
            className="p-3 rounded-2xl shadow-lg text-white flex items-center justify-center"
          >
            <GraduationCap className="w-6 h-6" />
          </div>
        </div>

        {/* Navigation Tabs (Vertical Stack) */}
        <div className="flex-1 w-full flex flex-col gap-6 px-1.5 overflow-y-auto scrollbar-none my-auto">
          {tabsList.map((tab) => {
            const isActive = activeTab === tab.id;
            
            return (
              <button
                key={`sidebar-${tab.id}`}
                onClick={() => setActiveTab(tab.id as any)}
                className={`group flex flex-col items-center justify-center py-2 px-0.5 rounded-xl transition-all duration-150 cursor-pointer ${
                  isActive
                    ? "text-white font-extrabold"
                    : "text-white/60 hover:text-white font-medium"
                }`}
              >
                <tab.icon className={`w-5.5 h-5.5 mb-1.5 transition-colors ${isActive ? "text-white" : "text-white/60 group-hover:text-white"}`} />
                <span className="text-[10px] text-center tracking-tight leading-tight max-w-[85px]">
                  {tab.name}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* ========================================================
          2. MAIN CONTAINER PANE (FOR SIDEBAR ON RIGHT / MOBILE BELOW)
          ======================================================== */}
      <div className="flex-1 flex flex-col min-h-screen overflow-y-auto w-full">


        {/* Mobile Header (Visible on mobile only) */}
        <header 
          style={{ backgroundColor: config.themeMode === "dark" ? "#0f172a" : "#ffe499" }}
          className={`flex md:hidden border-b px-4 py-3 items-center justify-between transition-all duration-300 ${
            config.themeMode === "dark" ? "border-slate-800 text-white" : "border-slate-200 text-slate-900"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div 
              style={{
                backgroundColor: "#eb2525",
                borderColor: "#c8002a",
                borderWidth: "2px",
                borderStyle: "solid"
              }}
              className="p-1.5 rounded-xl text-white shrink-0"
            >
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-extrabold text-xs sm:text-sm tracking-tight flex items-center gap-1 leading-none">
                <span>AI Study Hub</span> 
              </h1>
              <p className="text-slate-500 text-[8px] sm:text-[9px] mt-0.5 font-bold">Sectograph Timing &amp; Quiz Engine</p>
            </div>
          </div>
          {/* Time & Date badge + Quick Theme Switcher on mobile */}
          <div className="flex items-center gap-1.5 font-mono text-xs sm:text-sm font-black">
            <button
              type="button"
              onClick={() => setConfig(prev => ({ ...prev, themeMode: prev.themeMode === "light" ? "dark" : "light" }))}
              className={`py-1 px-2 rounded-lg border text-xs font-black flex items-center gap-1 shadow-2xs transition-all cursor-pointer active:scale-95 ${
                config.themeMode === "light"
                  ? "bg-amber-100 hover:bg-amber-200 border-amber-400 text-amber-950"
                  : "bg-slate-900 hover:bg-slate-800 border-slate-700 text-amber-400"
              }`}
              title={`Switch to ${config.themeMode === "light" ? "Dark" : "Light"} Mode`}
            >
              {config.themeMode === "light" ? (
                <Sun className="w-3.5 h-3.5 text-amber-600 fill-amber-500" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-indigo-400 fill-indigo-400" />
              )}
              <span className="text-[10px] uppercase tracking-wider">{config.themeMode === "light" ? "Light" : "Dark"}</span>
            </button>
            <span className="py-1 px-2 rounded-lg border bg-indigo-50 dark:bg-indigo-950/80 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 flex items-center gap-1 shadow-2xs">
              <Clock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>{currentTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
            </span>
            <span className={`py-1 px-2 rounded-lg border transition-all duration-300 flex items-center gap-1 shadow-2xs ${
              config.themeMode === "light" ? "bg-slate-50 border-slate-200 text-slate-900" : "bg-[#0A0C10] border-slate-800 text-white"
            }`}>
              <CalendarDays className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>{currentTime.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</span>
            </span>
          </div>
        </header>

        {/* Mobile Navigation Sliding Tabs Bar */}
        <div 
          style={{ backgroundColor: config.themeMode === "dark" ? "#1e293b" : "#7d7d7d" }}
          className={`flex md:hidden border-b sticky top-0 z-40 select-none px-3 py-2 shadow-sm overflow-x-auto scrollbar-none transition-all duration-300 ${
          config.themeMode === "light"
            ? "border-slate-200"
            : "border-slate-800"
        }`}>
          <div className="flex items-center gap-2 py-0.5 px-0.5 rounded-xl min-w-max">
            {tabsList.map((tab) => {
              const isActive = activeTab === tab.id;
              
              const buttonClass = isActive
                ? "bg-amber-400 text-slate-950 font-extrabold shadow-xs scale-102"
                : "text-slate-100 hover:text-white hover:bg-slate-800/40";

              return (
                <button
                  key={`mobile-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id as any)}
                  style={{ borderColor: "#cf6f00" }}
                  className={`py-1 px-2.5 rounded-lg text-[11px] flex items-center gap-1.5 transition-all duration-150 shrink-0 cursor-pointer border ${buttonClass}`}
                >
                  <tab.icon className="w-3.5 h-3.5" />
                  <span>{tab.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Header bar (Visible on md and above only) */}
        <header 
          style={{ 
            backgroundColor: config.themeMode === "dark" ? "#0f172a" : "#ffb6b6", 
            borderColor: config.themeMode === "dark" ? "#1e293b" : "#ff1414", 
            borderWidth: "2px", 
            borderRadius: "8px",
            borderStyle: "solid"
          }} 
          className="hidden md:flex px-8 py-5 items-center justify-between backdrop-blur-md sticky top-0 z-30 transition-all duration-300"
        >
          <div className="flex items-center gap-4">
            <div>
              <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <span>AI Study Hub</span>
                <span className="bg-indigo-50 dark:bg-[#1c125c]/45 text-indigo-600 dark:text-indigo-400 text-[10px] font-black py-1 px-2.5 border border-indigo-100 dark:border-indigo-950/50 rounded-md uppercase tracking-wider">
                  Syllabus Assistant
                </span>
              </h2>
              <p className="text-xs text-slate-800 dark:text-slate-200 font-semibold mt-1">
                Sectograph Timing &amp; Interactive MCQ Quiz Deck Generator
              </p>
            </div>
          </div>

          {/* Active Workspace Info Widget on Right */}
          <div className="flex items-center gap-3 bg-white/90 dark:bg-[#161B22]/90 border border-slate-300 dark:border-slate-700 py-2.5 px-5 rounded-2xl shadow-sm text-right">
            <div>
              <p className="text-[10px] text-slate-600 dark:text-slate-400 uppercase font-black tracking-widest leading-none mb-1.5">Active Workspace</p>
              <div className="flex items-center gap-3 justify-end text-base sm:text-lg font-black font-mono">
                {/* DAILY STREAK BADGE */}
                <span 
                  style={{
                    backgroundColor: streakInfo.isStudiedToday 
                      ? (config.themeMode === "dark" ? "#311806" : "#fff2e6") 
                      : (config.themeMode === "dark" ? "#1e293b" : "#f8fafc"),
                    borderColor: streakInfo.isStudiedToday ? "#ff6600" : (config.themeMode === "dark" ? "#334155" : "#cbd5e1"),
                    color: streakInfo.streak > 0 ? (config.themeMode === "dark" ? "#ff8833" : "#d95300") : (config.themeMode === "dark" ? "#94a3b8" : "#475569")
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-sm sm:text-base font-black shadow-2xs cursor-pointer"
                  title={streakInfo.isStudiedToday ? "Study session recorded today!" : "Complete a session to keep your streak!"}
                >
                  <Flame className={`w-4 h-4 sm:w-5 sm:h-5 ${streakInfo.streak > 0 ? "text-orange-500 fill-orange-500 animate-bounce" : "text-slate-400"}`} />
                  <span>{streakInfo.streak} {streakInfo.streak === 1 ? "Day" : "Days"} Streak</span>
                </span>
                {/* TIME ON LEFT */}
                <span 
                  style={{ 
                    backgroundColor: config.themeMode === "dark" ? "#1e293b" : "#fff5f5", 
                    color: config.themeMode === "dark" ? "#f8fafc" : "#000000", 
                    borderColor: config.themeMode === "dark" ? "#334155" : "#000000" 
                  }}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl border text-base sm:text-lg font-black shadow-2xs"
                >
                  <Clock className="w-5 h-5 text-indigo-500 dark:text-indigo-400 shrink-0" />
                  <span>{currentTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
                </span>
                {/* DATE ON RIGHT */}
                <span 
                  style={{ borderColor: config.themeMode === "dark" ? "#334155" : "#000000" }}
                  className="flex items-center gap-2 text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl border text-base sm:text-lg font-black shadow-2xs"
                >
                  <CalendarDays className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>{currentTime.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</span>
                </span>
                {/* QUICK-ACCESS THEME SWITCHER */}
                <button
                  type="button"
                  onClick={() => setConfig(prev => ({ ...prev, themeMode: prev.themeMode === "light" ? "dark" : "light" }))}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl border text-sm font-black shadow-2xs transition-all duration-200 cursor-pointer active:scale-95 ${
                    config.themeMode === "light"
                      ? "bg-amber-100 hover:bg-amber-200 border-amber-400 text-amber-950"
                      : "bg-slate-900 hover:bg-slate-800 border-slate-700 text-amber-400"
                  }`}
                  title={`Switch to ${config.themeMode === "light" ? "Dark" : "Light"} Mode`}
                >
                  {config.themeMode === "light" ? (
                    <>
                      <Sun className="w-4.5 h-4.5 text-amber-600 fill-amber-500 shrink-0" />
                      <span className="text-xs uppercase tracking-wider font-extrabold">Light Mode</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-4.5 h-4.5 text-indigo-400 fill-indigo-400 shrink-0" />
                      <span className="text-xs uppercase tracking-wider font-extrabold">Dark Mode</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Render Page tab contents */}
        <main style={{ backgroundColor: config.themeMode === "dark" ? "#0b0f19" : "#bdbdbd" }} className="flex-1 p-4 md:p-8 rounded-3xl transition-all duration-300">
          <div className="rounded-3xl">
            <div className={activeTab === "dashboard" ? "block" : "hidden"}>
              <DashboardTab
                subjects={subjects}
                setSubjects={setSubjects}
                tasks={tasks}
                setTasks={setTasks}
                studyRecords={studyRecords}
                setStudyRecords={setStudyRecords}
                solvedSessions={solvedSessions}
                setSolvedSessions={setSolvedSessions}
                selectedDate={selectedDate}
                setSelectedDate={setSelectedDate}
                configSectographView={config.sectographView}
                setConfigSectographView={(view) => setConfig({ ...config, sectographView: view })}
                targetExamDate={targetExamDate}
                targetExamTime={targetExamTime}
                config={config}
                setConfig={setConfig}
                customSounds={customSounds}
                onOpenTab={(tab) => setActiveTab(tab as any)}
              />
            </div>

            <div className={activeTab === "achievements" ? "block" : "hidden"}>
              <AchievementsTab
                subjects={subjects}
                tasks={tasks}
                studyRecords={studyRecords}
                solvedSessions={solvedSessions}
                streak={streakInfo.streak}
                config={config}
                targetExamDate={targetExamDate}
                targetExamTime={targetExamTime}
              />
            </div>

            <div className={activeTab === "scheduler" ? "block" : "hidden"}>
              <TaskSchedulerTab
                tasks={tasks}
                setTasks={setTasks}
                selectedDate={selectedDate}
                setSelectedDate={setSelectedDate}
                isAlarmPlaying={isAlarmPlaying}
                playTuTuAlarm={playTuTuAlarm}
                config={config}
                remindersEnabled={remindersEnabled}
                setRemindersEnabled={setRemindersEnabled}
                customSounds={customSounds}
                refreshCustomSounds={refreshCustomSounds}
              />
            </div>

            <div className={activeTab === "syllabus" ? "block" : "hidden"}>
              <SyllabusManagerTab
                subjects={subjects}
                setSubjects={setSubjects}
              />
            </div>

            <div className={activeTab === "flashcards" ? "block" : "hidden"}>
              <FlashcardsTab
                subjects={subjects}
                solvedSessions={solvedSessions}
                setSolvedSessions={setSolvedSessions}
                config={config}
              />
            </div>

            <div className={activeTab === "timer" ? "block" : "hidden"}>
              <StudyTimerTab
                studyRecords={studyRecords}
                setStudyRecords={setStudyRecords}
              />
            </div>

            <div className={activeTab === "pace" ? "block" : "hidden"}>
              <PaceCalculatorTab
                subjects={subjects}
                targetDateStr={targetExamDate}
                setTargetDateStr={setTargetExamDate}
                targetTimeStr={targetExamTime}
                setTargetTimeStr={setTargetExamTime}
                themeMode={config.themeMode}
              />
            </div>

            <div className={activeTab === "assistant" ? "block" : "hidden"}>
              <AIAssistantTab
                solvedSessions={solvedSessions}
                setSolvedSessions={setSolvedSessions}
                config={config}
              />
            </div>

            <div className={activeTab === "settings" ? "block" : "hidden"}>
              <SettingsTab
                config={config}
                setConfig={setConfig}
              />
            </div>
          </div>
        </main>

        {/* Footer credits bar */}
        <footer className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 py-4 px-6 text-center text-[10px] text-slate-400 dark:text-slate-500 font-medium shrink-0">
          <p>&copy; {new Date().getFullYear()} AI Study Hub &amp; Syllabus Assistant. All Student Personal Data is Privately Saved Offline.</p>
        </footer>
      </div>



      {/* High-Fidelity Active Study Alarm Overlay Modal matching user uploaded reference */}
      {activeAlarmTask && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 select-none transition-all duration-300 animate-fadeIn overflow-y-auto bg-slate-950/80 backdrop-blur-md">
          {/* Main Rounded Modal Card */}
          <div className="max-w-md w-full bg-[#FFFDF9] dark:bg-[#161B22] border border-amber-200/60 dark:border-slate-800 shadow-[0_25px_70px_-15px_rgba(245,158,11,0.35)] relative rounded-[2.5rem] p-6 sm:p-8 flex flex-col items-center text-center overflow-hidden my-auto">
            
            {/* Ambient Background Glow Effect behind card */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 bg-amber-400/20 rounded-full blur-3xl pointer-events-none" />

            {/* Top Close Button */}
            <button
              onClick={() => {
                playGentleChime();
                setActiveAlarmTask(null);
                stopTuTuAlarm();
              }}
              className="absolute top-5 right-5 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-xs z-10"
              title="Dismiss"
            >
              <X className="w-4.5 h-4.5" />
            </button>

            {/* Glowing Bell Icon & Sunbeam Rays Header */}
            <div className="relative mb-4 flex items-center justify-center pt-2">
              <div className="w-24 h-24 rounded-full bg-amber-100/90 dark:bg-amber-950/50 p-2 flex items-center justify-center relative shadow-[0_0_40px_rgba(251,191,36,0.5)] border border-amber-300/50 dark:border-amber-700/50">
                {/* Visual vibrating sunbeam rays on left */}
                <div className="absolute -left-5 top-1/2 -translate-y-1/2 flex flex-col gap-1 text-amber-500">
                  <div className="w-2.5 h-0.5 bg-amber-400 rounded-full rotate-[20deg]" />
                  <div className="w-3.5 h-0.5 bg-amber-500 rounded-full" />
                  <div className="w-2.5 h-0.5 bg-amber-400 rounded-full -rotate-[20deg]" />
                </div>
                {/* Visual vibrating sunbeam rays on right */}
                <div className="absolute -right-5 top-1/2 -translate-y-1/2 flex flex-col gap-1 text-amber-500">
                  <div className="w-2.5 h-0.5 bg-amber-400 rounded-full -rotate-[20deg]" />
                  <div className="w-3.5 h-0.5 bg-amber-500 rounded-full" />
                  <div className="w-2.5 h-0.5 bg-amber-400 rounded-full rotate-[20deg]" />
                </div>

                {/* Inner Bell Badge */}
                <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-amber-500 via-amber-400 to-yellow-400 flex items-center justify-center shadow-md shadow-amber-500/40">
                  <Bell className="w-8 h-8 text-white fill-white animate-bounce" style={{ animationDuration: "1.2s" }} />
                </div>
              </div>
            </div>

            {/* Task Reminder Capsule Pill Tag */}
            <div className="inline-flex items-center gap-1.5 py-1 px-4 rounded-full bg-amber-100/70 dark:bg-amber-950/60 border border-amber-300/80 dark:border-amber-800/60 text-amber-700 dark:text-amber-300 text-[10px] font-black tracking-widest uppercase mb-3">
              <span className="text-amber-500">•</span>
              <span>TASK REMINDER</span>
              <span className="text-amber-500">•</span>
            </div>

            {/* Task Name Title */}
            <div className="space-y-1 mb-5 w-full px-2">
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight uppercase text-slate-900 dark:text-white leading-tight truncate max-w-full">
                {activeAlarmTask.title}
              </h2>
              <p className="text-xs font-extrabold text-slate-500 dark:text-slate-400">
                Stay consistent. Stay focused. You've got this! ✨
              </p>
            </div>

            {/* Time Info Box */}
            <div className="w-full mb-3.5">
              <div className="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex items-center gap-3.5 shadow-xs text-left">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 border border-indigo-100 dark:border-indigo-900/40">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block leading-none mb-1">
                    TIME
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-black text-indigo-600 dark:text-indigo-400 font-mono">
                      {activeAlarmTask.startTime || "15:00"}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700 font-bold">|</span>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {(() => {
                        if (activeAlarmTask.allDay) return "All day event";
                        if (activeAlarmTask.startTime && activeAlarmTask.endTime) {
                          const [sh, sm] = activeAlarmTask.startTime.split(":").map(Number);
                          const [eh, em] = activeAlarmTask.endTime.split(":").map(Number);
                          let diffMinutes = (eh * 60 + em) - (sh * 60 + sm);
                          if (diffMinutes < 0) diffMinutes += 24 * 60;
                          
                          const hours = Math.floor(diffMinutes / 60);
                          const minutes = diffMinutes % 60;
                          
                          if (hours > 0 && minutes > 0) {
                            return `${hours} Hours ${minutes} mins study block`;
                          } else if (hours > 0) {
                            return `${hours} Hours study block`;
                          } else {
                            return `${minutes} mins study block`;
                          }
                        } else if (activeAlarmTask.durationHours) {
                          const hours = Math.floor(activeAlarmTask.durationHours);
                          const minutes = Math.round((activeAlarmTask.durationHours - hours) * 60);
                          if (hours > 0 && minutes > 0) {
                            return `${hours} Hours ${minutes} mins study block`;
                          } else if (hours > 0) {
                            return `${hours} Hours study block`;
                          } else {
                            return `${minutes} mins study block`;
                          }
                        }
                        return "1 Hours study block";
                      })()}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Today's Goal Box */}
            <div className="w-full mb-6">
              <div className="bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40 rounded-2xl p-4 flex items-start gap-3.5 shadow-xs text-left">
                <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0 border border-orange-200/60 dark:border-orange-800/40 mt-0.5">
                  <Target className="w-5 h-5" />
                </div>
                <div className="space-y-0.5 flex-1 min-w-0">
                  <h4 className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                    Today's Goal
                  </h4>
                  <div className="text-xs text-slate-700 dark:text-slate-300 font-bold leading-relaxed break-words">
                    {activeAlarmTask.description ? (
                      renderDescriptionWithLinks(activeAlarmTask.description)
                    ) : (
                      "Focus on your goal and make it happen!"
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Start Studying Now CTA Button (Orange/Amber gradient with glow shadow) */}
            <button
              onClick={() => {
                playGentleChime();
                
                // Calculate study session duration
                let durationSec = 3600; // default 1h
                if (activeAlarmTask.startTime && activeAlarmTask.endTime) {
                  const [sh, sm] = activeAlarmTask.startTime.split(":").map(Number);
                  const [eh, em] = activeAlarmTask.endTime.split(":").map(Number);
                  let diffMin = (eh * 60 + em) - (sh * 60 + sm);
                  if (diffMin < 0) diffMin += 1440;
                  durationSec = diffMin * 60;
                } else if (activeAlarmTask.durationHours) {
                  durationSec = activeAlarmTask.durationHours * 3600;
                }

                // Log the focus session directly to study statistics!
                const now = new Date();
                const timestampStr = now.toLocaleTimeString("en-US", { hour12: false });
                const newRecord: StudyRecord = {
                  id: Date.now().toString(),
                  date: activeAlarmTask.date || getTodayDateString(),
                  type: "timer",
                  durationSeconds: durationSec,
                  timestamp: timestampStr
                };

                setStudyRecords((prev) => [newRecord, ...prev]);

                // Auto route to Study Timer tab
                setActiveTab("timer");

                // Clear alarm state
                setActiveAlarmTask(null);
                stopTuTuAlarm();
              }}
              className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-400 hover:from-orange-600 hover:to-amber-600 text-white font-black text-sm tracking-wide shadow-lg shadow-orange-500/35 flex items-center justify-center gap-3 transition-all active:scale-[0.98] cursor-pointer mb-3.5"
            >
              <BookOpen className="w-5 h-5 text-white" />
              <span>Start Studying Now</span>
              <ChevronRight className="w-5 h-5 text-white animate-pulse" />
            </button>

            {/* Secondary Not now action */}
            <button
              onClick={() => {
                playGentleChime();
                setActiveAlarmTask(null);
                stopTuTuAlarm();
              }}
              className="text-xs font-black text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white underline underline-offset-4 transition-all bg-transparent border-none cursor-pointer py-1"
            >
              Not now, remind me later
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
