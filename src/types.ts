export interface Subtopic {
  id: string;
  name: string;
  completed: boolean;
}

export interface Topic {
  id: string;
  name: string;
  completed: boolean;
  subtopics: Subtopic[];
}

export interface Subject {
  id: string;
  name: string;
  color: string;
  topics: Topic[];
}

export interface CalendarTask {
  id: string;
  title: string;
  allDay: boolean;
  date: string; // YYYY-MM-DD (Start Date)
  endDate?: string; // YYYY-MM-DD (End Date)
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  durationHours: number;
  color: string;
  repeat: "one-time" | "daily" | "weekly" | "monthly";
  repeatDays?: number[]; // 0 = Sunday, 1 = Monday, etc.
  repeatDates?: number[]; // 1 to 31
  repeatHours?: number[]; // Hours of daily repeat (1 to 24)
  specificDates?: string[]; // Specific dates selected on 12-month calendar (YYYY-MM-DD)
  repeatLimitType?: "forever" | "until_date" | "number_of_events";
  repeatUntilDate?: string; // YYYY-MM-DD
  repeatEventCount?: number;
  reminder: string; // e.g. "none", "10m", "30m", "1h"
  location?: string;
  description?: string;
  completed: boolean;
  alarmSound?: string; // custom alarm sound for this specific task
  order?: number; // custom daily priority ordering
}

