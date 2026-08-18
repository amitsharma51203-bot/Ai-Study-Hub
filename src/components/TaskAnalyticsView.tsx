import React, { useState, useMemo } from "react";
import { CalendarTask, StudyRecord, SolvedSession, AppConfig, isTaskActiveOnDate } from "../types";
import { getTodayDateString } from "../data";
import {
  TrendingUp,
  Clock,
  CheckCircle2,
  Sparkles,
  Zap,
  Calendar,
  BarChart3,
  Sun,
  Sunrise,
  Sunset,
  Moon,
  Award,
  Filter,
  CheckSquare,
  HelpCircle,
  Lightbulb,
  ArrowUpRight,
  Flame,
  Target
} from "lucide-react";
import { motion } from "motion/react";

const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAYS_FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface DistributionPillar {
  id: string;
  label: string;
  subLabel?: string;
  tooltipTitle: string;
  tasksCount: number;
  completedTasks: number;
  studyMinutes: number;
  score: number;
  isPeak: boolean;
  hasData: boolean;
}

interface TaskAnalyticsViewProps {
  tasks: CalendarTask[];
  studyRecords: StudyRecord[];
  solvedSessions: SolvedSession[];
  config: AppConfig;
  onNavigateToScheduler?: () => void;
  onNavigateToTimer?: () => void;
}

