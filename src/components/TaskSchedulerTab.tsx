import React, { useState } from "react";
import { CalendarTask, isTaskActiveOnDate, expandRecurringTasks } from "../types";
import { Plus, Check, Clock, MapPin, AlignLeft, RefreshCw, Bell, Save, Trash2, Calendar, CheckSquare, Square, Share2, Edit2, CalendarCheck, Smartphone, Download, Volume2, Upload, Trash, ToggleLeft, ToggleRight, Folder, FolderOpen, Menu, ChevronLeft, ChevronRight, X, GripVertical, ArrowUp, ArrowDown, FileText, ListTodo, StickyNote, CheckCircle2, Palette, Tag } from "lucide-react";
import { getTodayDateString, alarmSoundsList } from "../data";
import { playAlarmSound } from "../utils/audio";
import { CustomColorPicker } from "./CustomColorPicker";
import { saveCustomSound, deleteCustomSound, CustomSoundMetadata } from "../utils/customSoundsDb";
import { formatTimeTo12Hour, formatTimeRangeTo12Hour, addHoursToTime, calculateDurationHours, calculateDateTimeDuration, getCurrentTimeHHMM } from "../utils/timeFormat";
import { SectographEventTimePicker } from "./SectographEventTimePicker";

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

interface TaskSchedulerTabProps {
  tasks: CalendarTask[];
  setTasks: React.Dispatch<React.SetStateAction<CalendarTask[]>>;
  selectedDate: string;
  setSelectedDate: React.Dispatch<React.SetStateAction<string>>;
  isAlarmPlaying?: boolean;
  playTuTuAlarm?: (soundId?: string) => void;
  config?: any;
  remindersEnabled: boolean;
  setRemindersEnabled: (enabled: boolean) => void;
  customSounds: CustomSoundMetadata[];
  refreshCustomSounds: () => Promise<void>;
}