export interface FlashcardQuestion {
  questionText: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface SolvedSession {
  id: string;
  date: string;
  subject: string;
  topic: string;
  examName: string;
  language: string;
  mode?: "quiz" | "flashcard" | "notes"; // Tracks the study mode
  notes?: string[]; // Optional 1-liner notes list
  questions: {
    questionText: string;
    options: string[];
    userAnswerIndex: number; // -1 if skipped / timed out
    correctIndex: number;
    explanation: string;
  }[];
}

export interface StudyRecord {
  id: string;
  date: string;
  type: "timer" | "stopwatch";
  durationSeconds: number;
  timestamp: string; // e.g. 14:32:00
}

export interface AppConfig {
  themeColor: string; // Primary Tailwind color class prefix (e.g., "blue", "indigo", "violet", "emerald")
  language: string; // Default search / Assistant language
  sectographView: "6H" | "12H" | "24H";
  themeMode: "dark" | "light"; // "dark" or "light"
  lightPreset: "slate" | "rose" | "mint" | "amber" | "sky" | "lavender" | "coral" | "teal" | "lime" | "custom"; // light theme preset
  customLightColor?: string; // custom hex color
  alarmSound?: string; // e.g. "tutu", "chime", "radar", "retro", "resonance"
}

export function getThemeAccent(config: AppConfig) {
  if (config.themeMode === "light") {
    switch (config.lightPreset) {
      case "coral":
        return {
          text: "text-orange-600",
          bg: "bg-orange-600",
          border: "border-orange-300",
          bgLight: "bg-orange-50",
          hoverBg: "hover:bg-orange-50",
          hoverText: "hover:text-orange-700",
          selectedBg: "bg-orange-700 text-white border-orange-700 shadow-md font-extrabold cursor-pointer"
        };
      case "teal":
        return {
          text: "text-teal-600",
          bg: "bg-teal-600",
          border: "border-teal-300",
          bgLight: "bg-teal-50",
          hoverBg: "hover:bg-teal-50",
          hoverText: "hover:text-teal-700",
          selectedBg: "bg-teal-700 text-white border-teal-700 shadow-md font-extrabold cursor-pointer"
        };
      case "lime":
        return {
          text: "text-lime-600",
          bg: "bg-lime-600",
          border: "border-lime-300",
          bgLight: "bg-lime-50",
          hoverBg: "hover:bg-lime-50",
          hoverText: "hover:text-lime-700",
          selectedBg: "bg-lime-700 text-white border-lime-700 shadow-md font-extrabold cursor-pointer"
        };
      case "rose":
        return {
          text: "text-rose-600",
          bg: "bg-rose-600",
          border: "border-rose-300",
          bgLight: "bg-rose-50",
          hoverBg: "hover:bg-rose-50",
          hoverText: "hover:text-rose-700",
          selectedBg: "bg-rose-700 text-white border-rose-700 shadow-md font-extrabold cursor-pointer"
        };
      case "mint":
        return {
          text: "text-emerald-600",
          bg: "bg-emerald-600",
          border: "border-emerald-300",
          bgLight: "bg-emerald-50",
          hoverBg: "hover:bg-emerald-50",
          hoverText: "hover:text-emerald-700",
          selectedBg: "bg-emerald-700 text-white border-emerald-700 shadow-md font-extrabold cursor-pointer"
        };
      case "amber":
        return {
          text: "text-amber-600",
          bg: "bg-amber-600",
          border: "border-amber-300",
          bgLight: "bg-amber-50",
          hoverBg: "hover:bg-amber-50",
          hoverText: "hover:text-amber-700",
          selectedBg: "bg-amber-700 text-white border-amber-700 shadow-md font-extrabold cursor-pointer"
        };
      case "sky":
        return {
          text: "text-sky-600",
          bg: "bg-sky-600",
          border: "border-sky-300",
          bgLight: "bg-sky-50",
          hoverBg: "hover:bg-sky-50",
          hoverText: "hover:text-sky-700",
          selectedBg: "bg-sky-700 text-white border-sky-700 shadow-md font-extrabold cursor-pointer"
        };
      case "lavender":
        return {
          text: "text-purple-600",
          bg: "bg-purple-600",
          border: "border-purple-300",
          bgLight: "bg-purple-50",
          hoverBg: "hover:bg-purple-50",
          hoverText: "hover:text-purple-700",
          selectedBg: "bg-purple-700 text-white border-purple-700 shadow-md font-extrabold cursor-pointer"
        };
      case "custom":
        return {
          text: "text-[var(--theme-accent-text)]",
          bg: "bg-[var(--theme-accent-bg)]",
          border: "border-[var(--theme-accent-border)]",
          bgLight: "bg-[var(--theme-accent-bg-light)]",
          hoverBg: "hover:bg-[var(--theme-accent-bg-light)]",
          hoverText: "hover:text-[var(--theme-accent-text-hover)]",
          selectedBg: "bg-[var(--theme-accent-bg-selected)] text-white border-[var(--theme-accent-bg-selected)] shadow-md font-extrabold cursor-pointer"
        };
      default: // slate
        return {
          text: "text-slate-600",
          bg: "bg-slate-600",
          border: "border-slate-300",
          bgLight: "bg-slate-50",
          hoverBg: "hover:bg-slate-50",
          hoverText: "hover:text-slate-700",
          selectedBg: "bg-slate-700 text-white border-slate-700 shadow-md font-extrabold cursor-pointer"
        };
    }
  } else {
    // Dark mode accents
    switch (config.themeColor) {
      case "emerald":
        return {
          text: "text-emerald-400",
          bg: "bg-emerald-600",
          border: "border-emerald-500/30",
          bgLight: "bg-emerald-500/10",
          hoverBg: "hover:bg-emerald-500/10",
          hoverText: "hover:text-emerald-300",
          selectedBg: "bg-emerald-700 text-white border-emerald-500 shadow-md font-extrabold cursor-pointer"
        };
      case "rose":
        return {
          text: "text-rose-400",
          bg: "bg-rose-600",
          border: "border-rose-500/30",
          bgLight: "bg-rose-500/10",
          hoverBg: "hover:bg-rose-500/10",
          hoverText: "hover:text-rose-300",
          selectedBg: "bg-rose-700 text-white border-rose-500 shadow-md font-extrabold cursor-pointer"
        };
      case "sky":
        return {
          text: "text-sky-400",
          bg: "bg-sky-600",
          border: "border-sky-500/30",
          bgLight: "bg-sky-500/10",
          hoverBg: "hover:bg-sky-500/10",
          hoverText: "hover:text-sky-300",
          selectedBg: "bg-sky-700 text-white border-sky-500 shadow-md font-extrabold cursor-pointer"
        };
      case "amber":
        return {
          text: "text-amber-400",
          bg: "bg-amber-600",
          border: "border-amber-500/30",
          bgLight: "bg-amber-500/10",
          hoverBg: "hover:bg-amber-500/10",
          hoverText: "hover:text-amber-300",
          selectedBg: "bg-amber-700 text-white border-amber-500 shadow-md font-extrabold cursor-pointer"
        };
      case "violet":
        return {
          text: "text-violet-400",
          bg: "bg-violet-600",
          border: "border-violet-500/30",
          bgLight: "bg-violet-500/10",
          hoverBg: "hover:bg-violet-500/10",
          hoverText: "hover:text-violet-300",
          selectedBg: "bg-violet-700 text-white border-violet-500 shadow-md font-extrabold cursor-pointer"
        };
      default: // indigo
        return {
          text: "text-indigo-400",
          bg: "bg-indigo-600",
          border: "border-indigo-500/30",
          bgLight: "bg-indigo-500/10",
          hoverBg: "hover:bg-indigo-500/10",
          hoverText: "hover:text-indigo-300",
          selectedBg: "bg-indigo-700 text-white border-indigo-500 shadow-md font-extrabold cursor-pointer"
        };
    }
  }
}

/**
 * Checks if a scheduled task should appear or repeat on a specific date (YYYY-MM-DD)
 */
export function isTaskActiveOnDate(task: CalendarTask, dateStr: string): boolean {
  // A recurring task starts from its set starting date
  if (task.date > dateStr) {
    return false;
  }
  
  if (task.repeat === "one-time") {
    return task.date === dateStr;
  }

  // Check Repeat Limit: Until Date
  if (task.repeatLimitType === "until_date" && task.repeatUntilDate) {
    if (dateStr > task.repeatUntilDate) {
      return false;
    }
  }

  let isMatch = false;

  if (task.repeat === "daily") {
    isMatch = true;
  } else {
    // Parse dateStr safely
    const parts = dateStr.split("-").map(Number); // [YYYY, MM, DD]
    if (parts.length < 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) {
      return false;
    }
    const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);

    if (task.repeat === "weekly") {
      const dayOfWeek = dateObj.getDay(); // 0-6 (Sunday is 0)
      if (task.repeatDays && task.repeatDays.length > 0) {
        isMatch = task.repeatDays.includes(dayOfWeek);
      } else {
        const startParts = task.date.split("-").map(Number);
        if (startParts.length >= 3) {
          const startDate = new Date(startParts[0], startParts[1] - 1, startParts[2]);
          isMatch = startDate.getDay() === dayOfWeek;
        }
      }
    } else if (task.repeat === "monthly") {
      if (task.specificDates && task.specificDates.length > 0) {
        isMatch = task.specificDates.includes(dateStr);
      } else {
        const dayOfMonth = dateObj.getDate(); // 1-31
        if (task.repeatDates && task.repeatDates.length > 0) {
          isMatch = task.repeatDates.includes(dayOfMonth);
        } else {
          const startParts = task.date.split("-").map(Number);
          if (startParts.length >= 3) {
            isMatch = startParts[2] === dayOfMonth;
          }
        }
      }
    }
  }

