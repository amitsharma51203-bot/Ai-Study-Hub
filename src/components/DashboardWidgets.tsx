import React, { useState, useEffect, useRef } from "react";
import { Subject, CalendarTask, StudyRecord } from "../types";
import { Sectograph } from "./Sectograph";
import { getTodayDateString } from "../data";
import {
  Clock,
  Play,
  Pause,
  RotateCcw,
  Save,
  Trophy,
  Calendar,
  Sparkles,
  Zap,
  Flame,
  Award,
  BookOpen
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

// ==========================================
// 1. StudyTimingDialWidget
// ==========================================
interface StudyTimingDialWidgetProps {
  tasks: CalendarTask[];
  selectedDate: string;
  themeMode: string;
}

export const StudyTimingDialWidget: React.FC<StudyTimingDialWidgetProps> = ({
  tasks,
  selectedDate,
  themeMode
}) => {
  const [viewMode, setViewMode] = useState<"6H" | "12H" | "24H">("12H");
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const isDark = themeMode === "dark";

  // Filter tasks for selected date and calculate statistics
  const todaysTasks = tasks.filter((t) => {
    // Basic day match (or simple recurring check helper if needed)
    return t.date === selectedDate;
  });

  const totalMinutes = todaysTasks.reduce((acc, t) => {
    const [sh, sm] = t.startTime.split(":").map(Number);
    const [eh, em] = t.endTime.split(":").map(Number);
    let diffMins = (eh * 60 + em) - (sh * 60 + sm);
    if (diffMins < 0) diffMins += 24 * 60; // handle overnight
    return acc + diffMins;
  }, 0);

  const totalHoursStr = (totalMinutes / 60).toFixed(1);

  // Identify current and next task
  const currentHourDec = currentTime.getHours() + currentTime.getMinutes() / 60;
  
  const currentTask = todaysTasks.find((t) => {
    const [sh, sm] = t.startTime.split(":").map(Number);
    const [eh, em] = t.endTime.split(":").map(Number);
    const startDec = sh + sm / 60;
    let endDec = eh + em / 60;
    if (endDec < startDec) endDec += 24;
    return currentHourDec >= startDec && currentHourDec < endDec;
  });

  const nextTask = todaysTasks
    .filter((t) => {
      const [sh, sm] = t.startTime.split(":").map(Number);
      const startDec = sh + sm / 60;
      return startDec > currentHourDec;
    })
    .sort((a, b) => {
      const [ah, am] = a.startTime.split(":").map(Number);
      const [bh, bm] = b.startTime.split(":").map(Number);
      return (ah * 60 + am) - (bh * 60 + bm);
    })[0];

  const currentMinutes = currentTime.getHours() * 60 + currentTime.getMinutes();
  const next12HoursTasks = todaysTasks
    .filter((task) => {
      if (!task.startTime || !task.endTime) return false;
      const [sh, sm] = task.startTime.split(":").map(Number);
      const startMinutes = sh * 60 + sm;
      return startMinutes >= currentMinutes && startMinutes <= currentMinutes + 720;
    })
    .sort((a, b) => {
      const [ah, am] = a.startTime.split(":").map(Number);
      const [bh, bm] = b.startTime.split(":").map(Number);
      return (ah * 60 + am) - (bh * 60 + bm);
    });

  const displayTasks = next12HoursTasks.length > 0
    ? next12HoursTasks
    : [...todaysTasks].sort((a, b) => {
        const [ah, am] = a.startTime.split(":").map(Number);
        const [bh, bm] = b.startTime.split(":").map(Number);
        return (ah * 60 + am) - (bh * 60 + bm);
      });

  return (
    <div
      className={`border rounded-3xl p-6 shadow-xl flex flex-col md:flex-row items-center justify-between gap-6 transition-all ${
        isDark
          ? "bg-[#161B22] border-slate-800 text-white"
          : "bg-white border-slate-200 text-black"
      }`}
    >
      {/* Visual Clock Dial Column */}
      <div className="flex flex-col items-center justify-center relative shrink-0">
        <div className="w-[240px] h-[240px] flex items-center justify-center relative overflow-visible">
          <Sectograph
            tasks={tasks}
            selectedDate={selectedDate}
            viewMode={viewMode}
            themeMode={themeMode}
          />
        </div>
        
        {/* Toggle Mode Buttons */}
        <div className="flex gap-1 bg-slate-900/10 dark:bg-slate-950/40 p-1 rounded-full border border-slate-800/20 mt-3">
          {(["6H", "12H", "24H"] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`text-[10px] font-bold py-1 px-3 rounded-full transition-all cursor-pointer ${
                viewMode === mode
                  ? "bg-[#2100ff] text-white shadow-sm ring-2 ring-indigo-400"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Program Details Column */}
      <div className="flex-1 flex flex-col justify-between h-full space-y-4">
        <div>
          <h3 className="font-bold text-sm flex items-center gap-2 uppercase tracking-wider text-indigo-400">
            <Clock className="w-5 h-5" /> Sectograph Timing Dial
          </h3>
        </div>

        {/* Current status bento card */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className={`p-4 rounded-2xl border ${
            isDark ? "bg-slate-950/40 border-slate-800" : "bg-slate-50 border-slate-200"
          }`}>
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1">
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" /> Active Task
            </span>
            <p className="font-extrabold text-xs mt-1.5 truncate">
              {currentTask ? currentTask.title : "No active task scheduled"}
            </p>
            <p className="text-[10px] text-slate-500 font-semibold mt-0.5">
              {currentTask ? `${currentTask.startTime} - ${currentTask.endTime}` : "Free hour"}
            </p>
          </div>

          <div className={`p-4 rounded-2xl border flex flex-col justify-between ${
            isDark ? "bg-slate-950/40 border-slate-800" : "bg-slate-50 border-slate-200"
          }`}>
            <div className="w-full">
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1 mb-2">
                <Zap className="w-3.5 h-3.5 text-indigo-400" /> Upcoming (Next 12 Hours)
              </span>
              <div className="space-y-1 max-h-[85px] overflow-y-auto pr-0.5" style={{ scrollbarWidth: 'none' }}>
                {displayTasks.length > 0 ? (
                  displayTasks.map((task, index) => (
                    <div
                      key={task.id}
                      className={`flex items-center gap-2 p-1.5 rounded-xl border transition-all ${
                        isDark 
                          ? "bg-slate-900 border-white/5 shadow-xs text-white" 
                          : "bg-white border-slate-150 shadow-xs text-slate-800"
                      }`}
                    >
                      {/* Left: Time and task name */}
                      <span className="text-[8.5px] font-mono font-bold text-[#4F46E5] dark:text-indigo-400 shrink-0">
                        {task.startTime} - {task.endTime}
                      </span>
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: task.color || "#4F46E5" }} />
                        <span 
                          className="text-[9.5px] font-bold text-slate-700 dark:text-slate-200 truncate"
                          style={index === 0 ? { color: "#00ffd9" } : index === 1 ? { color: "#00ffdb" } : undefined}
                        >
                          {task.title}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-[9.5px] text-slate-500 font-semibold italic text-center py-2">
                    No tasks scheduled in next 12 hours
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Stats segment */}
        <div className="flex items-center justify-between border-t border-slate-800/40 pt-3">
          <span className="text-xs text-slate-400 font-semibold">Total scheduled study time:</span>
          <span className="text-sm font-black font-mono text-indigo-400">
            {totalHoursStr} Hours ({todaysTasks.length} Blocks)
          </span>
        </div>
      </div>
    </div>
  );
};


const getProgressColorWidget = (percent: number) => {
  if (percent <= 0) return "rgb(239, 68, 68)";
  if (percent >= 100) return "rgb(34, 197, 94)";

  let startColor = [239, 68, 68];
  let endColor = [249, 115, 22];
  let t = 0;

  if (percent < 25) {
    startColor = [239, 68, 68];
    endColor = [249, 115, 22];
    t = percent / 25;
  } else if (percent < 50) {
    startColor = [249, 115, 22];
    endColor = [234, 179, 8];
    t = (percent - 25) / 25;
  } else if (percent < 75) {
    startColor = [234, 179, 8];
    endColor = [132, 204, 22];
    t = (percent - 50) / 25;
  } else {
    startColor = [132, 204, 22];
    endColor = [34, 197, 94];
    t = (percent - 75) / 25;
  }

  const r = Math.round(startColor[0] + (endColor[0] - startColor[0]) * t);
  const g = Math.round(startColor[1] + (endColor[1] - startColor[1]) * t);
  const b = Math.round(startColor[2] + (endColor[2] - startColor[2]) * t);

  return `rgb(${r}, ${g}, ${b})`;
};

// ==========================================
// 2. StudyCountdownWidget
// ==========================================
interface StudyCountdownWidgetProps {
  targetExamDate: string;
  targetExamTime?: string;
  subjects: Subject[];
  themeMode?: string;
  tasks?: CalendarTask[];
  selectedDate?: string;
}

export const StudyCountdownWidget: React.FC<StudyCountdownWidgetProps> = ({
  targetExamDate,
  targetExamTime = "00:00",
  subjects,
  themeMode,
  tasks,
  selectedDate
}) => {
  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0
  });

  const [activeTip, setActiveTip] = useState("");
  const [currentTime, setCurrentTime] = useState(new Date());

  const studyTips = [
    "💡 Spaced repetition helps retain 90% more information long-term.",
    "💡 The Pomodoro technique keeps your cognitive load balanced and prevents fatigue.",
    "💡 Active recall is 150% more effective than passive re-reading. Quiz yourself!",
    "💡 Sleep helps consolidate learning. Aim for 7-8 hours before exams.",
    "💡 Teaching a concept to an imaginary friend locks down your own understanding."
  ];

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    // Pick random study tip
    const randomTip = studyTips[Math.floor(Math.random() * studyTips.length)];
    setActiveTip(randomTip);

    const calculateTime = () => {
      const now = new Date().getTime();
      const target = new Date(`${targetExamDate}T${targetExamTime || "00:00"}`).getTime();
      const diff = target - now;

      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft({ days, hours, minutes, seconds });
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [targetExamDate, targetExamTime]);

  // Calculations for curriculum mastery progress
  let totalTopics = 0;
  let completedTopics = 0;
  subjects.forEach((sub) => {
    sub.topics.forEach((top) => {
      totalTopics++;
      if (top.completed) completedTopics++;
    });
  });

  const completionPercent = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  const isLight = themeMode === "light";
  const isDark = !isLight;

  // Next 12 hours tasks logic
  const todaysTasks = tasks && selectedDate ? tasks.filter((t) => t.date === selectedDate) : [];
  const currentMinutes = currentTime.getHours() * 60 + currentTime.getMinutes();
  const next12HoursTasks = todaysTasks
    .filter((task) => {
      if (!task.startTime || !task.endTime) return false;
      const [sh, sm] = task.startTime.split(":").map(Number);
      const startMinutes = sh * 60 + sm;
      return startMinutes >= currentMinutes && startMinutes <= currentMinutes + 720;
    })
    .sort((a, b) => {
      const [ah, am] = a.startTime.split(":").map(Number);
      const [bh, bm] = b.startTime.split(":").map(Number);
      return (ah * 60 + am) - (bh * 60 + bm);
    });

  const displayTasks = next12HoursTasks.length > 0
    ? next12HoursTasks
    : [...todaysTasks].sort((a, b) => {
        const [ah, am] = a.startTime.split(":").map(Number);
        const [bh, bm] = b.startTime.split(":").map(Number);
        return (ah * 60 + am) - (bh * 60 + bm);
      });

  const countdownProgressColor = getProgressColorWidget(completionPercent);

  return (
    <div className={`border rounded-3xl p-6 shadow-xl space-y-5 transition-colors duration-300 relative overflow-hidden ${
      isLight ? "bg-white border-slate-200 text-black" : "bg-[#161B22] border-slate-800 text-white"
    }`}>
      {/* Absolute ambient glow in dark mode */}
      {!isLight && (
        <div 
          className="absolute -top-12 -right-12 w-32 h-32 rounded-full blur-3xl opacity-20 pointer-events-none transition-colors duration-500"
          style={{ backgroundColor: countdownProgressColor }}
        />
      )}

      <div className={`flex flex-col sm:flex-row justify-between sm:items-center border-b pb-3 gap-2 ${
        isLight ? "border-slate-100" : "border-slate-800/60"
      }`}>
        <div>
          <h3 className="font-extrabold text-[11px] sm:text-xs flex items-center gap-1.5 uppercase tracking-widest text-rose-500">
            <Calendar className="w-4 h-4 text-rose-500 animate-pulse" /> Target Exam Countdown
          </h3>
          <p className={`text-[10px] font-semibold mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
            Exam Date: {new Date(`${targetExamDate}T${targetExamTime || "00:00"}`).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })} at {targetExamTime || "00:00"}
          </p>
        </div>
        <div 
          className="flex items-center gap-1.5 border rounded-lg px-2.5 py-1 text-[10px] font-extrabold uppercase self-start sm:self-auto shadow-xs transition-all duration-500"
          style={{ 
            backgroundColor: `${countdownProgressColor}15`, 
            borderColor: `${countdownProgressColor}30`,
            color: countdownProgressColor 
          }}
        >
          <Flame className="w-3.5 h-3.5 animate-bounce" /> {completionPercent}% Prepared
        </div>
      </div>

      {/* Countdown Grid */}
      <div className="grid grid-cols-4 gap-2.5 sm:gap-4 max-w-xl mx-auto">
        {[
          { label: "Days", value: timeLeft.days, color: "text-rose-500", glow: "rgba(239, 68, 68, 0.15)" },
          { label: "Hours", value: timeLeft.hours, color: "text-indigo-500 dark:text-indigo-400", glow: "rgba(99, 102, 241, 0.15)" },
          { label: "Minutes", value: timeLeft.minutes, color: "text-amber-500 dark:text-amber-400", glow: "rgba(245, 158, 11, 0.15)" },
          { label: "Seconds", value: timeLeft.seconds, color: "text-emerald-500 dark:text-emerald-400", glow: "rgba(16, 185, 129, 0.15)" }
        ].map((item) => (
          <div
            key={item.label}
            className={`border p-3.5 sm:p-5 rounded-2xl flex flex-col items-center justify-center text-center shadow-xs transition-all duration-300 transform hover:scale-102 ${
              isLight ? "bg-slate-50/50 border-slate-200" : "bg-slate-950/40 border-slate-800"
            }`}
            style={{
              boxShadow: !isLight ? `0 4px 20px -2px ${item.glow}` : undefined
            }}
          >
            <span className={`text-xl sm:text-3.5xl font-black font-mono tracking-widest ${item.color}`}>
              {String(item.value).padStart(2, "0")}
            </span>
            <span className={`text-[8px] sm:text-[9px] uppercase font-black tracking-widest mt-1 ${
              isLight ? "text-slate-400" : "text-slate-500"
            }`}>
              {item.label}
            </span>
          </div>
        ))}
      </div>

      {/* Grid container for Curriculum progress and Next 12 hours list */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Curriculum progress line */}
        <div className={`border p-4 rounded-2xl flex flex-col justify-center space-y-3 transition-colors duration-300 ${
          isLight ? "bg-slate-50 border-slate-200" : "bg-slate-950/30 border-slate-800"
        }`}>
          <div className="space-y-1">
            <div className="flex justify-between items-center text-xs">
              <span className={`font-bold flex items-center gap-1.5 ${isLight ? "text-slate-600" : "text-slate-400"}`}>
                <Award className="w-4 h-4" style={{ color: countdownProgressColor }} /> Syllabus Coverage
              </span>
              <span 
                className="font-black font-mono transition-colors duration-500"
                style={{ color: countdownProgressColor }}
              >
                {completionPercent}%
              </span>
            </div>
            <div className={`w-full h-2.5 rounded-full overflow-hidden p-0.5 ${isLight ? "bg-slate-200" : "bg-slate-950"}`}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ 
                  width: `${completionPercent}%`,
                  backgroundColor: countdownProgressColor,
                  boxShadow: `0 0 8px ${countdownProgressColor}`
                }}
              />
            </div>
          </div>
          <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 leading-relaxed">
            Completed <strong style={{ color: countdownProgressColor }}>{completedTopics}</strong> out of <strong className="text-indigo-400">{totalTopics}</strong> topics in your curriculum. Keep moving forward to reach your target master goal!
          </div>
        </div>

        {/* Upcoming Tasks in Countdown widget */}
        <div className={`border p-4 rounded-2xl flex flex-col justify-between transition-colors duration-300 ${
          isLight ? "bg-slate-50 border-slate-200" : "bg-slate-950/30 border-slate-800"
        }`}>
          <div className="w-full">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1 mb-2">
              <Zap className="w-3.5 h-3.5 text-indigo-400" /> Upcoming (Next 12 Hours)
            </span>
            <div className="space-y-1.5 max-h-[100px] overflow-y-auto pr-0.5" style={{ scrollbarWidth: 'none' }}>
              {displayTasks.length > 0 ? (
                displayTasks.map((task) => (
                  <div
                    key={task.id}
                    className={`flex items-center gap-2 p-1.5 rounded-xl border transition-all ${
                      isLight 
                        ? "bg-white border-slate-200 shadow-xs text-black" 
                        : "bg-slate-900 border-white/5 shadow-xs text-white"
                    }`}
                  >
                    {/* Left: Time and task name */}
                    <span className="text-[8.5px] font-mono font-bold text-[#4F46E5] dark:text-indigo-400 shrink-0">
                      {task.startTime} - {task.endTime}
                    </span>
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: task.color || "#4F46E5" }} />
                      <span className="text-[9.5px] font-bold text-slate-700 dark:text-slate-200 truncate">
                        {task.title}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-[9.5px] text-slate-500 font-semibold italic text-center py-2">
                  No tasks scheduled in next 12 hours
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Micro Tips */}
      <p className={`text-[11px] font-semibold border rounded-xl p-3 text-center italic transition-colors duration-300 ${
        isLight ? "bg-indigo-50/50 border-indigo-100 text-indigo-700" : "bg-indigo-950/20 border-indigo-900/30 text-indigo-300"
      }`}>
        {activeTip}
      </p>
    </div>
  );
};


