import React, { useState, useRef } from "react";
import { ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Clock, Calendar as CalendarIcon, X, Check } from "lucide-react";
import {
  formatTimeTo12Hour,
  formatSectographDate,
  formatDurationPill,
  parseTimeToHoursMinutes,
  formatToHHMM,
} from "../utils/timeFormat";

interface SectographEventTimePickerProps {
  allDay: boolean;
  setAllDay: (v: boolean) => void;
  taskDate: string; // Start Date YYYY-MM-DD
  setTaskDate: (d: string) => void;
  endDate?: string; // End Date YYYY-MM-DD
  setEndDate?: (d: string) => void;
  startTime: string; // HH:MM (24-hr)
  endTime: string; // HH:MM (24-hr)
  onStartTimeChange: (t: string) => void;
  onEndTimeChange: (t: string) => void;
  durationHours: number;
  onDurationChange: (h: number) => void;
}

export const SectographEventTimePicker: React.FC<SectographEventTimePickerProps> = ({
  allDay,
  setAllDay,
  taskDate,
  setTaskDate,
  endDate,
  setEndDate,
  startTime,
  endTime,
  onStartTimeChange,
  onEndTimeChange,
  durationHours,
  onDurationChange,
}) => {
  const currentEndDate = endDate || taskDate;
  const updateEndDate = setEndDate || setTaskDate;

  // Native input refs for fallback / quick picker trigger
  const startDateInputRef = useRef<HTMLInputElement>(null);
  const endDateInputRef = useRef<HTMLInputElement>(null);
  const startTimeInputRef = useRef<HTMLInputElement>(null);
  const endTimeInputRef = useRef<HTMLInputElement>(null);

  // Modal Picker States
  const [activeDateModal, setActiveDateModal] = useState<"start" | "end" | null>(null);
  const [activeTimeModal, setActiveTimeModal] = useState<"start" | "end" | null>(null);

  // Calendar Modal Navigation State (Year & Month for browsing)
  const [calendarViewDate, setCalendarViewDate] = useState(() => {
    const parts = (taskDate || "").split("-").map(Number);
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1])) {
      return new Date(parts[0], parts[1] - 1, 1);
    }
    return new Date();
  });

  // Clock Modal State
  const [clockMode, setClockMode] = useState<"hour" | "minute">("hour");
  const [tempHour12, setTempHour12] = useState<number>(8);
  const [tempMinute, setTempMinute] = useState<number>(0);
  const [tempIsPm, setTempIsPm] = useState<boolean>(false);

  // When opening date modal, initialize view date to the selected date
  const openDateModal = (type: "start" | "end") => {
    const targetDateStr = type === "start" ? taskDate : currentEndDate;
    const parts = (targetDateStr || "").split("-").map(Number);
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1])) {
      setCalendarViewDate(new Date(parts[0], parts[1] - 1, 1));
    } else {
      setCalendarViewDate(new Date());
    }
    setActiveDateModal(type);
  };

  // When opening time modal, parse target time into 12-hour components
  const openTimeModal = (type: "start" | "end") => {
    const targetTimeStr = type === "start" ? startTime : endTime;
    const { hours, minutes } = parseTimeToHoursMinutes(targetTimeStr || "09:00");
    const isPm = hours >= 12;
    let h12 = hours % 12;
    if (h12 === 0) h12 = 12;
    setTempHour12(h12);
    setTempMinute(minutes);
    setTempIsPm(isPm);
    setClockMode("hour");
    setActiveTimeModal(type);
  };

  const handleApplyClockTime = () => {
    let h24 = tempHour12 % 12;
    if (tempIsPm) h24 += 12;
    const formatted = formatToHHMM(h24, tempMinute);
    if (activeTimeModal === "start") {
      onStartTimeChange(formatted);
    } else if (activeTimeModal === "end") {
      onEndTimeChange(formatted);
    }
    setActiveTimeModal(null);
  };

  // Extract day number for the blue square badge & circular dial
  const dayNumber = React.useMemo(() => {
    try {
      if (taskDate && taskDate.includes("-")) {
        const parts = taskDate.split("-");
        const parsed = parseInt(parts[2], 10);
        if (!isNaN(parsed) && parsed > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return new Date().getDate();
  }, [taskDate]);

  // Calculate angles for the circular clock dial widget (Image 2 style)
  const { arcLength, circumference, dashOffset } = React.useMemo(() => {
    const [shStr, smStr] = (startTime || "08:00").split(":");
    const sh = parseInt(shStr, 10) || 0;
    const sm = parseInt(smStr, 10) || 0;

    // 12-hour clock representation (360 deg = 12 hours)
    const startHour12 = (sh % 12) + sm / 60;
    const sAngle = (startHour12 / 12) * 360;

    // Duration angle (capped to 12h = 360 deg)
    const dHours = Math.min(Math.max(durationHours || 1, 0.25), 12);
    const dAngle = (dHours / 12) * 360;

    const R = 32;
    const C = 2 * Math.PI * R; // ~201.06
    const len = (dAngle / 360) * C;
    // Rotate so 0 degrees is at 12 o'clock (top)
    const offset = -( (sAngle / 360) * C ) + (C / 4);

    return {
      arcLength: len,
      circumference: C,
      dashOffset: offset,
    };
  }, [startTime, durationHours]);

  // Calendar Generation Helpers
  const year = calendarViewDate.getFullYear();
  const month = calendarViewDate.getMonth(); // 0-indexed
  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const daysOfWeek = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

  const firstDayIndex = new Date(year, month, 1).getDay();
  const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthTotalDays = new Date(year, month, 0).getDate();

  const handleSelectDate = (d: number, monthOffset: number = 0) => {
    let targetYear = year;
    let targetMonth = month + monthOffset;
    if (targetMonth < 0) {
      targetMonth = 11;
      targetYear -= 1;
    } else if (targetMonth > 11) {
      targetMonth = 0;
      targetYear += 1;
    }
    const mStr = String(targetMonth + 1).padStart(2, "0");
    const dStr = String(d).padStart(2, "0");
    const formattedDate = `${targetYear}-${mStr}-${dStr}`;

    if (activeDateModal === "start") {
      setTaskDate(formattedDate);
    } else if (activeDateModal === "end") {
      updateEndDate(formattedDate);
    }
    setActiveDateModal(null);
  };

  const isSelectedDate = (d: number, monthOffset: number = 0) => {
    let targetYear = year;
    let targetMonth = month + monthOffset;
    if (targetMonth < 0) {
      targetMonth = 11;
      targetYear -= 1;
    } else if (targetMonth > 11) {
      targetMonth = 0;
      targetYear += 1;
    }
    const mStr = String(targetMonth + 1).padStart(2, "0");
    const dStr = String(d).padStart(2, "0");
    const formatted = `${targetYear}-${mStr}-${dStr}`;
    const checkAgainst = activeDateModal === "start" ? taskDate : currentEndDate;
    return formatted === checkAgainst;
  };

  return (
    <div className="w-full bg-white dark:bg-[#121720] border border-slate-200 dark:border-slate-800/80 rounded-3xl p-4 sm:p-5 shadow-xs transition-colors select-none font-serif relative">
      {/* Top Grid Area: Left Column (All-day + Start Row + End Row) & Right Column (Circular Clock Dial) */}
      <div className="grid grid-cols-[1fr_auto] items-center gap-3">
        {/* Left Side Rows */}
        <div className="space-y-3">
          {/* Row 1: 24 Badge + All-day label + Toggle Switch */}
          <div className="flex items-center gap-3">
            {/* Sky Blue Square Date Badge */}
            <div className="w-7 h-7 rounded-lg bg-sky-500 text-white flex items-center justify-center italic font-bold text-sm shadow-xs shrink-0 select-none">
              {dayNumber}
            </div>

            {/* All-day Label (Italic serif) */}
            <span className="italic text-base sm:text-lg text-slate-800 dark:text-slate-100 font-normal">
              All-day
            </span>

            {/* iOS-style Toggle Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={allDay}
              onClick={() => setAllDay(!allDay)}
              className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-200 outline-none flex items-center cursor-pointer ml-1 ${
                allDay ? "bg-sky-500" : "bg-slate-300 dark:bg-slate-700"
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-200 ${
                  allDay ? "translate-x-6" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {!allDay && (
            <>
              {/* Row 2: Start Date & Start Time */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2 min-w-0">
                  <ChevronDown className="w-5 h-5 text-sky-500 shrink-0 stroke-[2.8]" />

                  {/* Start Date Display (Click to open Calendar Modal) */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => openDateModal("start")}
                      className="italic text-base sm:text-[17px] text-slate-800 dark:text-slate-100 hover:text-sky-500 dark:hover:text-sky-400 font-normal transition cursor-pointer text-left truncate px-1 py-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Click to select start date from calendar"
                    >
                      {formatSectographDate(taskDate)}
                    </button>
                    <input
                      ref={startDateInputRef}
                      type="date"
                      value={taskDate}
                      onChange={(e) => setTaskDate(e.target.value)}
                      className="absolute opacity-0 pointer-events-none w-0 h-0"
                    />
                  </div>
                </div>

                {/* Start Time Display (Click to open Clock Picker Modal) */}
                <div className="relative shrink-0 pr-2">
                  <button
                    type="button"
                    onClick={() => openTimeModal("start")}
                    className="italic text-base sm:text-[17px] text-slate-800 dark:text-slate-100 hover:text-sky-500 dark:hover:text-sky-400 font-normal transition cursor-pointer px-2 py-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Click to select start time from clock"
                  >
                    {formatTimeTo12Hour(startTime, true)}
                  </button>
                  <input
                    ref={startTimeInputRef}
                    type="time"
                    value={startTime}
                    onChange={(e) => onStartTimeChange(e.target.value)}
                    className="absolute opacity-0 pointer-events-none w-0 h-0"
                  />
                </div>
              </div>

              {/* Row 3: End Date & End Time */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ChevronUp className="w-5 h-5 text-sky-500 shrink-0 stroke-[2.8]" />

                  {/* End Date Display (Click to open Calendar Modal) */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => openDateModal("end")}
                      className="italic text-base sm:text-[17px] text-slate-800 dark:text-slate-100 hover:text-sky-500 dark:hover:text-sky-400 font-normal transition cursor-pointer text-left truncate px-1 py-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Click to select end date from calendar"
                    >
                      {formatSectographDate(currentEndDate)}
                    </button>
                    <input
                      ref={endDateInputRef}
                      type="date"
                      value={currentEndDate}
                      onChange={(e) => updateEndDate(e.target.value)}
                      className="absolute opacity-0 pointer-events-none w-0 h-0"
                    />
                  </div>
                </div>

                {/* End Time Display (Click to open Clock Picker Modal) */}
                <div className="relative shrink-0 pr-2">
                  <button
                    type="button"
                    onClick={() => openTimeModal("end")}
                    className="italic text-base sm:text-[17px] text-slate-800 dark:text-slate-100 hover:text-sky-500 dark:hover:text-sky-400 font-normal transition cursor-pointer px-2 py-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Click to select end time from clock"
                  >
                    {formatTimeTo12Hour(endTime, true)}
                  </button>
                  <input
                    ref={endTimeInputRef}
                    type="time"
                    value={endTime}
                    onChange={(e) => onEndTimeChange(e.target.value)}
                    className="absolute opacity-0 pointer-events-none w-0 h-0"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right Side: Circular Sectograph Donut Clock Dial Widget (Image 2) */}
        {!allDay && (
          <div className="shrink-0 flex items-center justify-center pl-1">
            <div className="relative w-[78px] h-[78px] sm:w-[86px] sm:h-[86px] flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 80 80">
                {/* Background Ring Track */}
                <circle
                  cx="40"
                  cy="40"
                  r="32"
                  fill="transparent"
                  stroke="currentColor"
                  strokeWidth="8"
                  className="text-slate-200 dark:text-slate-800"
                />
                {/* Active Event Segment Arc */}
                <circle
                  cx="40"
                  cy="40"
                  r="32"
                  fill="transparent"
                  stroke="#38bdf8"
                  strokeWidth="8"
                  strokeDasharray={`${arcLength} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="round"
                  className="transition-all duration-300"
                />
              </svg>

              {/* Center Large Day Number (Image 2 style) */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span className="italic font-normal text-3xl sm:text-[34px] text-slate-800 dark:text-slate-100 tracking-tight">
                  {dayNumber}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Row 4: Duration Drafting Compass + Segmented Ruler Slider Bar + Duration Pill Badge */}
      {!allDay && (
        <div className="mt-4 pt-3 space-y-1">
          <div className="flex items-center gap-3">
            {/* Drafting Compass / Calipers Icon (Image 2 exact icon) */}
            <div className="text-sky-500 shrink-0 flex items-center justify-center">
              <svg
                className="w-5 h-5 text-sky-500 stroke-[2.2]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="5" r="1.8" />
                <path d="m4.93 19 4.24-10.24" />
                <path d="m14.83 8.76 4.24 10.24" />
                <path d="M7.5 15h9" />
              </svg>
            </div>

            {/* Segmented Ruler Slider Bar Container */}
            <div className="flex-1 relative flex flex-col justify-center">
              {/* Slider with segmented ticks */}
              <div className="relative flex items-center w-full py-1">
                {/* Background Track with segments */}
                <div className="absolute left-0 right-0 h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden flex">
                  {Array.from({ length: 16 }).map((_, i) => (
                    <div
                      key={i}
                      className={`flex-1 border-r last:border-r-0 border-white dark:border-[#121720] transition-colors ${
                        (durationHours / 4) * 16 > i ? "bg-sky-400" : "bg-transparent"
                      }`}
                    />
                  ))}
                </div>

                {/* Range Input */}
                <input
                  type="range"
                  min="0.25"
                  max="4"
                  step="0.25"
                  value={Math.min(durationHours, 4)}
                  onChange={(e) => onDurationChange(parseFloat(e.target.value))}
                  className="w-full h-4 opacity-0 cursor-pointer z-10"
                />

                {/* Blue Slider Knob */}
                <div
                  className="absolute w-4 h-4 rounded-full bg-sky-500 shadow-md ring-2 ring-white dark:ring-[#121720] pointer-events-none transform -translate-x-1/2 transition-all"
                  style={{
                    left: `${Math.min((durationHours / 4) * 100, 100)}%`,
                  }}
                />
              </div>

              {/* Ticks Numbers Row: 0, 1h, 2h, 3h, 4+ (Image 2 style) */}
              <div className="flex justify-between text-xs italic text-slate-800 dark:text-slate-300 font-normal px-0.5 pt-0.5">
                <span>0</span>
                <span>1h</span>
                <span>2h</span>
                <span>3h</span>
                <span>4+</span>
              </div>
            </div>

            {/* Sky Blue Duration Pill Badge (Image 2 style) */}
            <div className="shrink-0">
              <span className="bg-sky-500 text-white italic text-xs font-bold px-3 py-1 rounded-full shadow-xs inline-block">
                {formatDurationPill(durationHours)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 📅 CALENDAR DATE PICKER MODAL (Independent for Start Date & End Date)     */}
      {/* ========================================================================= */}
      {activeDateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className="w-full max-w-sm bg-white dark:bg-[#151c28] border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-2xl space-y-4 font-sans text-slate-900 dark:text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-sky-500/10 dark:bg-sky-500/20 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                  <CalendarIcon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold capitalize">
                    Select {activeDateModal === "start" ? "Start Date" : "End Date"}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {formatSectographDate(activeDateModal === "start" ? taskDate : currentEndDate)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveDateModal(null)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Month & Year Navigation */}
            <div className="flex items-center justify-between px-1">
              <button
                type="button"
                onClick={() => setCalendarViewDate(new Date(year, month - 1, 1))}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="text-sm font-bold">
                {monthNames[month]} {year}
              </div>
              <button
                type="button"
                onClick={() => setCalendarViewDate(new Date(year, month + 1, 1))}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* 7 Days of Week Headers */}
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-400 dark:text-slate-500">
              {daysOfWeek.map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1 text-center text-xs">
              {/* Prev Month Infill */}
              {Array.from({ length: firstDayIndex }).map((_, i) => {
                const dayNum = prevMonthTotalDays - firstDayIndex + i + 1;
                return (
                  <button
                    key={`prev-${i}`}
                    type="button"
                    onClick={() => handleSelectDate(dayNum, -1)}
                    className="h-9 rounded-xl text-slate-300 dark:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800/50 flex items-center justify-center transition"
                  >
                    {dayNum}
                  </button>
                );
              })}

              {/* Current Month Days */}
              {Array.from({ length: totalDaysInMonth }).map((_, i) => {
                const dayNum = i + 1;
                const isSelected = isSelectedDate(dayNum, 0);
                const isToday =
                  new Date().getDate() === dayNum &&
                  new Date().getMonth() === month &&
                  new Date().getFullYear() === year;

                return (
                  <button
                    key={`curr-${dayNum}`}
                    type="button"
                    onClick={() => handleSelectDate(dayNum, 0)}
                    className={`h-9 rounded-xl font-medium flex items-center justify-center transition cursor-pointer ${
                      isSelected
                        ? "bg-sky-500 text-white font-bold shadow-md scale-105"
                        : isToday
                        ? "border border-sky-500/50 text-sky-600 dark:text-sky-400 font-bold hover:bg-sky-50 dark:hover:bg-sky-950/40"
                        : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>

            {/* Quick Actions & Close */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  const y = now.getFullYear();
                  const m = String(now.getMonth() + 1).padStart(2, "0");
                  const d = String(now.getDate()).padStart(2, "0");
                  const formatted = `${y}-${m}-${d}`;
                  if (activeDateModal === "start") setTaskDate(formatted);
                  else updateEndDate(formatted);
                  setActiveDateModal(null);
                }}
                className="px-3 py-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded-xl transition"
              >
                Set Today
              </button>
              <button
                type="button"
                onClick={() => setActiveDateModal(null)}
                className="px-4 py-1.5 text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl hover:opacity-90 transition shadow-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ⏰ INTERACTIVE CLOCK TIME PICKER MODAL (Start Time & End Time)             */}
      {/* ========================================================================= */}
      {activeTimeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className="w-full max-w-sm bg-white dark:bg-[#151c28] border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-2xl space-y-4 font-sans text-slate-900 dark:text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-sky-500/10 dark:bg-sky-500/20 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold capitalize">
                    Set {activeTimeModal === "start" ? "Start Time" : "End Time"}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    {String(tempHour12).padStart(2, "0")}:{String(tempMinute).padStart(2, "0")} {tempIsPm ? "PM" : "AM"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTimeModal(null)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Time Display Header & AM/PM Switcher */}
            <div className="flex items-center justify-between bg-slate-50 dark:bg-[#0f141d] p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800">
              {/* Hour & Minute selector buttons */}
              <div className="flex items-center gap-1 font-mono text-2xl sm:text-3xl font-black">
                <button
                  type="button"
                  onClick={() => setClockMode("hour")}
                  className={`px-2.5 py-1 rounded-xl transition cursor-pointer ${
                    clockMode === "hour"
                      ? "bg-sky-500 text-white shadow-md scale-105"
                      : "text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800"
                  }`}
                >
                  {String(tempHour12).padStart(2, "0")}
                </button>
                <span className="text-slate-400 dark:text-slate-600 animate-pulse">:</span>
                <button
                  type="button"
                  onClick={() => setClockMode("minute")}
                  className={`px-2.5 py-1 rounded-xl transition cursor-pointer ${
                    clockMode === "minute"
                      ? "bg-sky-500 text-white shadow-md scale-105"
                      : "text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800"
                  }`}
                >
                  {String(tempMinute).padStart(2, "0")}
                </button>
              </div>

              {/* AM / PM Toggle */}
              <div className="flex flex-col gap-1 bg-slate-200/80 dark:bg-slate-800 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setTempIsPm(false)}
                  className={`px-2.5 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                    !tempIsPm
                      ? "bg-sky-500 text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                  }`}
                >
                  AM
                </button>
                <button
                  type="button"
                  onClick={() => setTempIsPm(true)}
                  className={`px-2.5 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                    tempIsPm
                      ? "bg-sky-500 text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                  }`}
                >
                  PM
                </button>
              </div>
            </div>

            {/* Circular Analog Clock Dial Face */}
            <div className="flex justify-center py-2">
              <div className="relative w-52 h-52 sm:w-56 sm:h-56 rounded-full bg-slate-100 dark:bg-[#0e131c] border border-slate-200 dark:border-slate-800 shadow-inner flex items-center justify-center select-none">
                {/* Center Pin */}
                <div className="absolute w-3 h-3 rounded-full bg-sky-500 z-20 shadow-xs ring-2 ring-white dark:ring-[#0e131c]" />

                {/* Clock Hand Pointer */}
                {(() => {
                  const val = clockMode === "hour" ? tempHour12 : tempMinute / 5;
                  const deg = (val / 12) * 360;
                  return (
                    <div
                      className="absolute top-1/2 left-1/2 w-0.5 h-[76px] bg-sky-500 origin-top transform -translate-x-1/2 z-10 transition-transform duration-200"
                      style={{
                        transform: `translate(-50%, 0) rotate(${deg + 180}deg)`,
                      }}
                    >
                      <div className="absolute -bottom-3.5 left-1/2 transform -translate-x-1/2 w-7 h-7 rounded-full bg-sky-500/20 border border-sky-400" />
                    </div>
                  );
                })()}

                {/* 12 Numbers Circle (Hours: 1..12 or Minutes: 00..55) */}
                {Array.from({ length: 12 }).map((_, i) => {
                  const num = i + 1;
                  const angle = ((num * 30) - 90) * (Math.PI / 180);
                  const radius = 80; // Distance from center
                  const x = radius * Math.cos(angle);
                  const y = radius * Math.sin(angle);

                  const isSelected =
                    clockMode === "hour"
                      ? tempHour12 === num
                      : tempMinute === ((num % 12) * 5);

                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => {
                        if (clockMode === "hour") {
                          setTempHour12(num);
                          setClockMode("minute"); // Auto step to minute
                        } else {
                          setTempMinute((num % 12) * 5);
                        }
                      }}
                      className={`absolute w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center transition z-30 cursor-pointer ${
                        isSelected
                          ? "bg-sky-500 text-white shadow-md scale-110"
                          : "text-slate-700 dark:text-slate-200 hover:bg-sky-100 dark:hover:bg-slate-800"
                      }`}
                      style={{
                        transform: `translate(${x}px, ${y}px)`,
                      }}
                    >
                      {clockMode === "hour"
                        ? num
                        : String((num % 12) * 5).padStart(2, "0")}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Minute Granularity Buttons (when minute mode is active) */}
            {clockMode === "minute" && (
              <div className="grid grid-cols-4 gap-1.5">
                {[0, 15, 30, 45].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTempMinute(m)}
                    className={`py-1 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      tempMinute === m
                        ? "bg-sky-500 text-white font-bold shadow-xs"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
                    }`}
                  >
                    :{String(m).padStart(2, "0")} min
                  </button>
                ))}
              </div>
            )}

            {/* Bottom Actions */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  let h = now.getHours();
                  const m = now.getMinutes();
                  const isPm = h >= 12;
                  let h12 = h % 12;
                  if (h12 === 0) h12 = 12;
                  setTempHour12(h12);
                  setTempMinute(m);
                  setTempIsPm(isPm);
                }}
                className="px-3 py-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded-xl transition"
              >
                Current Time
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTimeModal(null)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApplyClockTime}
                  className="px-4 py-1.5 text-xs font-bold bg-sky-500 hover:bg-sky-600 text-white rounded-xl shadow-xs transition flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> Apply Time
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