  if (!isMatch) return false;

  // Check Repeat Limit: For a number of events
  if (task.repeatLimitType === "number_of_events" && task.repeatEventCount && task.repeatEventCount > 0) {
    let count = 0;
    const current = new Date(task.date + "T00:00:00");
    const target = new Date(dateStr + "T00:00:00");

    while (current <= target) {
      const curYear = current.getFullYear();
      const curMonth = String(current.getMonth() + 1).padStart(2, "0");
      const curDay = String(current.getDate()).padStart(2, "0");
      const curStr = `${curYear}-${curMonth}-${curDay}`;

      let subMatch = false;
      if (task.repeat === "daily") subMatch = true;
      else if (task.repeat === "weekly") {
        const dow = current.getDay();
        if (task.repeatDays && task.repeatDays.length > 0) subMatch = task.repeatDays.includes(dow);
        else {
          const sp = task.date.split("-").map(Number);
          if (sp.length >= 3) subMatch = new Date(sp[0], sp[1] - 1, sp[2]).getDay() === dow;
        }
      } else if (task.repeat === "monthly") {
        if (task.specificDates && task.specificDates.length > 0) subMatch = task.specificDates.includes(curStr);
        else {
          const dom = current.getDate();
          if (task.repeatDates && task.repeatDates.length > 0) subMatch = task.repeatDates.includes(dom);
          else {
            const sp = task.date.split("-").map(Number);
            if (sp.length >= 3) subMatch = sp[2] === dom;
          }
        }
      }

      if (subMatch) {
        count++;
        if (curStr === dateStr) {
          return count <= task.repeatEventCount;
        }
      }
      current.setDate(current.getDate() + 1);
    }
  }

  return true;
}

export interface UserProfile {
  phoneNumber: string;
  aadhaarNumber: string;
  pin: string;
  name: string;
  dob: string;
  photoUrl: string;
  gmail: string;
}

export interface CustomAchievementTask {
  id: string;
  title: string;
  description: string;
  category: "custom" | "task" | "syllabus" | "practice" | "duration" | "streak";
  iconName: string;
  color: string;
  currentProgress: number;
  maxProgress: number;
  progressUnit: string;
  xp: number;
  completed: boolean;
  claimed: boolean;
  createdAt: string;
  completedAt?: string;
  autoIncrementType?: "none" | "calendar_task" | "syllabus_topic" | "quiz_session" | "study_minutes";
}

export function expandRecurringTasks(tasks: CalendarTask[], dateStr: string): CalendarTask[] {
  const result: CalendarTask[] = [];
  
  for (const t of tasks) {
    if (!isTaskActiveOnDate(t, dateStr)) {
      continue;
    }
    
    // If it's a daily repeated task and contains repeatHours
    if (t.repeat === "daily" && t.repeatHours && t.repeatHours.length > 0) {
      // Find the start/end minutes from the original task
      const [startH, startM] = (t.startTime || "00:00").split(":").map(Number);
      const m = isNaN(startM) ? 0 : startM;
      
      const [endH, endM] = (t.endTime || "01:00").split(":").map(Number);
      const durationM = !isNaN(startH) && !isNaN(endH) && !isNaN(startM) && !isNaN(endM)
        ? (endH * 60 + endM) - (startH * 60 + startM)
        : 60;
        
      t.repeatHours.forEach((hour) => {
        // hour is 1 to 24
        // 24 -> 0 (midnight)
        const jsHour = hour === 24 ? 0 : hour;
        
        const shStr = String(jsHour).padStart(2, "0") + ":" + String(m).padStart(2, "0");
        const totalEndMin = jsHour * 60 + m + durationM;
        const ehStr = String(Math.floor(totalEndMin / 60) % 24).padStart(2, "0") + ":" + String(totalEndMin % 60).padStart(2, "0");
        
        result.push({
          ...t,
          startTime: shStr,
          endTime: ehStr,
          // Generate a virtual id so react doesn't complain about duplicate keys
          id: `${t.id}-vh-${hour}`
        });
      });
    } else {
      result.push(t);
    }
  }
  
  return result;
}