// ==========================================
// 3. StudyTimerStopwatchWidget
// ==========================================
interface StudyTimerStopwatchWidgetProps {
  studyRecords: StudyRecord[];
  setStudyRecords: React.Dispatch<React.SetStateAction<StudyRecord[]>>;
  themeMode?: string;
}

export const StudyTimerStopwatchWidget: React.FC<StudyTimerStopwatchWidgetProps> = ({
  studyRecords,
  setStudyRecords,
  themeMode
}) => {
  const [activeTab, setActiveTab] = useState<"stopwatch" | "timer">("stopwatch");
  const [isRunning, setIsRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  // Timer configuration
  const [timerPreset, setTimerPreset] = useState(1500); // 25 minutes default
  const [customMinutes, setCustomMinutes] = useState("25");

  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // Keep tracking seconds
  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        setElapsed((prev) => {
          if (activeTab === "timer") {
            if (prev <= 1) {
              setIsRunning(false);
              // Trigger trigger notification
              alert("🎯 Study Session Timer Completed! Awesome focus. Click OK to log your study block.");
              handleSaveSession(timerPreset);
              return 0;
            }
            return prev - 1;
          } else {
            return prev + 1;
          }
        });
      }, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning, activeTab, timerPreset]);

  // Handle Tab change
  const handleTabChange = (tab: "stopwatch" | "timer") => {
    setIsRunning(false);
    setActiveTab(tab);
    setElapsed(tab === "timer" ? timerPreset : 0);
  };

  // Preset Selection
  const applyPreset = (minutes: number) => {
    setIsRunning(false);
    setTimerPreset(minutes * 60);
    setElapsed(minutes * 60);
    setCustomMinutes(String(minutes));
  };

  const handleCustomMinutesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, "");
    setCustomMinutes(val);
    const mins = Number(val);
    if (mins > 0 && activeTab === "timer") {
      setIsRunning(false);
      setTimerPreset(mins * 60);
      setElapsed(mins * 60);
    }
  };

  // Reset clock
  const handleReset = () => {
    setIsRunning(false);
    setElapsed(activeTab === "timer" ? timerPreset : 0);
  };

  // Helper formatting
  const formatTime = (totalSeconds: number) => {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  // Save Session logic
  const handleSaveSession = (durationToSaveOverride?: number) => {
    const durationToSave = durationToSaveOverride || (activeTab === "timer" ? timerPreset - elapsed : elapsed);
    if (durationToSave <= 2) {
      alert("⏱️ Session too short to save! Study at least 3 seconds.");
      return;
    }

    const now = new Date();
    const timestampStr = now.toLocaleTimeString("en-US", { hour12: false });

    const newRecord: StudyRecord = {
      id: Date.now().toString(),
      date: getTodayDateString(),
      type: activeTab,
      durationSeconds: durationToSave,
      timestamp: timestampStr
    };

    setStudyRecords((prev) => [newRecord, ...prev]);
    alert(`🎉 Saved ${formatTime(durationToSave)} of studying successfully!`);
    handleReset();
  };

  // Compute percentage remaining (for Timer mode)
  const percentRemaining = activeTab === "timer" ? (elapsed / timerPreset) * 100 : 0;

  const isLight = themeMode === "light";

  return (
    <div className={`border rounded-3xl p-6 shadow-xl space-y-4 transition-colors duration-300 ${
      isLight ? "bg-white border-slate-200 text-black" : "bg-[#161B22] border-slate-800 text-white"
    }`}>
      <div className={`flex justify-between items-center border-b pb-3 ${
        isLight ? "border-slate-100" : "border-slate-800/60"
      }`}>
        <div className={`flex gap-1.5 p-1 rounded-xl border ${
          isLight ? "bg-slate-50 border-slate-200" : "bg-slate-950 border-slate-800"
        }`}>
          <button
            onClick={() => handleTabChange("stopwatch")}
            className={`text-[10px] font-black uppercase py-1.5 px-3 rounded-lg transition-all cursor-pointer ${
              activeTab === "stopwatch"
                ? "bg-indigo-600 text-white"
                : isLight
                  ? "text-slate-500 hover:text-slate-900"
                  : "text-slate-400 hover:text-white"
            }`}
          >
            Stopwatch
          </button>
          <button
            onClick={() => handleTabChange("timer")}
            className={`text-[10px] font-black uppercase py-1.5 px-3 rounded-lg transition-all cursor-pointer ${
              activeTab === "timer"
                ? "bg-indigo-600 text-white"
                : isLight
                  ? "text-slate-500 hover:text-slate-900"
                  : "text-slate-400 hover:text-white"
            }`}
          >
            Pomodoro Timer
          </button>
        </div>
        <span className="flex items-center gap-1.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-500 dark:text-indigo-400 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider font-mono">
          <Clock className="w-3 h-3 animate-spin" style={{ animationDuration: isRunning ? "3s" : "0s" }} /> Live Study Session
        </span>
      </div>

      <div className="grid md:grid-cols-2 gap-6 items-center">
        {/* Big Counter Visual Block */}
        <div className={`flex flex-col items-center justify-center p-6 rounded-2xl border relative shadow-inner ${
          isLight ? "bg-slate-50 border-slate-200" : "bg-slate-950/20 border-slate-800"
        }`}>
          {activeTab === "timer" && isRunning && (
            <div className={`absolute inset-x-0 bottom-0 h-1 overflow-hidden rounded-b-2xl ${
              isLight ? "bg-slate-100" : "bg-slate-900"
            }`}>
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-indigo-600 transition-all duration-1000"
                style={{ width: `${percentRemaining}%` }}
              />
            </div>
          )}

          <div className={`text-4xl sm:text-5xl font-black font-mono tracking-widest leading-none ${
            isLight ? "text-black" : "text-slate-100"
          }`}>
            {formatTime(elapsed)}
          </div>
          <span className={`text-[10px] font-extrabold uppercase tracking-widest mt-2 ${
            isLight ? "text-slate-400" : "text-slate-500"
          }`}>
            {activeTab === "stopwatch" ? "Elapsed Study Time" : "Time Remaining"}
          </span>

          {/* Active control buttons */}
          <div className="flex gap-2.5 mt-5">
            <button
              onClick={() => setIsRunning(!isRunning)}
              className={`p-3 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                isRunning
                  ? "bg-amber-600 hover:bg-amber-500 text-white shadow-md"
                  : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-md"
              }`}
              title={isRunning ? "Pause" : "Start"}
            >
              {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
            </button>

            <button
              onClick={handleReset}
              className={`p-3 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-95 border ${
                isLight
                  ? "bg-white hover:bg-slate-100 text-slate-600 border-slate-200 shadow-xs"
                  : "bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700"
              }`}
              title="Reset"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              onClick={() => handleSaveSession()}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full flex items-center justify-center gap-1.5 text-xs font-black transition-all cursor-pointer active:scale-95 shadow-md"
              title="Log Study Block"
            >
              <Save className="w-3.5 h-3.5" /> Save Session
            </button>
          </div>
        </div>

        {/* Configuration Column */}
        <div className="space-y-4 flex flex-col justify-center">
          {activeTab === "timer" ? (
            <div className="space-y-3">
              <span className={`text-[10px] font-black uppercase tracking-widest block ${
                isLight ? "text-slate-500" : "text-slate-400"
              }`}>
                Choose Pomodoro Target Focus Block:
              </span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: "25m", val: 25 },
                  { label: "50m", val: 50 },
                  { label: "90m", val: 90 }
                ].map((p) => (
                  <button
                    key={p.label}
                    onClick={() => applyPreset(p.val)}
                    className={`py-2 px-2.5 rounded-xl border font-black text-xs transition-all cursor-pointer text-center ${
                      timerPreset === p.val * 60
                        ? "bg-indigo-600 border-indigo-500 text-white shadow-sm"
                        : isLight
                          ? "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                          : "bg-slate-900/50 border-slate-800 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Custom Input */}
              <div className="space-y-1">
                <label className={`text-[9px] font-extrabold uppercase tracking-widest block ${
                  isLight ? "text-slate-500" : "text-slate-400"
                }`}>
                  Custom Study Minutes
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customMinutes}
                    onChange={handleCustomMinutesChange}
                    placeholder="Enter minutes"
                    className={`flex-1 px-3 py-2 text-xs rounded-xl font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500 ${
                      isLight
                        ? "bg-white border border-slate-200 text-slate-800"
                        : "bg-slate-950/40 border border-slate-800 text-white"
                    }`}
                  />
                  <span className={`text-xs self-center font-bold font-mono ${
                    isLight ? "text-slate-500" : "text-slate-400"
                  }`}>mins</span>
                </div>
              </div>
            </div>
          ) : (
            <div className={`p-4 border rounded-2xl space-y-2 transition-colors duration-300 ${
              isLight ? "bg-slate-50 border-slate-100" : "bg-slate-950/40 border-slate-800"
            }`}>
              <h4 className="text-[10px] font-black uppercase tracking-widest text-indigo-500 dark:text-indigo-400 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-indigo-550" /> Stopwatch Study Guide
              </h4>
              <p className={`text-xs leading-relaxed font-semibold ${
                isLight ? "text-slate-500" : "text-slate-400"
              }`}>
                Start the clock when you open your book or syllabus topic. Pause for coffee breaks, and click **Save Session** when you finish. Every saved block will automatically count towards your total study streak!
              </p>
            </div>
          )}

          {/* Quick Stats Summary */}
          <div className={`border-t pt-3 flex items-center justify-between ${
            isLight ? "border-slate-100" : "border-slate-800/40"
          }`}>
            <span className={`text-[10px] uppercase font-black tracking-wider ${
              isLight ? "text-slate-400" : "text-slate-500"
            }`}>
              Recorded Blocks Today
            </span>
            <span className={`text-xs font-black font-mono ${
              isLight ? "text-slate-600" : "text-slate-300"
            }`}>
              {studyRecords.filter((rec) => rec.date === getTodayDateString()).length} Sessions Logged
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