export const TaskSchedulerTab: React.FC<TaskSchedulerTabProps> = ({
  tasks,
  setTasks,
  selectedDate,
  setSelectedDate,
  isAlarmPlaying = false,
  playTuTuAlarm = () => {},
  config,
  remindersEnabled,
  setRemindersEnabled,
  customSounds,
  refreshCustomSounds
}) => {
  // State for show/hide edit panel
  const [isEditingMode, setIsEditingMode] = useState(false);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<string | null>(null);

  // Form Fields
  const [title, setTitle] = useState("");
  const [allDay, setAllDay] = useState(false);
  const [taskDate, setTaskDate] = useState(selectedDate);
  const [endDate, setEndDate] = useState(selectedDate);
  const [startTime, setStartTime] = useState(() => getCurrentTimeHHMM());
  const [endTime, setEndTime] = useState(() => addHoursToTime(getCurrentTimeHHMM(), 1));
  const [durationHours, setDurationHours] = useState(1);
  const [color, setColor] = useState("#3b82f6");
  const [repeat, setRepeat] = useState<"one-time" | "daily" | "weekly" | "monthly">("one-time");
  const [repeatLimitType, setRepeatLimitType] = useState<"forever" | "until_date" | "number_of_events">("forever");
  const [repeatUntilDate, setRepeatUntilDate] = useState<string>(selectedDate);
  const [repeatEventCount, setRepeatEventCount] = useState<number | "">(10);
  const [repeatDays, setRepeatDays] = useState<number[]>([]);
  const [repeatDates, setRepeatDates] = useState<number[]>([]);
  const [repeatHours, setRepeatHours] = useState<number[]>([]);
  const [specificDates, setSpecificDates] = useState<string[]>([]);
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear());
  const [reminder, setReminder] = useState("10m");
  const [alarmSound, setAlarmSound] = useState("tutu");
  const [testSoundId, setTestSoundId] = useState("tutu");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");

  // Drag and Drop state for daily task list reordering
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverTaskId, setDragOverTaskId] = useState<string | null>(null);

  // Full Calendar Modal States
  const [isFullCalendarOpen, setIsFullCalendarOpen] = useState(false);
  const [calendarViewMode, setCalendarViewMode] = useState<"monthly" | "weekly" | "yearly">("monthly");
  const [isCalendarMenuOpen, setIsCalendarMenuOpen] = useState(false);
  
  const initSelParts = selectedDate.split("-").map(Number);
  const [viewYear, setViewYear] = useState<number>(!isNaN(initSelParts[0]) ? initSelParts[0] : new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(!isNaN(initSelParts[1]) ? initSelParts[1] - 1 : new Date().getMonth());

  const colorOptions = [
    { label: "Teal", value: "#2dd4bf" },
    { label: "Red", value: "#f87171" },
    { label: "Blue", value: "#60a5fa" },
    { label: "Emerald", value: "#34d399" },
    { label: "Indigo", value: "#6366f1" },
    { label: "Amber", value: "#f59e0b" },
    { label: "Pink", value: "#ec4899" },
    { label: "Violet", value: "#8b5cf6" }
  ];

  // Open task editor for creating
  const openCreateEditor = () => {
    setActiveTaskId(null);
    setTitle("");
    setAllDay(false);
    setTaskDate(selectedDate);
    setEndDate(selectedDate);
    const nowTime = getCurrentTimeHHMM();
    const oneHourAfter = addHoursToTime(nowTime, 1);
    setStartTime(nowTime);
    setEndTime(oneHourAfter);
    setDurationHours(1);
    setColor("#2dd4bf");
    setRepeat("one-time");
    setRepeatLimitType("forever");
    setRepeatUntilDate(selectedDate);
    setRepeatEventCount(10);
    
    // Default to the current selected date's day of week/month
    const parts = selectedDate.split("-").map(Number);
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
      const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
      setRepeatDays([dateObj.getDay()]);
      setRepeatDates([dateObj.getDate()]);
    } else {
      setRepeatDays([1]); // Default Monday
      setRepeatDates([1]); // Default 1st
    }
    setRepeatHours([]);
    setSpecificDates([]);
    
    setReminder("10m");
    setAlarmSound(config?.alarmSound || "tutu");
    setLocation("");
    setDescription("");
    setIsEditingMode(true);
  };

  // Open task editor for editing
  const openEditEditor = (task: CalendarTask) => {
    const actualId = task.id.includes("-vh-") ? task.id.split("-vh-")[0] : task.id;
    const actualTask = tasks.find(t => t.id === actualId) || task;

    setActiveTaskId(actualTask.id);
    setTitle(actualTask.title);
    setAllDay(actualTask.allDay);
    setTaskDate(actualTask.date);
    setEndDate(actualTask.endDate || actualTask.date);
    setStartTime(actualTask.startTime);
    setEndTime(actualTask.endTime);
    setDurationHours(actualTask.durationHours);
    setColor(actualTask.color);
    setRepeat(actualTask.repeat);
    setRepeatLimitType(actualTask.repeatLimitType || "forever");
    setRepeatUntilDate(actualTask.repeatUntilDate || actualTask.date);
    setRepeatEventCount(actualTask.repeatEventCount || 10);
    setRepeatDays(actualTask.repeatDays || []);
    setRepeatDates(actualTask.repeatDates || []);
    setRepeatHours(actualTask.repeatHours || []);
    setSpecificDates(actualTask.specificDates || []);
    setReminder(actualTask.reminder);
    setAlarmSound(actualTask.alarmSound || config?.alarmSound || "tutu");
    setLocation(actualTask.location || "");
    setDescription(actualTask.description || "");
    setIsEditingMode(true);
  };

  const [isImporting, setIsImporting] = useState(false);
  const [showImportedSounds, setShowImportedSounds] = useState(false);

  const handleSoundUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      alert("Please choose an audio file under 15MB for optimal memory performance.");
      return;
    }

    setIsImporting(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const customId = "custom_" + Date.now();
      const displayName = "📂 " + file.name.replace(/\.[^/.]+$/, ""); // strip extension
      
      await saveCustomSound(customId, displayName, file.type, arrayBuffer);
      await refreshCustomSounds();
      setShowImportedSounds(true);
      
      // Select newly imported sound
      setAlarmSound(customId);
      setTestSoundId(customId);
      
      alert(`Imported "${file.name}" successfully! You can now select it in the reminder sounds.`);
    } catch (err) {
      console.error("Failed to import custom sound:", err);
      alert("Failed to load audio file. Please try another audio file (MP3, WAV, etc.)");
    } finally {
      setIsImporting(false);
    }
  };

  const handleDeleteCustomSound = async (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete the custom sound: "${name}"?`)) {
      try {
        await deleteCustomSound(id);
        await refreshCustomSounds();
        if (alarmSound === id) {
          setAlarmSound("tutu");
        }
        if (testSoundId === id) {
          setTestSoundId("tutu");
        }
      } catch (err) {
        console.error("Failed to delete custom sound:", err);
      }
    }
  };

  const [notificationPermission, setNotificationPermission] = useState<string>(
    typeof Notification !== "undefined" ? Notification.permission : "default"
  );

  // Request browser Notification permission
  const requestNotificationPermission = () => {
    if (typeof Notification !== "undefined") {
      Notification.requestPermission().then((permission) => {
        setNotificationPermission(permission);
        if (permission === "granted") {
          try {
            const n = new Notification("Notifications Enabled! 🔔", {
              body: "You will now receive persistent WhatsApp-style alarm alerts for your study schedules. Click to test!",
              icon: "https://cdn-icons-png.flaticon.com/512/3119/3119338.png",
              badge: "https://cdn-icons-png.flaticon.com/512/1827/1827379.png",
              vibrate: [200, 100, 200],
              requireInteraction: true,
            } as any);
            n.onclick = () => {
              window.focus();
            };
          } catch (e) {
            console.error("Failed to show initial notification", e);
          }
        }
      });
    }
  };

  // Play custom synthesized audio chime using Web Audio API
  const playGentleChime = () => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6 (ascending beautiful arpeggio)
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.12);
        
        gain.gain.setValueAtTime(0.15, ctx.currentTime + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.12 + 0.35);
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        
        osc.start(ctx.currentTime + idx * 0.12);
        osc.stop(ctx.currentTime + idx * 0.12 + 0.45);
      });
    } catch (err) {
      console.error("Failed to play synthesized chime", err);
    }
  };

  // Download custom .ics file with precise recurrence rules (RRULE) for native calendars
  const downloadIcsFile = (task: CalendarTask) => {
    const formatToIcalTime = (dateStr: string, timeStr: string) => {
      const cleanDate = dateStr.replace(/-/g, "");
      const cleanTime = timeStr.replace(/:/g, "") + "00";
      return `${cleanDate}T${cleanTime}`;
    };

    const dtStart = formatToIcalTime(task.date, task.startTime);
    const dtEnd = formatToIcalTime(task.date, task.endTime);

    let rrule = "";
    if (task.repeat === "daily") {
      rrule = "RRULE:FREQ=DAILY\r\n";
    } else if (task.repeat === "weekly") {
      const dayAbbreviations = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
      let daysStr = "";
      if (task.repeatDays && task.repeatDays.length > 0) {
        daysStr = task.repeatDays.map(d => dayAbbreviations[d]).join(",");
      } else {
        const parts = task.date.split("-").map(Number);
        const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
        daysStr = dayAbbreviations[dateObj.getDay()];
      }
      rrule = `RRULE:FREQ=WEEKLY;BYDAY=${daysStr}\r\n`;
    } else if (task.repeat === "monthly") {
      let datesStr = "";
      if (task.repeatDates && task.repeatDates.length > 0) {
        datesStr = task.repeatDates.join(",");
      } else {
        const parts = task.date.split("-").map(Number);
        datesStr = String(parts[2]);
      }
      rrule = `RRULE:FREQ=MONTHLY;BYMONTHDAY=${datesStr}\r\n`;
    }

    let valarm = "";
    if (task.reminder && task.reminder !== "none") {
      let trigger = "-PT10M";
      if (task.reminder === "5m") trigger = "-PT5M";
      else if (task.reminder === "30m") trigger = "-PT30M";
      else if (task.reminder === "1h") trigger = "-PT1H";
      
      valarm = `BEGIN:VALARM\r\nTRIGGER:${trigger}\r\nACTION:DISPLAY\r\nDESCRIPTION:Reminder: ${task.title}\r\nEND:VALARM\r\n`;
    }

    const uid = `${task.id}@aistudyhub.app`;
    const dtStamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

    const icsContent = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//AI Study Hub//Syllabus Assistant//EN",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:${uid}`,
      `DTSTAMP:${dtStamp}`,
      `SUMMARY:${task.title}`,
      `DESCRIPTION:${task.description || ""}`,
      `LOCATION:${task.location || ""}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      rrule.trim(),
      valarm.trim(),
      "END:VEVENT",
      "END:VCALENDAR"
    ].filter(line => line.trim() !== "").join("\r\n");

    const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `${task.title.replace(/\s+/g, "_")}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };



  // Handle start date changes: updates start date and computes actual duration to end date/time
  const handleStartDateChange = (newStartDate: string) => {
    setTaskDate(newStartDate);
    const targetEndDate = endDate && endDate >= newStartDate ? endDate : newStartDate;
    if (targetEndDate !== endDate) {
      setEndDate(targetEndDate);
    }
    const calculatedDuration = calculateDateTimeDuration(newStartDate, startTime, targetEndDate, endTime);
    setDurationHours(calculatedDuration);
  };

  // Handle end date changes: updates end date and computes actual duration from start date/time
  const handleEndDateChange = (newEndDate: string) => {
    setEndDate(newEndDate);
    const calculatedDuration = calculateDateTimeDuration(taskDate, startTime, newEndDate, endTime);
    setDurationHours(calculatedDuration);
  };

  // Handle start time changes: updates start time independently and computes actual duration to end date/time
  const handleStartTimeChange = (newStartTime: string) => {
    setStartTime(newStartTime);
    const calculatedDuration = calculateDateTimeDuration(taskDate, newStartTime, endDate || taskDate, endTime);
    setDurationHours(calculatedDuration);
  };

  // Handle end time changes: updates end time independently and computes actual duration from start date/time
  const handleEndTimeChange = (newEndTime: string) => {
    setEndTime(newEndTime);
    const calculatedDuration = calculateDateTimeDuration(taskDate, startTime, endDate || taskDate, newEndTime);
    setDurationHours(calculatedDuration);
  };

  // Shift start time by minutes (+15m / -15m) independently
  const handleShiftStartTime = (minutes: number) => {
    const newStart = addHoursToTime(startTime, minutes / 60);
    setStartTime(newStart);
    setDurationHours(calculateDateTimeDuration(taskDate, newStart, endDate || taskDate, endTime));
  };

  // Shift end time by minutes (+15m / -15m) independently
  const handleShiftEndTime = (minutes: number) => {
    const newEnd = addHoursToTime(endTime, minutes / 60);
    setEndTime(newEnd);
    setDurationHours(calculateDateTimeDuration(taskDate, startTime, endDate || taskDate, newEnd));
  };

  // Handle duration slider change (modifies duration and adjusts end date & end time based on start datetime)
  const handleDurationSlider = (val: number) => {
    setDurationHours(val);
    try {
      const [sYear, sMonth, sDay] = (taskDate || selectedDate).split("-").map(Number);
      const [sHour, sMin] = (startTime || "09:00").split(":").map(Number);
      const startDt = new Date(sYear, (sMonth || 1) - 1, sDay || 1, sHour || 0, sMin || 0, 0);
      const endDt = new Date(startDt.getTime() + Math.round(val * 60 * 60 * 1000));
      
      const eYear = endDt.getFullYear();
      const eMonth = String(endDt.getMonth() + 1).padStart(2, "0");
      const eDay = String(endDt.getDate()).padStart(2, "0");
      const eHour = String(endDt.getHours()).padStart(2, "0");
      const eMin = String(endDt.getMinutes()).padStart(2, "0");
      
      setEndDate(`${eYear}-${eMonth}-${eDay}`);
      setEndTime(`${eHour}:${eMin}`);
    } catch {
      setEndTime(addHoursToTime(startTime, val));
    }
  };

  // Save Task (Create or Update)
  const handleSaveTask = () => {
    if (!title.trim()) {
      alert("Please enter a task title!");
      return;
    }

    const taskObj: CalendarTask = {
      id: activeTaskId || `task-${Date.now()}`,
      title,
      allDay,
      date: taskDate,
      endDate: endDate || taskDate,
      startTime: allDay ? "00:00" : startTime,
      endTime: allDay ? "23:59" : endTime,
      durationHours: allDay ? 24 : durationHours,
      color,
      repeat,
      repeatLimitType: repeat !== "one-time" ? repeatLimitType : undefined,
      repeatUntilDate: repeat !== "one-time" && repeatLimitType === "until_date" ? repeatUntilDate : undefined,
      repeatEventCount: repeat !== "one-time" && repeatLimitType === "number_of_events" ? (Number(repeatEventCount) || 1) : undefined,
      repeatDays: repeat === "weekly" ? repeatDays : undefined,
      repeatDates: repeat === "monthly" ? repeatDates : undefined,
      repeatHours: repeat === "daily" ? repeatHours : undefined,
      specificDates: repeat === "monthly" ? specificDates : undefined,
      reminder,
      location,
      description,
      completed: activeTaskId ? tasks.find(t => t.id === activeTaskId)?.completed || false : false,
      alarmSound
    };

    if (activeTaskId) {
      setTasks(tasks.map((t) => (t.id === activeTaskId ? taskObj : t)));
    } else {
      setTasks([...tasks, taskObj]);
    }
    setIsEditingMode(false);
  };

  // Delete Task
  const handleDeleteTask = (id: string) => {
    setTaskToDelete(id);
  };

  const handleConfirmDelete = () => {
    if (taskToDelete) {
      const actualId = taskToDelete.includes("-vh-") ? taskToDelete.split("-vh-")[0] : taskToDelete;
      setTasks(tasks.filter((t) => t.id !== actualId));
      setTaskToDelete(null);
      setIsEditingMode(false);
    }
  };

  // Toggle Completed
  const handleToggleCompleted = (id: string) => {
    const actualId = id.includes("-vh-") ? id.split("-vh-")[0] : id;
    setTasks(
      tasks.map((t) => (t.id === actualId ? { ...t, completed: !t.completed } : t))
    );
  };

  // Google Calendar event URL generator
  const getGoogleCalendarUrl = (task: CalendarTask) => {
    const base = "https://calendar.google.com/calendar/render?action=TEMPLATE";
    const text = encodeURIComponent(task.title);

    const formatTime = (dateStr: string, timeStr: string) => {
      const cleanDate = dateStr.replace(/-/g, "");
      const cleanTime = timeStr.replace(/:/g, "") + "00";
      return `${cleanDate}T${cleanTime}`;
    };

    const start = formatTime(task.date, task.startTime);
    const end = formatTime(task.date, task.endTime);
    const dates = `${start}/${end}`;

    const details = encodeURIComponent(
      `${task.description || ""}\n\n[Exported from AI Study Hub & Syllabus Assistant]`
    );
    const loc = encodeURIComponent(task.location || "");

    return `${base}&text=${text}&dates=${dates}&details=${details}&location=${loc}`;
  };

  // Month names constant for full calendar overlay
  const monthNames = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

  // Full calendar grid generator for monthly view
  const monthGridCells = (() => {
    const cells: { dateStr: string; dayNum: number; isCurrentMonth: boolean; isToday: boolean; isSunday: boolean }[] = [];
    const firstDayObj = new Date(viewYear, viewMonth, 1);
    const firstDayOfWeek = firstDayObj.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const todayStr = getTodayDateString();

    // Prev month filler
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const prevDay = daysInPrevMonth - i;
      const prevMonthIdx = viewMonth === 0 ? 11 : viewMonth - 1;
      const prevYearNum = viewMonth === 0 ? viewYear - 1 : viewYear;
      const dateStr = `${prevYearNum}-${String(prevMonthIdx + 1).padStart(2, "0")}-${String(prevDay).padStart(2, "0")}`;
      const dObj = new Date(prevYearNum, prevMonthIdx, prevDay);
      cells.push({
        dateStr,
        dayNum: prevDay,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        isSunday: dObj.getDay() === 0,
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const dObj = new Date(viewYear, viewMonth, d);
      cells.push({
        dateStr,
        dayNum: d,
        isCurrentMonth: true,
        isToday: dateStr === todayStr,
        isSunday: dObj.getDay() === 0,
      });
    }

    // Next month filler
    const totalSoFar = cells.length;
    const remaining = (7 - (totalSoFar % 7)) % 7;
    for (let n = 1; n <= remaining; n++) {
      const nextMonthIdx = viewMonth === 11 ? 0 : viewMonth + 1;
      const nextYearNum = viewMonth === 11 ? viewYear + 1 : viewYear;
      const dateStr = `${nextYearNum}-${String(nextMonthIdx + 1).padStart(2, "0")}-${String(n).padStart(2, "0")}`;
      const dObj = new Date(nextYearNum, nextMonthIdx, n);
      cells.push({
        dateStr,
        dayNum: n,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        isSunday: dObj.getDay() === 0,
      });
    }

    return cells;
  })();

  // 7 days of the week calculation for weekly view
  const currentWeekDays = (() => {
    const parts = selectedDate.split("-").map(Number);
    if (parts.length < 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) {
      return [];
    }
    const selObj = new Date(parts[0], parts[1] - 1, parts[2]);
    const dayOfWeek = selObj.getDay();
    const sundayObj = new Date(selObj);
    sundayObj.setDate(selObj.getDate() - dayOfWeek);

    const days: { dateStr: string; dayNum: number; dayName: string }[] = [];
    const dayLabels = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    for (let i = 0; i < 7; i++) {
      const cur = new Date(sundayObj);
      cur.setDate(sundayObj.getDate() + i);
      const yr = cur.getFullYear();
      const mo = String(cur.getMonth() + 1).padStart(2, "0");
      const dy = String(cur.getDate()).padStart(2, "0");
      const dateStr = `${yr}-${mo}-${dy}`;
      days.push({
        dateStr,
        dayNum: cur.getDate(),
        dayName: dayLabels[i],
      });
    }
    return days;
  })();

  // Helper for yearly calendar view grid
  const getYearlyMonthGrid = (yr: number, mIdx: number) => {
    const cells: { dayNum: number | string; dateStr: string; hasTasks: boolean }[] = [];
    const daysInMonth = new Date(yr, mIdx + 1, 0).getDate();
    const firstDay = new Date(yr, mIdx, 1).getDay();

    for (let i = 0; i < firstDay; i++) {
      cells.push({ dayNum: "", dateStr: "", hasTasks: false });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${yr}-${String(mIdx + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const dayTasks = expandRecurringTasks(tasks, dateStr);
      cells.push({ dayNum: d, dateStr, hasTasks: dayTasks.length > 0 });
    }

    return cells;
  };

  // Filter, expand, and sort tasks for active date (including custom priority reordering)
  const sortedDailyTasks = React.useMemo(() => {
    const list = expandRecurringTasks(tasks, selectedDate);
    return list.sort((a, b) => {
      if (a.order !== undefined && b.order !== undefined) {
        return a.order - b.order;
      }
      if (a.order !== undefined) return -1;
      if (b.order !== undefined) return 1;
      return a.startTime.localeCompare(b.startTime);
    });
  }, [tasks, selectedDate]);

  const filteredTasks = sortedDailyTasks;

  // Helper to extract clean base task ID for recurring instances
  const getBaseTaskId = (taskId: string) => (taskId.includes("-vh-") ? taskId.split("-vh-")[0] : taskId);

  // Reorder tasks function for Drag and Drop
  const reorderDailyTasks = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;

    const baseSourceId = getBaseTaskId(sourceId);
    const baseTargetId = getBaseTaskId(targetId);

    const currentList = [...sortedDailyTasks];
    const sourceIndex = currentList.findIndex((t) => getBaseTaskId(t.id) === baseSourceId);
    const targetIndex = currentList.findIndex((t) => getBaseTaskId(t.id) === baseTargetId);

    if (sourceIndex === -1 || targetIndex === -1) return;

    const [movedItem] = currentList.splice(sourceIndex, 1);
    currentList.splice(targetIndex, 0, movedItem);

    // Build new order index map
    const newOrdersMap = new Map<string, number>();
    currentList.forEach((t, index) => {
      newOrdersMap.set(getBaseTaskId(t.id), index);
    });

    setTasks((prevTasks) =>
      prevTasks.map((t) => {
        const orderVal = newOrdersMap.get(t.id);
        if (orderVal !== undefined) {
          return { ...t, order: orderVal };
        }
        return t;
      })
    );
  };

  const handleMoveTaskPriority = (id: string, direction: "up" | "down") => {
    const baseId = getBaseTaskId(id);
    const index = sortedDailyTasks.findIndex((t) => getBaseTaskId(t.id) === baseId);
    if (index === -1) return;

    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sortedDailyTasks.length) return;

    const targetId = sortedDailyTasks[targetIndex].id;
    reorderDailyTasks(id, targetId);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* List / Timetable panel */}
      <div className={`lg:col-span-7 space-y-4 ${isEditingMode ? "hidden lg:block" : "block"}`}>
        {/* Date Selector Header */}
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 bg-[#161B22] border border-slate-800 rounded-3xl p-4 shadow-md">
          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={() => {
                const parts = selectedDate.split("-").map(Number);
                if (parts.length >= 2) {
                  setViewYear(parts[0]);
                  setViewMonth(parts[1] - 1);
                }
                setIsFullCalendarOpen(true);
              }}
              className="flex items-center gap-2 bg-[#0A0C10] hover:bg-slate-800 text-indigo-400 border border-indigo-500/30 px-3 py-1.5 rounded-xl transition-all cursor-pointer shadow-xs"
              title="Open Full Interactive Calendar"
            >
              <Calendar className="w-5 h-5 text-indigo-400 shrink-0" />
              <span className="text-xs font-black text-white">{selectedDate}</span>
            </button>
            <input
              type="date"
              className="bg-[#0A0C10] text-white rounded-xl py-1.5 px-3 border border-slate-800 outline-none text-xs font-semibold focus:border-indigo-500 cursor-pointer"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
            <button
              onClick={() => {
                const todayStr = getTodayDateString();
                setSelectedDate(todayStr);
                const todayParts = todayStr.split("-").map(Number);
                setViewYear(todayParts[0]);
                setViewMonth(todayParts[1] - 1);
              }}
              className="text-xs text-indigo-400 hover:text-white font-semibold underline px-1 transition-colors cursor-pointer"
            >
              Today
            </button>
          </div>

          <button
            onClick={openCreateEditor}
            className="bg-indigo-600 hover:bg-indigo-500 text-white py-2.5 px-5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-98 shadow-lg"
          >
            <Plus className="w-4 h-4" /> Add Task
          </button>
        </div>

        {/* Notification & Alarm Sound Control Panel with custom file import & toggle */}
        <div className="bg-[#161B22] border border-slate-800 p-5 rounded-3xl space-y-4 animate-fadeIn shadow-md">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl ${notificationPermission === "granted" && remindersEnabled ? "bg-emerald-500/15 text-emerald-400" : "bg-rose-500/15 text-rose-400 animate-pulse"}`}>
                <Bell className="w-5 h-5 animate-bounce" style={{ animationDuration: "2s" }} />
              </div>
              <div>
                <p className="font-extrabold text-slate-100 flex items-center gap-2 text-sm">
                  <span>
                    {notificationPermission !== "granted" 
                      ? "Notifications Blocked / Default" 
                      : remindersEnabled 
                        ? "Study Alarms & Alerts Active! 🔔" 
                        : "Study Alarms & Alerts Paused! 🔕"}
                  </span>
                  {notificationPermission === "granted" ? (
                    remindersEnabled ? (
                      <span className="bg-emerald-500/20 text-emerald-400 font-extrabold text-[9px] uppercase px-1.5 py-0.5 rounded-md tracking-wider">Enabled</span>
                    ) : (
                      <span className="bg-rose-500/20 text-rose-400 font-extrabold text-[9px] uppercase px-1.5 py-0.5 rounded-md tracking-wider">Disabled</span>
                    )
                  ) : (
                    <span className="bg-amber-500/20 text-amber-400 font-extrabold text-[9px] uppercase px-1.5 py-0.5 rounded-md tracking-wider">Action Required</span>
                  )}
                </p>
                <p className="text-slate-400 text-[11px] mt-0.5 leading-relaxed">
                  {notificationPermission !== "granted"
                    ? "Click 'Allow Alerts' to grant permissions so reminder alarms can notify you on screen."
                    : remindersEnabled
                      ? "Automatic alarms will trigger with your selected sound when study blocks begin."
                      : "Alarms are temporarily disabled. You won't hear any alarm sounds or receive reminders."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto justify-start lg:justify-end">
              {/* Allow Alerts Toggle Button as requested */}
              <button
                onClick={() => {
                  if (notificationPermission !== "granted") {
                    requestNotificationPermission();
                  } else {
                    setRemindersEnabled(!remindersEnabled);
                    playGentleChime();
                  }
                }}
                className={`font-black px-4 py-2 rounded-xl transition-all active:scale-95 text-xs shadow-md cursor-pointer whitespace-nowrap flex items-center gap-2 ${
                  notificationPermission !== "granted"
                    ? "bg-amber-500 hover:bg-amber-400 text-[#0A0C10]"
                    : remindersEnabled
                      ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                      : "bg-rose-600/30 hover:bg-rose-600/50 text-rose-300 border border-rose-500/30"
                }`}
              >
                {notificationPermission !== "granted" ? (
                  <>
                    <span>Allow Alerts</span>
                  </>
                ) : remindersEnabled ? (
                  <>
                    <ToggleRight className="w-4 h-4 text-emerald-300" />
                    <span>Alerts: ENABLED</span>
                  </>
                ) : (
                  <>
                    <ToggleLeft className="w-4 h-4 text-rose-400" />
                    <span>Alerts: DISABLED</span>
                  </>
                )}
              </button>

              {/* Test Alarm Sound Selector */}
              <div className="flex items-center gap-1.5 bg-[#0A0C10] border border-slate-800 rounded-xl px-2.5 py-1.5">
                <span className="text-[10px] text-slate-400 font-extrabold uppercase whitespace-nowrap">Test Sound:</span>
                <select
                  className="bg-transparent text-white border-none py-0.5 px-1 text-[11.5px] outline-none cursor-pointer font-semibold max-w-[140px]"
                  value={testSoundId}
                  onChange={(e) => setTestSoundId(e.target.value)}
                >
                  {/* Standard groups */}
                  {(() => {
                    const grouped: { [key: string]: typeof alarmSoundsList } = {};
                    alarmSoundsList.forEach(s => {
                      if (!grouped[s.category]) grouped[s.category] = [];
                      grouped[s.category].push(s);
                    });
                    
                    return (
                      <>
                        {customSounds.length > 0 && (
                          <optgroup label="📂 CUSTOM IMPORTED SOUNDS" className="text-indigo-400 font-bold bg-slate-950">
                            {customSounds.map(cs => (
                              <option value={cs.id} key={cs.id} className="text-slate-200 bg-slate-900 font-semibold">
                                🎵 {cs.name}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {Object.entries(grouped).map(([cat, list]) => (
                          <optgroup label={cat} key={cat} className="text-indigo-400 font-bold bg-slate-950">
                            {list.map(sound => (
                              <option value={sound.id} key={sound.id} className="text-slate-200 bg-slate-900">
                                {sound.icon} {sound.name}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </>
                    );
                  })()}
                </select>
              </div>

              {/* Play test button */}
              <button
                onClick={() => {
                  if (isAlarmPlaying) {
                    playTuTuAlarm();
                  } else {
                    playTuTuAlarm(testSoundId);
                  }
                }}
                type="button"
                className={`font-bold px-4 py-2.5 rounded-xl transition-all active:scale-95 text-xs shadow-md cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  isAlarmPlaying 
                    ? "bg-rose-600 hover:bg-rose-500 text-white border border-rose-500 animate-pulse" 
                    : "bg-indigo-600/25 hover:bg-indigo-600/35 text-indigo-300 border border-indigo-500/40"
                }`}
              >
                <Volume2 className="w-4 h-4" />
                <span>{isAlarmPlaying ? "Stop Alarm 🛑" : "Play Test"}</span>
              </button>
            </div>
          </div>

          {/* Divider */}
          <div className="border-t border-slate-800/60 pt-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div className="text-[11px] text-slate-400 font-medium">
              <span>Import your favorite alarms or ringtones directly from internal storage! Supports MP3, WAV, M4A, etc.</span>
            </div>

            {/* Custom file import button */}
            <div className="flex items-center gap-2">
              <label className="bg-[#13ff9e] hover:bg-[#00ff8c] text-slate-950 text-xs font-black px-3.5 py-2 rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-sm active:scale-95 shadow-[#13ff9e]/10">
                <Upload className="w-3.5 h-3.5" />
                {isImporting ? "Importing..." : "Import Sound File"}
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={handleSoundUpload}
                  disabled={isImporting}
                />
              </label>

              <button
                type="button"
                onClick={() => setShowImportedSounds(!showImportedSounds)}
                className={`text-xs font-black px-3.5 py-2 rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-sm border active:scale-95 ${
                  showImportedSounds 
                    ? "bg-[#00ff99] hover:bg-[#00e085] text-black border-[#00ff99]/30" 
                    : "bg-[#0d1713] hover:bg-[#12231b] text-[#00ff99] border-emerald-900/50"
                }`}
              >
                {showImportedSounds ? <FolderOpen className="w-3.5 h-3.5 text-slate-950" /> : <Folder className="w-3.5 h-3.5 text-emerald-400" />}
                {showImportedSounds ? "Hide List" : `Storage Sounds (${customSounds.length})`}
              </button>
            </div>
          </div>

          {/* List of imported custom sounds so they can test/delete them */}
          {customSounds.length > 0 && showImportedSounds && (
            <div className="bg-[#090e0c] rounded-2xl p-3 border border-emerald-900/30 space-y-2">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#00ff99] block mb-1">
                📂 Imported Custom Sounds in Storage ({customSounds.length})
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {customSounds.map((cs) => (
                  <div key={cs.id} className="flex items-center justify-between bg-[#161B22]/50 border border-slate-800/40 rounded-xl p-2 text-slate-350">
                    <span className="text-[11.5px] truncate max-w-[180px] font-semibold">{cs.name}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={async () => {
                          try {
                            const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
                            if (AudioContextClass) {
                              const ctx = new AudioContextClass();
                              await playAlarmSound(ctx, cs.id);
                            }
                          } catch (err) {
                            console.error(err);
                          }
                        }}
                        className="text-[10px] text-emerald-400 hover:text-emerald-300 font-bold px-1.5 py-0.5 rounded hover:bg-emerald-500/10 cursor-pointer"
                        title="Preview sound"
                      >
                        Preview 🔊
                      </button>
                      <button
                        onClick={() => handleDeleteCustomSound(cs.id, cs.name)}
                        className="text-rose-500 hover:text-rose-400 p-1 rounded hover:bg-rose-500/10 cursor-pointer transition"
                        title="Delete custom sound"
                      >
                        <Trash className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>


        {/* Timetable Items */}
        <div className="space-y-3">
          {filteredTasks.length === 0 ? (
            <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-10 text-center text-slate-400 font-medium text-sm space-y-3">
              <Clock className="w-10 h-10 text-slate-600 mx-auto" />
              <p>No study tasks scheduled for this day.</p>
              <button
                onClick={openCreateEditor}
                className="text-indigo-400 font-bold hover:underline text-xs"
              >
                + Schedule your first study block
              </button>
            </div>
          ) : (
            <>
              {/* Drag and drop instructions banner */}
              <div className="flex items-center justify-between text-xs text-indigo-300 bg-[#161B22]/90 border border-indigo-500/30 rounded-2xl px-4 py-2.5 shadow-xs">
                <div className="flex items-center gap-2">
                  <GripVertical className="w-4 h-4 text-indigo-400 shrink-0" />
                  <span className="font-semibold text-slate-200 text-[11.5px]">
                    Drag tasks or use priority arrows to reorder your day:
                  </span>
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider text-indigo-300 bg-indigo-950/80 px-2.5 py-0.5 rounded-full border border-indigo-800/50">
                  {filteredTasks.length} Task(s)
                </span>
              </div>

              {filteredTasks.map((task, index) => {
                const baseId = getBaseTaskId(task.id);
                const isDragging = draggedTaskId === baseId;
                const isDragOver = dragOverTaskId === baseId;

                return (
                  <div
                    key={task.id}
                    draggable={true}
                    onDragStart={(e) => {
                      setDraggedTaskId(baseId);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", baseId);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      if (dragOverTaskId !== baseId) {
                        setDragOverTaskId(baseId);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverTaskId === baseId) {
                        setDragOverTaskId(null);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverTaskId(null);
                      if (draggedTaskId && draggedTaskId !== baseId) {
                        reorderDailyTasks(draggedTaskId, baseId);
                      }
                      setDraggedTaskId(null);
                    }}
                    onDragEnd={() => {
                      setDraggedTaskId(null);
                      setDragOverTaskId(null);
                    }}
                    className={`bg-[#161B22] hover:bg-[#1f2630] border rounded-3xl p-4 flex items-center justify-between gap-3 transition-all cursor-grab active:cursor-grabbing ${
                      isDragging
                        ? "opacity-40 border-dashed border-indigo-500 scale-[0.98]"
                        : isDragOver
                        ? "border-2 border-indigo-400 bg-indigo-950/50 shadow-xl scale-[1.01]"
                        : "border-slate-800 shadow-md"
                    }`}
                    style={{ borderLeftColor: task.color || '#6366f1', borderLeftWidth: '5px' }}
                  >
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                      {/* Drag Handle & Up/Down Priority Buttons */}
                      <div className="flex items-center gap-1 shrink-0">
                        <div
                          title="Click & drag to reorder task priority"
                          className="p-1 text-slate-500 hover:text-indigo-400 transition-colors"
                        >
                          <GripVertical className="w-4 h-4" />
                        </div>

                        <div className="flex flex-col gap-0.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveTaskPriority(task.id, "up");
                            }}
                            disabled={index === 0}
                            title="Move priority up"
                            className="p-0.5 text-slate-500 hover:text-indigo-300 disabled:opacity-20 disabled:hover:text-slate-500 cursor-pointer disabled:cursor-not-allowed transition-colors"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveTaskPriority(task.id, "down");
                            }}
                            disabled={index === filteredTasks.length - 1}
                            title="Move priority down"
                            className="p-0.5 text-slate-500 hover:text-indigo-300 disabled:opacity-20 disabled:hover:text-slate-500 cursor-pointer disabled:cursor-not-allowed transition-colors"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {/* Priority Rank Badge */}
                      <span className="text-[10px] font-black font-mono text-indigo-400/80 bg-indigo-950/60 px-1.5 py-0.5 rounded border border-indigo-800/40 shrink-0">
                        #{index + 1}
                      </span>

                      {/* Tick Checkbox */}
                      <button
                        type="button"
                        onClick={() => handleToggleCompleted(task.id)}
                        className="text-slate-400 hover:text-white transition-all active:scale-90 ml-0.5"
                      >
                        {task.completed ? (
                          <CheckSquare className="w-5 h-5 text-emerald-400 shrink-0" />
                        ) : (
                          <Square className="w-5 h-5 shrink-0" />
                        )}
                      </button>

                      {/* Task Title & Details */}
                      <div className="min-w-0">
                        <h4
                          onClick={() => openEditEditor(task)}
                          className={`font-bold text-sm cursor-pointer transition-colors hover:text-indigo-300 truncate ${
                            task.completed ? "text-slate-500 line-through" : "text-white"
                          }`}
                        >
                          {task.title}
                        </h4>
                        <div className="flex items-center gap-2 mt-1 text-xs text-slate-400 font-medium flex-wrap">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: task.color }}
                          />
                          <span className="font-mono text-slate-300 font-bold">
                            {formatTimeRangeTo12Hour(task.startTime, task.endTime, task.allDay)}
                          </span>
                          {task.location && (
                            <span className="flex items-center gap-0.5 ml-1">
                              <MapPin className="w-3 h-3 text-slate-500 shrink-0" /> {task.location}
                            </span>
                          )}
                          {task.reminder && task.reminder !== "none" ? (
                            <span className="flex items-center gap-1 bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 px-1.5 py-0.5 rounded text-[9px] font-bold">
                              <Volume2 className="w-2.5 h-2.5 text-indigo-400" />
                              {(() => {
                                const sObj = alarmSoundsList.find((s) => s.id === task.alarmSound);
                                return sObj ? `${sObj.icon} ${sObj.name}` : "🔊 Tu Tu";
                              })()}
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 bg-slate-800/50 text-slate-500 border border-slate-700/40 px-1.5 py-0.5 rounded text-[9px] font-medium" title="No alarm sound will play">
                              <span>🔕 Silent</span>
                            </span>
                          )}
                        </div>

                        {/* Attached Note & Sub-steps Preview */}
                        {task.description && task.description.trim() !== "" && (
                          <div className="mt-2 text-xs bg-[#0A0C10]/90 border border-slate-800/90 rounded-xl p-2.5 text-slate-300 space-y-1">
                            <div className="flex items-center gap-1.5 text-[9.5px] font-black text-indigo-400 uppercase tracking-wider">
                              <FileText className="w-3 h-3 text-indigo-400 shrink-0" />
                              <span>Task Note & Sub-steps</span>
                            </div>
                            <div className="whitespace-pre-wrap text-[11px] font-medium leading-relaxed text-slate-300 font-sans">
                              {task.description}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Export / Edit Actions */}
                    <div className="flex items-center gap-2 shrink-0">
                      {/* Phone Calendar Sync */}
                      <button
                        type="button"
                        onClick={() => downloadIcsFile(task)}
                        className="flex items-center gap-1.5 py-1.5 px-3 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 hover:text-indigo-300 rounded-xl transition-all border border-indigo-500/20 shadow-xs cursor-pointer active:scale-95"
                        title="Sync to Phone's Default Calendar (.ics) with Repeats"
                      >
                        <Smartphone className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
                        <span className="text-[10px] font-black tracking-wide uppercase hidden sm:inline">
                          Phone Sync
                        </span>
                      </button>

                      {/* Google Calendar Link */}
                      <a
                        href={getGoogleCalendarUrl(task)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 text-slate-400 hover:text-white hover:bg-[#0A0C10] rounded-xl transition-all"
                        title="Save to Google Calendar"
                      >
                        <CalendarCheck className="w-4.5 h-4.5 text-amber-500" />
                      </a>

                      <button
                        type="button"
                        onClick={() => openEditEditor(task)}
                        className="p-2 text-slate-400 hover:text-white hover:bg-[#0A0C10] rounded-xl transition-all"
                        title="Edit Event"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTask(task.id)}
                        className="p-2 text-rose-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-all"
                        title="Delete Event"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>

      {/* Editor Event Panel (Image 2 style) */}
      <div className={`lg:col-span-5 bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xl ${isEditingMode ? "block" : "hidden lg:block"} transition-colors`}>
        {/* Editor Header */}
        <div className="bg-slate-50 dark:bg-[#1b222c] p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-slate-800 dark:text-white font-bold text-xs uppercase tracking-widest flex items-center gap-2">
            <Plus className="w-4 h-4 text-sky-500" /> {activeTaskId ? "Edit Study Event" : "Create Study Event"}
          </h3>
          {isEditingMode && (
            <button
              onClick={() => setIsEditingMode(false)}
              className="text-xs text-sky-600 dark:text-sky-300 hover:text-sky-700 dark:hover:text-white font-bold uppercase cursor-pointer"
            >
              Close
            </button>
          )}
        </div>

        {/* Editor Body */}
        <div className="p-4 sm:p-5 space-y-4 text-xs font-sans">
          {/* Event Name Input */}
          <div className="space-y-1.5">
            <label className="text-slate-600 dark:text-slate-400 font-bold uppercase tracking-widest text-[10px]">Event Name</label>
            <input
              type="text"
              placeholder="e.g., Advanced Calculus, Quantum Physics..."
              className="w-full bg-slate-50 dark:bg-[#0A0C10] text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 rounded-xl py-3 px-4 outline-none focus:border-sky-500 font-bold text-sm placeholder:text-slate-400 dark:placeholder:text-slate-600 transition-colors"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          {/* Sectograph Time & Duration Component (Redesigned matching Image 2) */}
          <SectographEventTimePicker
            allDay={allDay}
            setAllDay={setAllDay}
            taskDate={taskDate}
            setTaskDate={handleStartDateChange}
            endDate={endDate}
            setEndDate={handleEndDateChange}
            startTime={startTime}
            endTime={endTime}
            onStartTimeChange={handleStartTimeChange}
            onEndTimeChange={handleEndTimeChange}
            durationHours={durationHours}
            onDurationChange={handleDurationSlider}
          />

          {/* Color-Coding & Subject/Priority Category Visual Marker Selector */}
          <div className="space-y-3 p-3.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl transition-colors">
            <div className="flex items-center justify-between">
              <label className="text-slate-800 dark:text-slate-200 font-black uppercase tracking-wider text-[10.5px] flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-sky-500" /> Color Category &amp; Visual Marker
              </label>
              <div className="flex items-center gap-1.5">
                <span
                  className="text-[9.5px] font-mono font-black uppercase px-2 py-0.5 rounded-md text-white border border-white/20 shadow-xs"
                  style={{ backgroundColor: color }}
                >
                  {color}
                </span>
              </div>
            </div>

            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium leading-normal">
              Select a priority or subject marker color to visually code this task on your daily calendar.
            </p>

            {/* Category & Priority Quick Preset Markers */}
            <div className="space-y-2">
              <span className="text-[9px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Tag className="w-3 h-3 text-sky-500" /> Quick Subject &amp; Priority Markers
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {[
                  { name: "High Priority / Exam", color: "#ef4444", icon: "🔴" },
                  { name: "Medium Priority", color: "#f97316", icon: "🟠" },
                  { name: "Low Priority", color: "#10b981", icon: "🟢" },
                  { name: "Mathematics / Core", color: "#3b82f6", icon: "📘" },
                  { name: "Physics / Science", color: "#8b5cf6", icon: "💜" },
                  { name: "Chemistry / Bio", color: "#14b8a6", icon: "🧪" },
                  { name: "Languages / Lit", color: "#f59e0b", icon: "📙" },
                  { name: "Computer Science", color: "#06b6d4", icon: "💻" },
                  { name: "General / Routine", color: "#6366f1", icon: "⚡" },
                ].map((preset) => {
                  const isSelected = color.toLowerCase() === preset.color.toLowerCase();
                  return (
                    <button
                      key={`preset-col-${preset.color}-${preset.name}`}
                      type="button"
                      onClick={() => setColor(preset.color)}
                      className={`p-2 rounded-xl border text-left transition-all duration-200 cursor-pointer flex items-center justify-between gap-1.5 ${
                        isSelected
                          ? "bg-slate-200 dark:bg-slate-800 border-sky-500 dark:border-white text-slate-900 dark:text-white shadow-md scale-[1.02]"
                          : "bg-white dark:bg-[#0A0C10] border-slate-200 dark:border-slate-800/80 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 shadow-xs border border-white/20"
                          style={{ backgroundColor: preset.color }}
                        />
                        <span className="text-[10px] font-bold truncate">
                          {preset.icon} {preset.name}
                        </span>
                      </div>
                      {isSelected && <Check className="w-3 h-3 text-sky-500 dark:text-emerald-400 shrink-0 font-black" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Spectrum / Hex Picker */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800/60 flex items-center justify-between">
              <span className="text-[10px] text-slate-600 dark:text-slate-400 font-bold flex items-center gap-1">
                <span>Custom Spectrum / Hex Picker:</span>
              </span>
              <CustomColorPicker color={color} onChange={setColor} />
            </div>

            {/* Live Visual Card Marker Preview */}
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#0A0C10] border border-slate-200 dark:border-slate-800 flex items-center gap-2.5 shadow-xs">
              <div
                className="w-2 h-8 rounded-full shrink-0 shadow-xs"
                style={{ backgroundColor: color }}
              />
              <div className="text-[10.5px] min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-white truncate">{title.trim() || "Untitled Study Task"}</span>
                  <span
                    className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded text-white shrink-0 ml-1 border border-white/10"
                    style={{ backgroundColor: color }}
                  >
                    Visual Marker
                  </span>
                </div>
                <span className="text-[9.5px] text-slate-500 dark:text-slate-400 font-mono block">
                  {formatTimeRangeTo12Hour(startTime, endTime, allDay)}
                </span>
              </div>
            </div>
          </div>

          {/* Recurrence Repeat & Limit Options */}
          <div className="space-y-3">
            <div className={`grid grid-cols-1 ${repeat !== "one-time" ? "sm:grid-cols-2" : ""} gap-3`}>
              {/* Repeat Interval */}
              <div className="space-y-1.5">
                <label className="text-slate-600 dark:text-slate-400 font-bold uppercase tracking-widest text-[10px] flex items-center gap-1">
                  <RefreshCw className="w-3.5 h-3.5 text-sky-500" /> Repeat Interval
                </label>
                {(() => {
                  const getRepeatColor = (rep: string) => {
                    switch (rep) {
                      case "one-time": return "#0284c7"; // sky-600
                      case "daily": return "#d97706"; // amber-600
                      case "weekly": return "#9333ea"; // purple-600
                      case "monthly": return "#db2777"; // pink-600
                      default: return "#0284c7";
                    }
                  };
                  const repColor = getRepeatColor(repeat);
                  return (
                    <select
                      style={{
                        borderColor: repColor,
                        boxShadow: `0 0 10px ${repColor}15`,
                        color: repColor,
                        fontWeight: "bold"
                      }}
                      className="w-full bg-white dark:bg-[#0A0C10] border rounded-lg p-2.5 outline-none cursor-pointer transition-all duration-300 text-xs"
                      value={repeat}
                      onChange={(e: any) => setRepeat(e.target.value)}
                    >
                      <option value="one-time" style={{ color: "#0284c7" }} className="bg-white dark:bg-[#0A0C10] font-bold">One-time Event (Ontime)</option>
                      <option value="daily" style={{ color: "#d97706" }} className="bg-white dark:bg-[#0A0C10] font-bold">Daily Repeat (EVERY DAY SAME TIME)</option>
                      <option value="weekly" style={{ color: "#9333ea" }} className="bg-white dark:bg-[#0A0C10] font-bold">Weekly Repeat (Selected Days)</option>
                      <option value="monthly" style={{ color: "#db2777" }} className="bg-white dark:bg-[#0A0C10] font-bold">Monthly Repeat (Selected Dates)</option>
                    </select>
                  );
                })()}
              </div>

              {/* Repeat Limit Option (3 options: Forever, Until a date, For a number of events - ONLY if repeat !== "one-time") */}
              {repeat !== "one-time" && (
                <div className="space-y-1.5">
                  <label className="text-slate-600 dark:text-slate-400 font-bold uppercase tracking-widest text-[10px] flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-emerald-500" /> Repeat Limit Option
                  </label>
                  <select
                    style={{
                      borderColor: "#10b981",
                      boxShadow: "0 0 10px #10b98115",
                      color: "#10b981",
                      fontWeight: "bold"
                    }}
                    className="w-full bg-white dark:bg-[#0A0C10] border rounded-lg p-2.5 outline-none cursor-pointer transition-all duration-300 text-xs"
                    value={repeatLimitType}
                    onChange={(e: any) => setRepeatLimitType(e.target.value)}
                  >
                    <option value="forever" className="bg-white dark:bg-[#0A0C10] font-bold text-emerald-500">♾️ Forever (No limit set)</option>
                    <option value="until_date" className="bg-white dark:bg-[#0A0C10] font-bold text-amber-500">📅 Until a date (Select date)</option>
                    <option value="number_of_events" className="bg-white dark:bg-[#0A0C10] font-bold text-sky-500">🔢 For a number of events (Set count)</option>
                  </select>
                </div>
              )}
            </div>

            {/* Repeat Limit Inputs when until_date or number_of_events selected */}
            {repeat !== "one-time" && repeatLimitType === "until_date" && (
              <div className="p-3 bg-amber-500/5 dark:bg-slate-900/60 border border-amber-500/30 rounded-2xl space-y-1.5 animate-fadeIn">
                <label className="text-amber-600 dark:text-amber-400 font-bold text-[10px] uppercase tracking-wider block">
                  Select End Date (Repeat until this date):
                </label>
                <input
                  type="date"
                  className="w-full bg-white dark:bg-[#0A0C10] text-slate-900 dark:text-white rounded-xl py-2 px-3 border border-amber-500/40 outline-none text-xs font-semibold focus:border-amber-400 cursor-pointer"
                  value={repeatUntilDate}
                  onChange={(e) => setRepeatUntilDate(e.target.value)}
                />
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Event will stop repeating after {repeatUntilDate}.</p>
              </div>
            )}

            {repeat !== "one-time" && repeatLimitType === "number_of_events" && (
              <div className="p-3 bg-sky-500/5 dark:bg-slate-900/60 border border-sky-500/30 rounded-2xl space-y-1.5 animate-fadeIn">
                <label className="text-sky-600 dark:text-sky-400 font-bold text-[10px] uppercase tracking-wider block">
                  Number of Times (Set total occurrences count):
                </label>
                <input
                  type="number"
                  min="1"
                  max="365"
                  className="w-full bg-white dark:bg-[#0A0C10] text-slate-900 dark:text-white rounded-xl py-2 px-3 border border-sky-500/40 outline-none text-xs font-semibold focus:border-sky-400"
                  value={repeatEventCount}
                  onChange={(e) => setRepeatEventCount(e.target.value ? parseInt(e.target.value) : "")}
                  placeholder="e.g. 10"
                />
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Event will repeat exactly {repeatEventCount || 1} time(s).</p>
              </div>
            )}
          </div>

          {/* Conditional Weekly Day Picker */}
          {repeat === "weekly" && (
            <div className="space-y-2 p-3 bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-2xl">
              <label className="text-slate-600 dark:text-slate-400 font-bold text-[10px] uppercase tracking-wider block">
                Select Repeat Days (weekly me day select option):
              </label>
              <div className="flex flex-wrap gap-1.5 justify-between pt-1">
                {[
                  { label: "Su", value: 0, fullName: "Sunday" },
                  { label: "Mo", value: 1, fullName: "Monday" },
                  { label: "Tu", value: 2, fullName: "Tuesday" },
                  { label: "We", value: 3, fullName: "Wednesday" },
                  { label: "Th", value: 4, fullName: "Thursday" },
                  { label: "Fr", value: 5, fullName: "Friday" },
                  { label: "Sa", value: 6, fullName: "Saturday" }
                ].map((d) => {
                  const isSelected = repeatDays.includes(d.value);
                  return (
                    <button
                      type="button"
                      key={d.value}
                      onClick={() => {
                        if (repeatDays.includes(d.value)) {
                          setRepeatDays(repeatDays.filter((v) => v !== d.value));
                        } else {
                          setRepeatDays([...repeatDays, d.value]);
                        }
                      }}
                      className={`w-9 h-9 rounded-xl border text-[10px] font-black uppercase transition-all flex items-center justify-center cursor-pointer ${
                        isSelected
                          ? "bg-sky-500 border-sky-500 text-white shadow-md scale-105"
                          : "bg-white dark:bg-[#0A0C10] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:border-slate-400 dark:hover:border-slate-700"
                      }`}
                      title={d.fullName}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] text-slate-500 font-semibold">Task will repeat automatically every week on selected days.</p>
            </div>
          )}

          {/* Conditional Daily Hour Selector */}
          {repeat === "daily" && (
            <div className="space-y-2 p-3 bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-2xl animate-fadeIn">
              <label className="text-slate-600 dark:text-slate-400 font-bold text-[10px] uppercase tracking-wider block">
                Select Repeat Hours (Daily Repeat at Specific Hours):
              </label>
              <div className="grid grid-cols-6 sm:grid-cols-8 gap-1 pt-1 justify-items-center">
                {Array.from({ length: 24 }, (_, i) => i + 1).map((hour) => {
                  const isSelected = repeatHours.includes(hour);
                  const getAmPm = (h: number) => {
                    if (h === 24) return "12AM";
                    if (h === 12) return "12PM";
                    return h > 12 ? `${h - 12}PM` : `${h}AM`;
                  };
                  return (
                    <button
                      type="button"
                      key={hour}
                      onClick={() => {
                        if (repeatHours.includes(hour)) {
                          setRepeatHours(repeatHours.filter((v) => v !== hour));
                        } else {
                          setRepeatHours([...repeatHours, hour].sort((a, b) => a - b));
                        }
                      }}
                      className={`w-9 h-9 rounded-xl border text-[10px] font-bold transition-all flex flex-col items-center justify-center cursor-pointer ${
                        isSelected
                          ? "bg-sky-500 border-sky-500 text-white shadow-md scale-105 font-black"
                          : "bg-white dark:bg-[#0A0C10] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:border-slate-400 dark:hover:border-slate-700"
                      }`}
                      title={`Repeat at hour ${hour} (${getAmPm(hour)})`}
                    >
                      <span className="text-[10px] leading-tight font-black">{hour}</span>
                      <span className="text-[7px] leading-none opacity-80 font-mono font-medium">{getAmPm(hour)}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-between items-center text-[10px] text-slate-500 font-semibold mt-1">
                <span>Task will repeat at selected hours.</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setRepeatHours(Array.from({ length: 24 }, (_, i) => i + 1))}
                    className="text-sky-600 dark:text-sky-400 hover:underline font-bold"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setRepeatHours([])}
                    className="text-rose-600 dark:text-rose-400 hover:underline font-bold"
                  >
                    Clear All
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Conditional Monthly Date Picker / Yearly Calendar */}
          {repeat === "monthly" && (
            <div className="space-y-3 p-3 bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-2xl animate-fadeIn">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-200 dark:border-slate-800/80 pb-2">
                <label className="text-slate-700 dark:text-slate-300 font-extrabold text-[10.5px] uppercase tracking-wider block">
                  Select Repeat Dates (Real 12-Month Calendar):
                </label>
                
                {/* Year Switcher */}
                <div className="flex items-center gap-1 bg-white dark:bg-[#0A0C10] border border-slate-200 dark:border-slate-800 rounded-lg p-0.5">
                  {[new Date().getFullYear(), new Date().getFullYear() + 1].map((yr) => (
                    <button
                      type="button"
                      key={yr}
                      onClick={() => setCalendarYear(yr)}
                      className={`px-2 py-1 rounded text-[10px] font-black cursor-pointer transition ${
                        calendarYear === yr
                          ? "bg-sky-500 text-white"
                          : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      {yr}
                    </button>
                  ))}
                </div>
              </div>

              {/* Grid of 12 Months */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-[380px] overflow-y-auto pr-1" style={{ scrollbarWidth: 'thin' }}>
                {Array.from({ length: 12 }).map((_, mIdx) => {
                  const monthName = new Date(calendarYear, mIdx, 1).toLocaleString("default", { month: "long" });
                  const totalDays = new Date(calendarYear, mIdx + 1, 0).getDate();
                  const firstDay = new Date(calendarYear, mIdx, 1).getDay();

                  return (
                    <div key={mIdx} className="bg-white dark:bg-[#0A0C10]/60 border border-slate-200 dark:border-slate-800/60 rounded-xl p-2 flex flex-col shadow-xs">
                      <span className="text-[10px] font-black uppercase text-sky-600 dark:text-sky-400 mb-1.5 text-center">
                        {monthName}
                      </span>
                      
                      {/* Micro Weekdays */}
                      <div className="grid grid-cols-7 gap-0.5 text-[8px] text-slate-500 font-bold text-center border-b border-slate-100 dark:border-slate-800 pb-1 mb-1">
                        <span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span>
                      </div>

                      {/* Days Grid */}
                      <div className="grid grid-cols-7 gap-0.5 text-center justify-items-center">
                        {/* Empty space padding */}
                        {Array.from({ length: firstDay }).map((_, emptyIdx) => (
                          <div key={`empty-${emptyIdx}`} className="w-5 h-5" />
                        ))}

                        {/* Calendar Day Buttons */}
                        {Array.from({ length: totalDays }).map((_, dayIdx) => {
                          const dayNum = dayIdx + 1;
                          const dateString = `${calendarYear}-${String(mIdx + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
                          const isSelected = specificDates.includes(dateString);

                          return (
                            <button
                              type="button"
                              key={dayNum}
                              onClick={() => {
                                if (specificDates.includes(dateString)) {
                                  setSpecificDates(specificDates.filter(d => d !== dateString));
                                } else {
                                  setSpecificDates([...specificDates, dateString]);
                                }
                              }}
                              className={`w-5 h-5 rounded text-[8.5px] font-black flex items-center justify-center cursor-pointer transition ${
                                isSelected
                                  ? "bg-sky-500 text-white font-extrabold scale-110 shadow-sm"
                                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                              }`}
                              title={dateString}
                            >
                              {dayNum}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Status and Action Buttons */}
              <div className="border-t border-slate-200 dark:border-slate-800/50 pt-2 flex flex-wrap justify-between items-center text-[10px] text-slate-500 dark:text-slate-400 gap-2">
                <div>
                  <span className="font-extrabold text-slate-700 dark:text-slate-300">Selected Dates:</span>{" "}
                  <span className="text-sky-600 dark:text-sky-400 font-bold">
                    {specificDates.length === 0 ? "None (Task will not repeat until you click dates)" : `${specificDates.length} specified`}
                  </span>
                </div>
                
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (taskDate) {
                        setSpecificDates([...new Set([...specificDates, taskDate])]);
                      }
                    }}
                    className="text-sky-600 dark:text-sky-400 hover:underline font-bold"
                  >
                    Select Task Date
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpecificDates([])}
                    className="text-rose-600 dark:text-rose-400 hover:underline font-bold"
                  >
                    Clear All
                  </button>
                </div>
              </div>
              
              {specificDates.length > 0 && (
                <div className="text-[9px] bg-white dark:bg-[#0A0C10] p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 max-h-[50px] overflow-y-auto font-mono scrollbar-none">
                  {specificDates.sort().map(d => {
                    const [y, m, day] = d.split("-");
                    const dateObj = new Date(Number(y), Number(m)-1, Number(day));
                    const label = dateObj.toLocaleDateString("default", { month: "short", day: "numeric" });
                    return (
                      <span key={d} className="inline-block bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md px-1.5 py-0.5 m-0.5 text-slate-700 dark:text-slate-300">
                        {label}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Reminders Option */}
          <div className="space-y-1.5">
            <label className="text-slate-600 dark:text-slate-400 font-bold uppercase tracking-widest text-[10px] flex items-center gap-1">
              <Bell className="w-3.5 h-3.5 text-amber-500" /> Set Reminder
            </label>
            {(() => {
              const getReminderColor = (rem: string) => {
                switch (rem) {
                  case "none": return "#64748B"; // slate
                  case "5m": return "#10B981"; // emerald
                  case "10m": return "#059669"; // dark emerald
                  case "30m": return "#0284c7"; // sky
                  case "1h": return "#8B5CF6"; // violet
                  default: return "#0284c7";
                }
              };
              const remColor = getReminderColor(reminder);
              return (
                <select
                  style={{
                    borderColor: remColor,
                    boxShadow: `0 0 10px ${remColor}15`,
                    color: remColor,
                    fontWeight: "bold"
                  }}
                  className="w-full bg-white dark:bg-[#0A0C10] border rounded-lg p-2.5 outline-none cursor-pointer transition-all duration-300"
                  value={reminder}
                  onChange={(e) => setReminder(e.target.value)}
                >
                  <option value="none" style={{ color: "#64748B" }} className="bg-white dark:bg-[#0A0C10] font-bold">No Reminder</option>
                  <option value="5m" style={{ color: "#10B981" }} className="bg-white dark:bg-[#0A0C10] font-bold">5 Minutes before</option>
                  <option value="10m" style={{ color: "#059669" }} className="bg-white dark:bg-[#0A0C10] font-bold">10 Minutes before</option>
                  <option value="30m" style={{ color: "#0284c7" }} className="bg-white dark:bg-[#0A0C10] font-bold">30 Minutes before</option>
                  <option value="1h" style={{ color: "#8B5CF6" }} className="bg-white dark:bg-[#0A0C10] font-bold">1 Hour before</option>
                </select>
              );
            })()}
          </div>

          {/* Custom Alarm Sound Option */}
          <div className="space-y-1.5">
            <label className="text-slate-600 dark:text-slate-400 font-bold uppercase tracking-widest text-[10px] flex items-center justify-between">
              <span className="flex items-center gap-1">
                <Volume2 className="w-3.5 h-3.5 text-sky-500" /> Custom Reminder Sound
              </span>
              <button
                type="button"
                onClick={() => {
                  try {
                    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
                    if (!AudioContextClass) return;
                    const ctx = new AudioContextClass();
                    playAlarmSound(ctx, alarmSound);
                  } catch (err) {
                    console.error("Failed to play preview", err);
                  }
                }}
                className="text-[9px] bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 px-1.5 py-0.5 rounded font-black hover:bg-sky-500/20 transition cursor-pointer flex items-center gap-1"
              >
                🔊 Play Preview
              </button>
            </label>
            {(() => {
              const getSoundColor = (snd: string) => {
                const soundObj = alarmSoundsList.find(s => s.id === snd);
                if (!soundObj) return "#0284c7";
                switch (soundObj.category) {
                  case "📂 CUSTOM IMPORTED": return "#A855F7";
                  case "🔔 TRADITIONAL BELLS": return "#F59E0B";
                  case "🔊 RETRO INSTRUMENTS": return "#0284c7";
                  case "✨ AMBIENT SYNTHS": return "#10B981";
                  case "👾 CYBERPUNK BEATS": return "#EC4899";
                  default: return "#0284c7";
                }
              };
              const sndColor = getSoundColor(alarmSound);

              const grouped: { [key: string]: typeof alarmSoundsList } = {};
              alarmSoundsList.forEach(s => {
                if (!grouped[s.category]) grouped[s.category] = [];
                grouped[s.category].push(s);
              });

              return (
                <select
                  style={{
                    borderColor: sndColor,
                    boxShadow: `0 0 10px ${sndColor}15`,
                    color: sndColor,
                    fontWeight: "bold"
                  }}
                  className="w-full bg-white dark:bg-[#0A0C10] border rounded-lg p-2.5 outline-none cursor-pointer transition-all duration-300"
                  value={alarmSound}
                  onChange={(e) => setAlarmSound(e.target.value)}
                >
                  {customSounds.length > 0 && (
                    <optgroup label="📂 CUSTOM IMPORTED" style={{ color: "#A855F7" }} className="font-bold bg-white dark:bg-[#0A0C10]">
                      {customSounds.map(cs => (
                        <option value={cs.id} key={cs.id} style={{ color: "#A855F7" }} className="bg-white dark:bg-[#0A0C10] font-bold">
                          🎵 {cs.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {Object.entries(grouped).map(([cat, list]) => {
                    const catColor = cat === "🔔 TRADITIONAL BELLS" ? "#F59E0B" : cat === "🔊 RETRO INSTRUMENTS" ? "#0284c7" : cat === "✨ AMBIENT SYNTHS" ? "#10B981" : "#EC4899";
                    return (
                      <optgroup label={cat} key={cat} style={{ color: catColor }} className="font-bold bg-white dark:bg-[#0A0C10]">
                        {list.map(sound => (
                          <option value={sound.id} key={sound.id} style={{ color: catColor }} className="bg-white dark:bg-[#0A0C10] font-bold">
                            {sound.icon} {sound.name}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              );
            })()}
          </div>

          {/* Location */}
          <div className="space-y-1.5">
            <label className="text-slate-600 dark:text-slate-400 font-bold uppercase tracking-widest text-[10px] flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400" /> Location
            </label>
            <input
              type="text"
              placeholder="Study library, Classroom, Home Desk..."
              className="w-full bg-slate-50 dark:bg-[#0A0C10] text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 outline-none focus:border-sky-500 placeholder:text-slate-400 dark:placeholder:text-slate-600 transition-colors"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          {/* Add Note / Reminders & Sub-steps Field */}
          <div className="space-y-2 p-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl transition-colors">
            <div className="flex items-center justify-between">
              <label className="text-slate-800 dark:text-slate-200 font-black uppercase tracking-wider text-[10.5px] flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-sky-500" /> Add Note / Reminders &amp; Sub-steps
              </label>
              <span className="text-[9px] font-black text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-950 px-2 py-0.5 rounded-full border border-sky-300 dark:border-sky-800/50">
                Task Note
              </span>
            </div>

            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium leading-normal">
              Attach small free-text reminders, study notes, or checklist sub-steps to this task.
            </p>

            {/* Quick Helper Action Pills for Sub-steps & Reminders */}
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  const prefix = description && !description.endsWith("\n") ? "\n• " : "• ";
                  setDescription((prev) => prev + prefix);
                }}
                className="text-[9.5px] bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-500/20 px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1 active:scale-95"
              >
                <ListTodo className="w-3 h-3 text-sky-500" /> + Add Bullet Item
              </button>
              <button
                type="button"
                onClick={() => {
                  const prefix = description && !description.endsWith("\n") ? "\n📌 Reminder: " : "📌 Reminder: ";
                  setDescription((prev) => prev + prefix);
                }}
                className="text-[9.5px] bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/20 px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1 active:scale-95"
              >
                <StickyNote className="w-3 h-3 text-amber-500" /> + Add Reminder Note
              </button>
              <button
                type="button"
                onClick={() => {
                  const lines = description.split("\n").filter(l => l.trim().length > 0);
                  const nextNum = lines.length + 1;
                  const prefix = description && !description.endsWith("\n") ? `\n${nextNum}. ` : `${nextNum}. `;
                  setDescription((prev) => prev + prefix);
                }}
                className="text-[9.5px] bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1 active:scale-95"
              >
                <CheckCircle2 className="w-3 h-3 text-emerald-500" /> + Add Sub-step #
              </button>
            </div>

            <textarea
              rows={3}
              placeholder="Type free-text notes, reminders or sub-steps (e.g., 📌 Read Chapter 4&#10;• Solve exercises 1 to 10&#10;• Review formula flashcards)..."
              className="w-full bg-white dark:bg-[#0A0C10] text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-xs outline-none focus:border-sky-500 leading-relaxed font-sans placeholder:text-slate-400 dark:placeholder:text-slate-600 transition-all font-normal shadow-xs"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* Save / Delete Actions */}
          <div className="flex gap-2 pt-2 border-t border-slate-200 dark:border-slate-800/50">
            <button
              onClick={handleSaveTask}
              className="flex-1 bg-sky-500 hover:bg-sky-600 text-white py-3 px-4 rounded-xl font-bold flex items-center justify-center gap-1.5 transition-all active:scale-98 shadow-md cursor-pointer"
            >
              <Save className="w-4 h-4" /> Save Event
            </button>
            {activeTaskId && (
              <button
                onClick={() => handleDeleteTask(activeTaskId)}
                className="bg-rose-500 hover:bg-rose-600 text-white py-3 px-4 rounded-xl font-bold transition-all active:scale-98 cursor-pointer"
                title="Delete Event"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>



      {/* Beautiful Custom Delete Confirmation Modal (Iframe-Safe) */}
      {taskToDelete && (
        <div className="fixed inset-0 bg-[#0A0C10]/80 backdrop-blur-md z-[9999] flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-[#161B22] border border-red-500/30 rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-5 relative">
            <div className="space-y-3 text-center">
              <div className="mx-auto w-12 h-12 bg-rose-500/15 rounded-2xl flex items-center justify-center border border-rose-500/20 text-rose-500">
                <Trash2 className="w-6 h-6 animate-pulse" />
              </div>

              <h3 className="text-white text-lg font-extrabold tracking-tight">
                Delete Study Event?
              </h3>
              
              <p className="text-slate-400 text-xs leading-normal">
                Are you sure you want to delete this scheduled task:
              </p>
              
              {tasks.find(t => t.id === (taskToDelete.includes("-vh-") ? taskToDelete.split("-vh-")[0] : taskToDelete)) && (
                <div className="py-2.5 px-4 bg-[#0A0C10]/60 border border-slate-800 rounded-xl text-slate-200 font-bold text-xs truncate max-w-full">
                  {tasks.find(t => t.id === (taskToDelete.includes("-vh-") ? taskToDelete.split("-vh-")[0] : taskToDelete))?.title}
                </div>
              )}
              
              <p className="text-slate-500 text-[10px] font-semibold">
                This action is irreversible and will remove it from Sectograph.
              </p>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setTaskToDelete(null)}
                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold py-2.5 px-4 rounded-xl text-xs transition-all active:scale-95 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition-all active:scale-95 shadow-md shadow-rose-600/15 cursor-pointer"
              >
                Delete Task
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULL INTERACTIVE CALENDAR OVERLAY MODAL */}
      {isFullCalendarOpen && (
        <div className="fixed inset-0 z-[9990] bg-[#08090d]/95 backdrop-blur-md flex flex-col justify-between overflow-hidden animate-fadeIn text-white font-sans">
          
          {/* TOP BAR */}
          <div className="relative flex items-center justify-between px-4 py-3 bg-[#0d1017] border-b border-slate-800/80 shadow-md">
            
            {/* LEFT: ☰ Menu Icon for Calendar View Type Selector */}
            <div className="relative">
              <button
                onClick={() => setIsCalendarMenuOpen(!isCalendarMenuOpen)}
                className="p-2 text-slate-300 hover:text-white rounded-xl hover:bg-slate-800/80 transition-colors cursor-pointer border border-slate-800"
                title="Calendar View Options"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Dropdown Menu for Calendar Type */}
              {isCalendarMenuOpen && (
                <div className="absolute left-0 top-12 w-52 bg-[#161B22] border border-slate-700 rounded-2xl shadow-2xl py-2 z-50 animate-fadeIn space-y-1">
                  <div className="px-3 py-1 text-[10px] font-black uppercase text-slate-400 tracking-wider">
                    Select Calendar View
                  </div>
                  <button
                    onClick={() => {
                      setCalendarViewMode("monthly");
                      setIsCalendarMenuOpen(false);
                    }}
                    className={`w-full text-left px-4 py-2 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
                      calendarViewMode === "monthly" ? "bg-indigo-600 text-white font-black" : "text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    📅 Monthly calendar
                  </button>
                  <button
                    onClick={() => {
                      setCalendarViewMode("weekly");
                      setIsCalendarMenuOpen(false);
                    }}
                    className={`w-full text-left px-4 py-2 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
                      calendarViewMode === "weekly" ? "bg-indigo-600 text-white font-black" : "text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    🗓️ Weekly calendar
                  </button>
                  <button
                    onClick={() => {
                      setCalendarViewMode("yearly");
                      setIsCalendarMenuOpen(false);
                    }}
                    className={`w-full text-left px-4 py-2 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
                      calendarViewMode === "yearly" ? "bg-indigo-600 text-white font-black" : "text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    📆 Yearly calendar
                  </button>
                </div>
              )}
            </div>

            {/* CENTER: Month & Year Selector (e.g. AUG 2026) */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (viewMonth === 0) {
                    setViewMonth(11);
                    setViewYear(viewYear - 1);
                  } else {
                    setViewMonth(viewMonth - 1);
                  }
                }}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-1.5">
                <span className="text-base sm:text-lg font-black tracking-wider uppercase text-white font-serif">
                  {monthNames[viewMonth]}
                </span>
                <select
                  value={viewYear}
                  onChange={(e) => setViewYear(parseInt(e.target.value))}
                  className="bg-transparent text-base sm:text-lg font-black tracking-wider text-indigo-400 outline-none cursor-pointer border-b border-indigo-500/40"
                >
                  {Array.from({ length: 20 }, (_, i) => 2020 + i).map((y) => (
                    <option key={y} value={y} className="bg-[#161B22] text-white font-sans text-sm">
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={() => {
                  if (viewMonth === 11) {
                    setViewMonth(0);
                    setViewYear(viewYear + 1);
                  } else {
                    setViewMonth(viewMonth + 1);
                  }
                }}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* RIGHT: Today Day Badge [11] & Close Button */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const todayStr = getTodayDateString();
                  const todayParts = todayStr.split("-").map(Number);
                  setSelectedDate(todayStr);
                  setViewYear(todayParts[0]);
                  setViewMonth(todayParts[1] - 1);
                }}
                className="px-2.5 py-1 rounded-xl bg-indigo-950/80 hover:bg-indigo-600 border border-indigo-700/60 text-indigo-200 hover:text-white font-mono font-black text-xs sm:text-sm tracking-tight cursor-pointer transition-all shadow-xs"
                title="Jump to Today's Date"
              >
                [{new Date().getDate()}]
              </button>

              <button
                onClick={() => setIsFullCalendarOpen(false)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 cursor-pointer"
                title="Close Calendar"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          {/* CALENDAR MAIN BODY */}
          <div className="flex-1 overflow-y-auto p-2 sm:p-4 bg-[#08090d]">
            {/* MONTHLY CALENDAR VIEW */}
            {calendarViewMode === "monthly" && (
              <div className="max-w-5xl mx-auto space-y-2">
                {/* Day Headers (S M T W T F S) */}
                <div className="grid grid-cols-7 text-center font-serif italic font-bold text-xs sm:text-sm py-1 border-b border-slate-800/80">
                  <span className="text-red-500 font-extrabold">S</span>
                  <span className="text-slate-300">M</span>
                  <span className="text-slate-300">T</span>
                  <span className="text-slate-300">W</span>
                  <span className="text-slate-300">T</span>
                  <span className="text-slate-300">F</span>
                  <span className="text-slate-300">S</span>
                </div>

                {/* Monthly Days Grid */}
                <div className="grid grid-cols-7 gap-1 sm:gap-2 auto-rows-fr">
                  {monthGridCells.map((cell, idx) => {
                    const isSelected = cell.dateStr === selectedDate;
                    const isCurrentMonth = cell.isCurrentMonth;
                    const dayNum = cell.dayNum;
                    const cellTasks = expandRecurringTasks(tasks, cell.dateStr);

                    return (
                      <div
                        key={`cal-grid-${cell.dateStr}-${idx}`}
                        onClick={() => setSelectedDate(cell.dateStr)}
                        className={`min-h-[85px] sm:min-h-[110px] p-1.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-start overflow-hidden ${
                          isSelected
                            ? "ring-2 ring-blue-500 border-blue-400 bg-blue-950/40 shadow-lg scale-[1.01]"
                            : isCurrentMonth
                            ? "bg-[#12161f]/90 border-slate-800/80 hover:border-slate-700"
                            : "bg-slate-950/30 border-slate-900/40 opacity-30"
                        }`}
                      >
                        {/* Date Number Header */}
                        <div className="flex items-center justify-between px-0.5 mb-1">
                          <span className={`text-xs font-black font-serif ${
                            cell.isSunday ? "text-red-500" : isCurrentMonth ? "text-slate-200" : "text-slate-600"
                          }`}>
                            {dayNum}
                          </span>
                          {cell.isToday && (
                            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" title="Today" />
                          )}
                        </div>

                        {/* Task Badges Stacked Vertically */}
                        <div className="space-y-1 overflow-y-auto max-h-[85px] scrollbar-none pr-0.5">
                          {cellTasks.map((task) => (
                            <div
                              key={`cell-task-${task.id}`}
                              style={{
                                backgroundColor: task.color || "#3b82f6",
                                color: getContrastTextColor(task.color)
                              }}
                              className="px-1.5 py-0.5 rounded text-[8.5px] sm:text-[9.5px] font-black truncate leading-tight tracking-tight shadow-2xs uppercase flex items-center justify-between gap-1"
                              title={`${task.title} (${formatTimeRangeTo12Hour(task.startTime, task.endTime, task.allDay)})`}
                            >
                              <span className="truncate">{task.title}</span>
                              {task.startTime && (
                                <span className="text-[7.5px] opacity-90 font-mono shrink-0">{formatTimeTo12Hour(task.startTime)}</span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* WEEKLY CALENDAR VIEW */}
            {calendarViewMode === "weekly" && (
              <div className="max-w-5xl mx-auto space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
                  {currentWeekDays.map((wDay) => {
                    const isSelected = wDay.dateStr === selectedDate;
                    const dayTasks = expandRecurringTasks(tasks, wDay.dateStr);

                    return (
                      <div
                        key={`week-day-${wDay.dateStr}`}
                        onClick={() => setSelectedDate(wDay.dateStr)}
                        className={`p-3 rounded-2xl border transition-all cursor-pointer min-h-[140px] flex flex-col justify-start ${
                          isSelected ? "bg-blue-950/40 border-blue-500 ring-2 ring-blue-500" : "bg-[#12161f] border-slate-800 hover:border-slate-700"
                        }`}
                      >
                        <div className="flex items-center justify-between pb-2 border-b border-slate-800 mb-2">
                          <span className="text-xs font-black uppercase text-indigo-400">{wDay.dayName}</span>
                          <span className={`text-sm font-black font-mono ${isSelected ? "text-blue-400" : "text-white"}`}>{wDay.dayNum}</span>
                        </div>
                        <div className="space-y-1.5 flex-1 overflow-y-auto">
                          {dayTasks.map((t) => (
                            <div
                              key={`wt-${t.id}`}
                              style={{ backgroundColor: t.color || "#3b82f6", color: getContrastTextColor(t.color) }}
                              className="p-1.5 rounded-lg text-[10px] font-extrabold truncate"
                            >
                              <div>{t.title}</div>
                              <div className="text-[8px] opacity-80 font-mono">{formatTimeRangeTo12Hour(t.startTime, t.endTime, t.allDay)}</div>
                            </div>
                          ))}
                          {dayTasks.length === 0 && (
                            <div className="text-[10px] text-slate-600 italic py-2">No tasks</div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* YEARLY CALENDAR VIEW */}
            {calendarViewMode === "yearly" && (
              <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 py-2">
                {Array.from({ length: 12 }, (_, mIdx) => (
                  <div
                    key={`yearly-m-${mIdx}`}
                    className="p-3 bg-[#12161f] border border-slate-800 rounded-2xl space-y-2 hover:border-indigo-500/50 transition-colors"
                  >
                    <h5 className="font-serif font-black text-sm uppercase tracking-wider text-indigo-400 border-b border-slate-800 pb-1 flex justify-between">
                      <span>{monthNames[mIdx]}</span>
                      <span className="text-slate-500 font-mono">{viewYear}</span>
                    </h5>
                    <div className="grid grid-cols-7 text-center text-[9px] font-bold text-slate-500">
                      <span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span>
                    </div>
                    <div className="grid grid-cols-7 text-center text-[10px] gap-1">
                      {getYearlyMonthGrid(viewYear, mIdx).map((cell, cIdx) => (
                        <button
                          key={`yr-c-${cell.dateStr}-${cIdx}`}
                          onClick={() => {
                            setSelectedDate(cell.dateStr);
                            setViewMonth(mIdx);
                            setCalendarViewMode("monthly");
                          }}
                          className={`py-0.5 rounded font-mono text-[9px] cursor-pointer transition-all ${
                            cell.dateStr === selectedDate
                              ? "bg-blue-600 text-white font-black scale-110"
                              : cell.hasTasks
                              ? "bg-indigo-500/20 text-indigo-300 font-bold border border-indigo-500/30"
                              : "text-slate-400 hover:text-white"
                          }`}
                        >
                          {cell.dayNum}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* SELECTED DATE TASKS SUMMARY SECTION UNDER THE CALENDAR */}
            <div className="max-w-5xl mx-auto mt-4 pt-4 border-t border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-indigo-400" />
                  <span className="text-xs font-black uppercase tracking-wider text-slate-300">
                    Scheduled Tasks for {selectedDate}:
                  </span>
                  <span className="text-[10px] font-bold bg-indigo-950 text-indigo-300 border border-indigo-700/50 px-2 py-0.5 rounded-full">
                    {expandRecurringTasks(tasks, selectedDate).length} Task(s)
                  </span>
                </div>
              </div>

              {expandRecurringTasks(tasks, selectedDate).length === 0 ? (
                <div className="p-3 bg-[#12161f] border border-slate-800/60 rounded-2xl text-center text-slate-500 text-xs font-medium italic">
                  No tasks scheduled for {selectedDate}. Click "+ Add event" below to create one!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-[360px] overflow-y-auto pr-1">
                  {expandRecurringTasks(tasks, selectedDate).map((t) => (
                    <div
                      key={`cal-modal-task-${t.id}`}
                      style={{ borderColor: `${t.color || "#3b82f6"}60` }}
                      className="p-3 bg-[#12161f] border rounded-2xl flex items-center justify-between gap-2.5 hover:bg-slate-800/60 transition-all shadow-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs"
                          style={{ backgroundColor: t.color || "#3b82f6" }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-black text-white truncate">{t.title}</div>
                          <div className="text-[10.5px] text-indigo-300 font-mono font-extrabold flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3 text-indigo-400 shrink-0" />
                            <span>{formatTimeRangeTo12Hour(t.startTime, t.endTime, t.allDay)}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          setIsFullCalendarOpen(false);
                          openEditEditor(t);
                        }}
                        className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700/80 rounded-lg transition-colors cursor-pointer shrink-0"
                        title="Edit Task"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* BOTTOM BAR (Add Event Input Pill & Floating Circular Blue + Button) */}
          <div className="p-3 sm:p-4 bg-[#0d1017] border-t border-slate-800 flex items-center justify-between gap-3">
            {/* Input Pill Button */}
            <button
              onClick={() => {
                setIsFullCalendarOpen(false);
                openCreateEditor();
              }}
              className="flex-1 bg-[#161b22] hover:bg-slate-800 border border-slate-700/80 rounded-full py-3 px-5 text-left text-xs sm:text-sm font-semibold text-slate-300 transition-all flex items-center justify-between cursor-pointer group shadow-lg"
            >
              <span>Add event on {selectedDate ? selectedDate.split("-")[2] : ""}...</span>
              <Plus className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
            </button>

            {/* Circular Blue Floating + Button */}
            <button
              onClick={() => {
                setIsFullCalendarOpen(false);
                openCreateEditor();
              }}
              className="w-12 h-12 rounded-full bg-blue-500 hover:bg-blue-400 text-white flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition-all cursor-pointer shrink-0"
              title="Add Event"
            >
              <Plus className="w-6 h-6 stroke-[2.5]" />
            </button>
          </div>

        </div>
      )}
    </div>
  );
};