export const TaskAnalyticsView: React.FC<TaskAnalyticsViewProps> = ({
  tasks,
  studyRecords,
  solvedSessions,
  config,
  onNavigateToScheduler,
  onNavigateToTimer
}) => {
  const [timeFilter, setTimeFilter] = useState<"all" | "30days" | "7days" | "today">("all");

  // Helper date string generator
  const getPastDateStr = (daysAgo: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  // Dynamic Date Range Calculation & Titles
  const dateRangeInfo = useMemo(() => {
    const todayStr = getTodayDateString();

    let targetDates: string[] = [];
    let distributionTitle = "All-Time Productivity Distribution";
    let filterLabel = "All Time";
    let distributionSubtitle = "30-period productivity distribution across your entire study history";
    let peakBadgeLabel = "Peak Period";

    if (timeFilter === "today") {
      targetDates = [todayStr];
      distributionTitle = "Today Productivity Distribution";
      filterLabel = "Today";
      distributionSubtitle = `24-hour hourly completed tasks & focus study minutes for today (${todayStr})`;
      peakBadgeLabel = "Peak Hour";
    } else if (timeFilter === "7days") {
      // Past 7 days chronologically from 6 days ago to today
      targetDates = Array.from({ length: 7 }, (_, i) => getPastDateStr(6 - i));
      distributionTitle = "7-Day Productivity Distribution";
      filterLabel = "Past 7 Days";
      distributionSubtitle = `Daily productivity distribution across the past 7 days (ending today)`;
      peakBadgeLabel = "Peak Day";
    } else if (timeFilter === "30days") {
      // Past 30 days chronologically from 29 days ago to today
      targetDates = Array.from({ length: 30 }, (_, i) => getPastDateStr(29 - i));
      distributionTitle = "30-Day Productivity Distribution";
      filterLabel = "Past 30 Days";
      distributionSubtitle = `Daily productivity distribution across the past 30 days (30 daily pillars)`;
      peakBadgeLabel = "Peak Day";
    }

    return {
      todayStr,
      targetDates,
      distributionTitle,
      filterLabel,
      distributionSubtitle,
      peakBadgeLabel
    };
  }, [timeFilter]);

  // Filter datasets based on selected time window
  const filteredData = useMemo(() => {
    const { targetDates } = dateRangeInfo;

    const isDateInRange = (dateStr?: string) => {
      if (!dateStr) return false;
      const clean = dateStr.split("T")[0];
      if (timeFilter === "all") return true;
      return targetDates.includes(clean);
    };

    // Filter tasks
    const matchedTasks = tasks.filter((t) => {
      if (timeFilter === "all") return true;
      if (t.repeat === "one-time") {
        return isDateInRange(t.date);
      }
      // For recurring tasks, check if it was active on any of the target dates in the window
      return targetDates.some((d) => isTaskActiveOnDate(t, d));
    });

    const matchedRecords = studyRecords.filter((r) => isDateInRange(r.date));
    const matchedSessions = solvedSessions.filter((s) => isDateInRange(s.date));

    return {
      tasks: matchedTasks,
      studyRecords: matchedRecords,
      solvedSessions: matchedSessions
    };
  }, [tasks, studyRecords, solvedSessions, timeFilter, dateRangeInfo]);

  // Comprehensive Productivity Analytics Computation
  const analytics = useMemo(() => {
    const { tasks: fTasks, studyRecords: fRecords, solvedSessions: fSessions } = filteredData;

    const completedTasks = fTasks.filter((t) => t.completed);
    const totalTasksCount = fTasks.length;
    const completedTasksCount = completedTasks.length;
    const completionRate = totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;

    // Total study duration from records
    const totalStudySeconds = fRecords.reduce((acc, r) => acc + (r.durationSeconds || 0), 0);
    const totalStudyHours = (totalStudySeconds / 3600).toFixed(1);

    // ==========================================
    // DYNAMIC PILLARS GENERATION (24 / 7 / 30 / 30)
    // ==========================================
    const pillars: DistributionPillar[] = [];

    if (timeFilter === "today") {
      // 24 Pillars (0 to 23 hours of today)
      const todayStr = dateRangeInfo.todayStr;
      const activeTodayTasks = tasks.filter((t) =>
        t.repeat === "one-time" ? t.date === todayStr : isTaskActiveOnDate(t, todayStr)
      );
      const activeTodayRecords = studyRecords.filter((r) => r.date === todayStr);

      for (let h = 0; h < 24; h++) {
        let tCount = 0;
        let cCount = 0;
        let sMins = 0;

        activeTodayTasks.forEach((task) => {
          if (task.startTime) {
            const [th] = task.startTime.split(":").map(Number);
            if (th === h) {
              tCount += 1;
              if (task.completed) cCount += 1;
            }
          }
        });

        activeTodayRecords.forEach((rec) => {
          if (rec.timestamp) {
            const [rh] = rec.timestamp.split(":").map(Number);
            if (rh === h) {
              sMins += Math.round((rec.durationSeconds || 0) / 60);
            }
          } else if (h === 12) {
            sMins += Math.round((rec.durationSeconds || 0) / 60);
          }
        });

        const score = cCount * 12 + sMins;
        const hour12 = h === 0 ? "12 AM" : h === 12 ? "12 PM" : h > 12 ? `${h - 12} PM` : `${h} AM`;

        pillars.push({
          id: `hour-${h}`,
          label: hour12,
          tooltipTitle: `${hour12} Hour Slot (${todayStr})`,
          tasksCount: tCount,
          completedTasks: cCount,
          studyMinutes: sMins,
          score,
          isPeak: false,
          hasData: score > 0
        });
      }
    } else if (timeFilter === "7days") {
      // 7 Pillars: Past 7 Days (e.g., Sat, Sun, Mon, Tue, Wed, Thu, Fri)
      dateRangeInfo.targetDates.forEach((dateStr) => {
        const d = new Date(dateStr + "T12:00:00");
        const dayShort = DAYS_SHORT[d.getDay()];
        const dayFull = DAYS_FULL[d.getDay()];
        const dayNum = d.getDate();
        const monthShort = MONTHS_SHORT[d.getMonth()];

        const dayTasks = tasks.filter((t) =>
          t.repeat === "one-time" ? t.date === dateStr : isTaskActiveOnDate(t, dateStr)
        );
        const dayCompleted = dayTasks.filter((t) => t.completed).length;
        const dayRecords = studyRecords.filter((r) => r.date === dateStr);
        const dayStudyMins = dayRecords.reduce(
          (acc, r) => acc + Math.round((r.durationSeconds || 0) / 60),
          0
        );
        const score = dayCompleted * 12 + dayStudyMins;

        pillars.push({
          id: `day7-${dateStr}`,
          label: dayShort,
          subLabel: `${dayNum} ${monthShort}`,
          tooltipTitle: `${dayFull}, ${dayNum} ${monthShort} ${d.getFullYear()}`,
          tasksCount: dayTasks.length,
          completedTasks: dayCompleted,
          studyMinutes: dayStudyMins,
          score,
          isPeak: false,
          hasData: score > 0
        });
      });
    } else if (timeFilter === "30days") {
      // 30 Pillars: Past 30 Days (30 daily pillars)
      dateRangeInfo.targetDates.forEach((dateStr) => {
        const d = new Date(dateStr + "T12:00:00");
        const dayNum = String(d.getDate());
        const monthShort = MONTHS_SHORT[d.getMonth()];

        const dayTasks = tasks.filter((t) =>
          t.repeat === "one-time" ? t.date === dateStr : isTaskActiveOnDate(t, dateStr)
        );
        const dayCompleted = dayTasks.filter((t) => t.completed).length;
        const dayRecords = studyRecords.filter((r) => r.date === dateStr);
        const dayStudyMins = dayRecords.reduce(
          (acc, r) => acc + Math.round((r.durationSeconds || 0) / 60),
          0
        );
        const score = dayCompleted * 12 + dayStudyMins;

        pillars.push({
          id: `day30-${dateStr}`,
          label: dayNum,
          subLabel: monthShort,
          tooltipTitle: `${d.getDate()} ${monthShort} ${d.getFullYear()}`,
          tasksCount: dayTasks.length,
          completedTasks: dayCompleted,
          studyMinutes: dayStudyMins,
          score,
          isPeak: false,
          hasData: score > 0
        });
      });
    } else {
      // "all" Time: Total timeline divided into 30 even pillars
      const allDates: string[] = [];
      tasks.forEach((t) => t.date && allDates.push(t.date));
      studyRecords.forEach((r) => r.date && allDates.push(r.date));
      solvedSessions.forEach((s) => s.date && allDates.push(s.date));

      const today = new Date();
      let minDate = new Date();
      minDate.setDate(today.getDate() - 30);

      if (allDates.length > 0) {
        allDates.sort();
        const earliest = new Date(allDates[0] + "T00:00:00");
        if (!isNaN(earliest.getTime()) && earliest.getTime() < minDate.getTime()) {
          minDate = earliest;
        }
      }

      const totalSpanMs = Math.max(today.getTime() - minDate.getTime(), 30 * 24 * 3600 * 1000);
      const bucketMs = totalSpanMs / 30;

      for (let i = 0; i < 30; i++) {
        const bucketStart = new Date(minDate.getTime() + i * bucketMs);
        const bucketEnd = new Date(minDate.getTime() + (i + 1) * bucketMs);

        const bucketStartStr = `${bucketStart.getFullYear()}-${String(bucketStart.getMonth() + 1).padStart(2, "0")}-${String(bucketStart.getDate()).padStart(2, "0")}`;
        const bucketEndStr = `${bucketEnd.getFullYear()}-${String(bucketEnd.getMonth() + 1).padStart(2, "0")}-${String(bucketEnd.getDate()).padStart(2, "0")}`;

        let tCount = 0;
        let cCount = 0;
        let sMins = 0;

        tasks.forEach((t) => {
          if (t.date && t.date >= bucketStartStr && t.date <= bucketEndStr) {
            tCount += 1;
            if (t.completed) cCount += 1;
          }
        });

        studyRecords.forEach((r) => {
          if (r.date && r.date >= bucketStartStr && r.date <= bucketEndStr) {
            sMins += Math.round((r.durationSeconds || 0) / 60);
          }
        });

        const score = cCount * 12 + sMins;
        const shortStart = `${bucketStart.getDate()} ${MONTHS_SHORT[bucketStart.getMonth()]}`;
        const shortEnd = `${bucketEnd.getDate()} ${MONTHS_SHORT[bucketEnd.getMonth()]}`;

        pillars.push({
          id: `all-bucket-${i}`,
          label: `${i + 1}`,
          subLabel: shortStart,
          tooltipTitle: `${shortStart} – ${shortEnd}`,
          tasksCount: tCount,
          completedTasks: cCount,
          studyMinutes: sMins,
          score,
          isPeak: false,
          hasData: score > 0
        });
      }
    }

    // Find and mark peak pillar
    let maxPillarScore = 0;
    let peakPillarIdx = -1;
    pillars.forEach((p, idx) => {
      if (p.score > maxPillarScore) {
        maxPillarScore = p.score;
        peakPillarIdx = idx;
      }
    });

    if (peakPillarIdx >= 0 && maxPillarScore > 0) {
      pillars[peakPillarIdx].isPeak = true;
    }

    // Peak Hour calculation for Time-of-day profile
    const hourlyCompletions = new Array(24).fill(0);
    const hourlyStudyMinutes = new Array(24).fill(0);
    const hourlyTaskCounts = new Array(24).fill(0);

    completedTasks.forEach((task) => {
      if (task.startTime) {
        const [h] = task.startTime.split(":").map(Number);
        if (!isNaN(h) && h >= 0 && h < 24) {
          hourlyCompletions[h] += 1;
          hourlyTaskCounts[h] += 1;
        }
      }
    });

    fRecords.forEach((rec) => {
      if (rec.timestamp) {
        const [h] = rec.timestamp.split(":").map(Number);
        if (!isNaN(h) && h >= 0 && h < 24) {
          hourlyStudyMinutes[h] += Math.round((rec.durationSeconds || 0) / 60);
        }
      } else {
        hourlyStudyMinutes[12] += Math.round((rec.durationSeconds || 0) / 60);
      }
    });

    const hourlyScores = new Array(24).fill(0);
    for (let i = 0; i < 24; i++) {
      hourlyScores[i] = hourlyCompletions[i] * 12 + hourlyStudyMinutes[i];
    }

    let peakHour = 10;
    let maxHScore = -1;
    for (let i = 0; i < 24; i++) {
      if (hourlyScores[i] > maxHScore) {
        maxHScore = hourlyScores[i];
        peakHour = i;
      }
    }

    // Time-of-Day Windows Breakdown
    const windowData = {
      earlyMorning: { name: "Early Morning", range: "05:00 - 09:00", tasks: 0, studyMins: 0, score: 0 },
      morning: { name: "Morning", range: "09:00 - 13:00", tasks: 0, studyMins: 0, score: 0 },
      afternoon: { name: "Afternoon", range: "13:00 - 17:00", tasks: 0, studyMins: 0, score: 0 },
      evening: { name: "Evening", range: "17:00 - 21:00", tasks: 0, studyMins: 0, score: 0 },
      night: { name: "Night", range: "21:00 - 05:00", tasks: 0, studyMins: 0, score: 0 }
    };

    for (let h = 0; h < 24; h++) {
      const tCount = hourlyTaskCounts[h];
      const sMins = hourlyStudyMinutes[h];
      const sc = hourlyScores[h];

      if (h >= 5 && h < 9) {
        windowData.earlyMorning.tasks += tCount;
        windowData.earlyMorning.studyMins += sMins;
        windowData.earlyMorning.score += sc;
      } else if (h >= 9 && h < 13) {
        windowData.morning.tasks += tCount;
        windowData.morning.studyMins += sMins;
        windowData.morning.score += sc;
      } else if (h >= 13 && h < 17) {
        windowData.afternoon.tasks += tCount;
        windowData.afternoon.studyMins += sMins;
        windowData.afternoon.score += sc;
      } else if (h >= 17 && h < 21) {
        windowData.evening.tasks += tCount;
        windowData.evening.studyMins += sMins;
        windowData.evening.score += sc;
      } else {
        windowData.night.tasks += tCount;
        windowData.night.studyMins += sMins;
        windowData.night.score += sc;
      }
    }

    const totalWindowScore = Object.values(windowData).reduce((sum, w) => sum + w.score, 0) || 1;

    let peakWindowKey: string = "morning";
    let maxWinScore = -1;
    (Object.keys(windowData) as Array<keyof typeof windowData>).forEach((key) => {
      if (windowData[key].score > maxWinScore) {
        maxWinScore = windowData[key].score;
        peakWindowKey = key;
      }
    });

    const peakWindowObj = windowData[peakWindowKey as keyof typeof windowData];
    const peakWindowPercent = Math.round((peakWindowObj.score / totalWindowScore) * 100);

    let profileTitle = "Balanced Scholar 🎯";
    let profileDesc = "You maintain steady productivity spread across multiple times of day.";
    if (peakWindowKey === "earlyMorning") {
      profileTitle = "Dawn Achiever 🌅";
      profileDesc = "You thrive during quiet early mornings before distraction sets in.";
    } else if (peakWindowKey === "morning") {
      profileTitle = "Morning Power Scholar ☀️";
      profileDesc = "Your mind is sharpest mid-morning. You tackle high-priority blocks with maximum efficiency.";
    } else if (peakWindowKey === "afternoon") {
      profileTitle = "Afternoon Sprint Master 🌤️";
      profileDesc = "You hit your stride in the afternoon hours, maintaining focus when others slow down.";
    } else if (peakWindowKey === "evening") {
      profileTitle = "Evening Focus Specialist 🌇";
      profileDesc = "You perform best in the late afternoon & evening after regular hours.";
    } else if (peakWindowKey === "night") {
      profileTitle = "Night Owl Dynamo 🌙";
      profileDesc = "You unlock peak focus late at night in uninterrupted focus blocks.";
    }

    // Day of Week Breakdown
    const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const dayTaskCounts = new Array(7).fill(0);
    const dayCompletedCounts = new Array(7).fill(0);

    fTasks.forEach((task) => {
      if (task.date) {
        const d = new Date(task.date + "T12:00:00");
        let dayIdx = d.getDay() - 1;
        if (dayIdx < 0) dayIdx = 6;
        if (dayIdx >= 0 && dayIdx < 7) {
          dayTaskCounts[dayIdx] += 1;
          if (task.completed) {
            dayCompletedCounts[dayIdx] += 1;
          }
        }
      }
    });

    let bestDayIdx = 0;
    let maxDayCompleted = -1;
    for (let i = 0; i < 7; i++) {
      if (dayCompletedCounts[i] > maxDayCompleted) {
        maxDayCompleted = dayCompletedCounts[i];
        bestDayIdx = i;
      }
    }

    return {
      totalTasksCount,
      completedTasksCount,
      completionRate,
      totalStudyHours,
      pillars,
      maxPillarScore,
      peakPillarIdx,
      hourlyScores,
      hourlyCompletions,
      hourlyStudyMinutes,
      peakHour,
      windowData,
      peakWindowKey,
      peakWindowObj,
      peakWindowPercent,
      profileTitle,
      profileDesc,
      daysOfWeek,
      dayTaskCounts,
      dayCompletedCounts,
      bestDayName: daysOfWeek[bestDayIdx],
      bestDayCount: maxDayCompleted
    };
  }, [filteredData, timeFilter, dateRangeInfo, tasks, studyRecords, solvedSessions]);

  const formatHourLabel = (h: number) => {
    if (h === 0) return "12 AM";
    if (h === 12) return "12 PM";
    return h > 12 ? `${h - 12} PM` : `${h} AM`;
  };

  const isLight = config.themeMode === "light";

  return (
    <div className="space-y-6 w-full max-w-7xl mx-auto">
      {/* Top Header & Range Filters */}
      <div className={`p-5 sm:p-6 rounded-3xl border shadow-md transition-all ${
        isLight
          ? "bg-white border-slate-200 text-slate-900 shadow-slate-100/80"
          : "bg-[#161B22] border-slate-800 text-white shadow-black/40"
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-xs">
                <BarChart3 className="w-5 h-5 animate-pulse" />
              </div>
              <h2 className="text-lg sm:text-xl font-black uppercase tracking-tight flex items-center gap-2">
                <span>Task Analytics &amp; Peak Productivity</span>
              </h2>
            </div>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Data-driven insights from your completed tasks and logged focus timer sessions
            </p>
          </div>

          {/* Time Window Switcher */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-900/90 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 gap-1 self-start md:self-auto shadow-inner">
            {(
              [
                { id: "all", label: "All Time" },
                { id: "30days", label: "Past 30 Days" },
                { id: "7days", label: "Past 7 Days" },
                { id: "today", label: "Today" }
              ] as const
            ).map((filter) => (
              <button
                key={`analytics-filter-${filter.id}`}
                onClick={() => setTimeFilter(filter.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  timeFilter === filter.id
                    ? "bg-indigo-600 text-white shadow-md scale-105"
                    : "text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400"
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        {/* Core Quick Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-slate-100 dark:border-slate-800/80">
          <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-900/40">
            <span className="text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300 block">
              Task Completion Rate
            </span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-xl sm:text-2xl font-black font-mono text-indigo-600 dark:text-indigo-400">
                {analytics.completionRate}%
              </span>
              <span className="text-[10px] font-bold text-slate-500">
                ({analytics.completedTasksCount}/{analytics.totalTasksCount})
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-900/40">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 block">
              Focus Study Time
            </span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-xl sm:text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                {analytics.totalStudyHours}h
              </span>
              <span className="text-[10px] font-bold text-slate-500">Logged</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-900/40">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300 block">
              Peak Focus Slot
            </span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-sm sm:text-base font-black text-amber-600 dark:text-amber-400 truncate">
                {formatHourLabel(analytics.peakHour)} – {formatHourLabel((analytics.peakHour + 2) % 24)}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200/60 dark:border-purple-900/40">
            <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 dark:text-purple-300 block">
              Most Active Day
            </span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-sm sm:text-base font-black text-purple-600 dark:text-purple-300 truncate">
                {analytics.bestDayName}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Hero Recommendation Callout */}
      <div className="p-6 rounded-3xl border-2 border-indigo-500/50 bg-gradient-to-r from-indigo-950 via-slate-900 to-purple-950 text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 bg-indigo-500/20 border border-indigo-400/30 px-3 py-1 rounded-full text-indigo-300 text-xs font-black uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-indigo-300 animate-spin" />
              <span>Smart Productivity Suggestion</span>
            </div>

            <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2">
              <span>{analytics.profileTitle}</span>
            </h3>

            <p className="text-sm text-slate-200 font-medium leading-relaxed">
              Based on your activity, you reach maximum focus during{" "}
              <strong className="text-emerald-300 font-black">
                {analytics.peakWindowObj.name} ({analytics.peakWindowObj.range})
              </strong>
              , accounting for <strong className="text-indigo-300 font-black">{analytics.peakWindowPercent}%</strong> of your peak completion output.
            </p>

            <div className="p-3 rounded-2xl bg-white/10 border border-white/15 text-xs font-bold text-slate-100 flex items-start gap-2.5">
              <Lightbulb className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>
                <strong>Actionable Scheduling Advice:</strong> Schedule your hardest subjects or long study blocks during{" "}
                <span className="text-amber-200 font-black">{analytics.peakWindowObj.range}</span>. Save lighter tasks or revision for off-peak hours!
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2 shrink-0 w-full md:w-auto">
            {onNavigateToScheduler && (
              <button
                onClick={onNavigateToScheduler}
                className="w-full px-5 py-3 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white rounded-2xl text-xs font-black shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-95"
              >
                <Calendar className="w-4 h-4" />
                <span>Schedule Peak Tasks</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            )}
            {onNavigateToTimer && (
              <button
                onClick={onNavigateToTimer}
                className="w-full px-5 py-3 bg-slate-800/90 hover:bg-slate-700 text-slate-200 rounded-2xl text-xs font-black border border-slate-700 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <Clock className="w-4 h-4 text-emerald-400" />
                <span>Start Focus Timer</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Dynamic Peak Productivity Heat Chart */}
      <div className={`p-6 rounded-3xl border shadow-md transition-all ${
        isLight
          ? "bg-white border-slate-200 text-slate-900 shadow-slate-100/80"
          : "bg-[#161B22] border-slate-800 text-white shadow-black/40"
      }`}>
        <div className="flex flex-col sm:flex-row justify-between sm:items-center pb-4 border-b border-slate-100 dark:border-slate-800 gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-extrabold text-sm sm:text-base uppercase tracking-wider flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                <Clock className="w-4 h-4" /> {dateRangeInfo.distributionTitle}
              </h3>
              <span className="text-[9.5px] font-black uppercase px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 shadow-xs">
                {analytics.pillars.length} Pillars ({dateRangeInfo.filterLabel})
              </span>
            </div>
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {dateRangeInfo.distributionSubtitle}
            </p>
          </div>

          <div className="flex items-center gap-3 text-[10px] font-black uppercase tracking-wider shrink-0">
            <span className="flex items-center gap-1 text-emerald-500">
              <span className="w-2.5 h-2.5 rounded bg-emerald-500 shadow-xs" /> {dateRangeInfo.peakBadgeLabel}
            </span>
            <span className="flex items-center gap-1 text-indigo-500">
              <span className="w-2.5 h-2.5 rounded bg-indigo-500 shadow-xs" /> Normal Output
            </span>
          </div>
        </div>

        {/* Dynamic Pillars Chart Container */}
        <div className="mt-6 pt-2">
          {analytics.totalTasksCount === 0 && Number(analytics.totalStudyHours) === 0 && (
            <div className="mb-4 p-3 rounded-2xl bg-indigo-950/30 border border-indigo-500/30 text-center text-xs text-indigo-300 font-bold flex items-center justify-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400 animate-pulse" />
              <span>No completed tasks or timer logs found for {dateRangeInfo.filterLabel.toLowerCase()}. Schedule tasks or run focus timers to populate your chart!</span>
            </div>
          )}

          <div className="h-44 flex items-end justify-between gap-1 sm:gap-1.5 px-1">
            {analytics.pillars.map((pillar) => {
              const maxSc = Math.max(analytics.maxPillarScore, 1);
              const heightPercent = Math.max(Math.round((pillar.score / maxSc) * 100), 6);
              const isPeak = pillar.isPeak;
              const hasData = pillar.hasData;

              return (
                <div
                  key={pillar.id}
                  className="flex-1 flex flex-col items-center group relative h-full justify-end"
                >
                  {/* Tooltip on hover */}
                  <div className="absolute -top-14 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-950 text-white text-[10px] font-bold p-2.5 rounded-xl shadow-xl z-30 pointer-events-none whitespace-nowrap border border-slate-700">
                    <p className="font-black text-indigo-300">{pillar.tooltipTitle}</p>
                    <p className="text-[9px]">Completed Tasks: {pillar.completedTasks} / {pillar.tasksCount}</p>
                    <p className="text-[9px]">Focus Study Time: {pillar.studyMinutes} mins</p>
                    {isPeak && <p className="text-[8.5px] text-emerald-400 font-black mt-0.5">🌟 {dateRangeInfo.peakBadgeLabel}</p>}
                  </div>

                  {/* Bar element */}
                  <div
                    style={{ height: `${heightPercent}%` }}
                    className={`w-full rounded-t-lg transition-all duration-300 ${
                      isPeak
                        ? "bg-gradient-to-t from-emerald-600 to-emerald-400 shadow-md shadow-emerald-500/30 scale-105"
                        : hasData
                        ? "bg-indigo-600 dark:bg-indigo-500 group-hover:bg-indigo-400"
                        : isLight
                        ? "bg-slate-100 group-hover:bg-slate-200"
                        : "bg-slate-800/60 group-hover:bg-slate-800"
                    }`}
                  />
                </div>
              );
            })}
          </div>

          {/* Dynamic Labels Under Pillars */}
          {timeFilter === "7days" ? (
            <div className="grid grid-cols-7 text-center text-[10px] font-mono font-bold text-slate-400 mt-3 pt-2 border-t border-slate-100 dark:border-slate-800/60">
              {analytics.pillars.map((pillar) => (
                <div key={`label-${pillar.id}`} className="flex flex-col items-center">
                  <span className={`uppercase font-black text-[10.5px] ${pillar.isPeak ? "text-emerald-400 font-extrabold" : "text-slate-200"}`}>
                    {pillar.label}
                  </span>
                  {pillar.subLabel && (
                    <span className="text-[8.5px] text-slate-500">
                      {pillar.subLabel}
                    </span>
                  )}
                </div>
              ))}
            </div>
          ) : timeFilter === "30days" ? (
            <div className="flex justify-between text-[9px] font-mono font-bold text-slate-400 mt-2 px-1 border-t border-slate-100 dark:border-slate-800/60 pt-2">
              {analytics.pillars.filter((_, i) => i === 0 || i === 5 || i === 11 || i === 17 || i === 23 || i === 29).map((pillar) => (
                <span key={`label30-${pillar.id}`} className="flex flex-col items-center">
                  <span className="text-slate-300">{pillar.label} {pillar.subLabel}</span>
                </span>
              ))}
            </div>
          ) : timeFilter === "today" ? (
            <div className="flex justify-between text-[9px] font-mono font-bold text-slate-400 mt-2 px-1 border-t border-slate-100 dark:border-slate-800/60 pt-2">
              <span>12 AM</span>
              <span>4 AM</span>
              <span>8 AM</span>
              <span>12 PM</span>
              <span>4 PM</span>
              <span>8 PM</span>
              <span>11 PM</span>
            </div>
          ) : (
            <div className="flex justify-between text-[9px] font-mono font-bold text-slate-400 mt-2 px-1 border-t border-slate-100 dark:border-slate-800/60 pt-2">
              {analytics.pillars.filter((_, i) => i === 0 || i === 7 || i === 14 || i === 21 || i === 29).map((pillar) => (
                <span key={`labelall-${pillar.id}`} className="flex flex-col items-center">
                  <span className="text-slate-300">{pillar.subLabel}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Time-of-Day Windows Grid & Day of Week Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
        {/* Time of Day Breakdown Cards */}
        <div className={`md:col-span-7 p-6 rounded-3xl border shadow-md flex flex-col justify-between transition-all ${
          isLight
            ? "bg-white border-slate-200 text-slate-900 shadow-slate-100/80"
            : "bg-[#161B22] border-slate-800 text-white shadow-black/40"
        }`}>
          <div>
            <h3 className="font-extrabold text-xs uppercase tracking-widest text-indigo-600 dark:text-indigo-400 mb-4 flex items-center gap-2">
              <Sun className="w-4 h-4 text-amber-500" /> Time-of-Day Performance Breakdown
            </h3>

            <div className="space-y-3">
              {[
                { key: "earlyMorning", icon: Sunrise, name: "Early Morning (05:00 - 09:00)", color: "#f59e0b" },
                { key: "morning", icon: Sun, name: "Morning (09:00 - 13:00)", color: "#10b981" },
                { key: "afternoon", icon: Sun, name: "Afternoon (13:00 - 17:00)", color: "#3b82f6" },
                { key: "evening", icon: Sunset, name: "Evening (17:00 - 21:00)", color: "#8b5cf6" },
                { key: "night", icon: Moon, name: "Night (21:00 - 05:00)", color: "#ec4899" }
              ].map((win) => {
                const wObj = analytics.windowData[win.key as keyof typeof analytics.windowData];
                const Icon = win.icon;
                const isPeakWin = win.key === analytics.peakWindowKey;

                return (
                  <div
                    key={`win-card-${win.key}`}
                    className={`p-3.5 rounded-2xl border transition-all ${
                      isLight
                        ? "bg-slate-50 border-slate-200/80 hover:bg-slate-100/80"
                        : "bg-slate-900/60 border-slate-800 hover:bg-slate-900"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-black">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="p-1.5 rounded-xl text-white shrink-0"
                          style={{ backgroundColor: win.color }}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-slate-900 dark:text-slate-100">{win.name}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-slate-500">
                          {wObj.tasks} tasks • {wObj.studyMins} mins
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden mt-2.5">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(wObj.score * 2, 100)}%`,
                          backgroundColor: win.color
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Day of Week Consistency Matrix */}
        <div className={`md:col-span-5 p-6 rounded-3xl border shadow-md flex flex-col justify-between transition-all ${
          isLight
            ? "bg-white border-slate-200 text-slate-900 shadow-slate-100/80"
            : "bg-[#161B22] border-slate-800 text-white shadow-black/40"
        }`}>
          <div>
            <h3 className="font-extrabold text-xs uppercase tracking-widest text-purple-600 dark:text-purple-400 mb-1 flex items-center gap-2">
              <Calendar className="w-4 h-4" /> Day-of-Week Consistency
            </h3>
            <p className="text-[10px] text-slate-500 font-bold mb-4">
              Task completions across the 7 days of the week
            </p>

            <div className="space-y-2">
              {analytics.daysOfWeek.map((dayName, idx) => {
                const count = analytics.dayCompletedCounts[idx];
                const total = analytics.dayTaskCounts[idx];
                const isBest = dayName === analytics.bestDayName && count > 0;

                return (
                  <div
                    key={`dow-${dayName}`}
                    className={`flex items-center justify-between p-2.5 rounded-xl border text-xs transition-all ${
                      isBest
                        ? "bg-purple-500/10 border-purple-500/40 text-purple-900 dark:text-purple-200"
                        : isLight
                        ? "bg-slate-50 border-slate-200 text-slate-800"
                        : "bg-slate-900/40 border-slate-800 text-slate-200"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-bold w-20">{dayName}</span>
                      {isBest && (
                        <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-600 text-white shadow-2xs">
                          🔥 Top Day
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 font-mono font-bold text-xs">
                      <span className="text-purple-600 dark:text-purple-400 font-black">
                        {count} completed
                      </span>
                      {total > 0 && (
                        <span className="text-[10px] text-slate-400">
                          ({Math.round((count / total) * 100)}%)
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-[10px] text-slate-500 font-bold flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-500 shrink-0" />
            <span>
              Tip: Keep your streak active by completing at least 1 task on every day of the week!
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
