import React, { useState, useEffect, useRef } from "react";
import { StudyRecord } from "../types";
import { Play, Pause, Square, RotateCcw, Clock, Zap, History, Calendar, Trash2, ChevronLeft, ChevronRight, X } from "lucide-react";
import { getTodayDateString } from "../data";

interface StudyTimerTabProps {
  studyRecords: StudyRecord[];
  setStudyRecords: React.Dispatch<React.SetStateAction<StudyRecord[]>>;
}

export const StudyTimerTab: React.FC<StudyTimerTabProps> = ({ studyRecords, setStudyRecords }) => {
  const [mode, setMode] = useState<"timer" | "stopwatch">("stopwatch");
  const [isRunning, setIsRunning] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [currentCalendarDate, setCurrentCalendarDate] = useState(new Date());

  // Helper to calculate total study seconds logged on a specific day of a month
  const getDailyTotalSeconds = (y: number, m: number, d: number): number => {
    let total = 0;
    studyRecords.forEach((rec) => {
      try {
        const recordDate = new Date(rec.date);
        if (
          recordDate.getFullYear() === y &&
          recordDate.getMonth() === m &&
          recordDate.getDate() === d
        ) {
          total += rec.durationSeconds;
        }
      } catch (e) {
        // Ignore parsing errors
      }
    });
    return total;
  };

  // Format total seconds into a compact string like "1h 45m" or "25m" or "40s"
  const formatShortDuration = (totalSecs: number): string => {
    if (totalSecs <= 0) return "";
    const h = Math.floor(totalSecs / 3600);
    const m = Math.floor((totalSecs % 3600) / 60);
    const s = totalSecs % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m`;
    return `${s}s`;
  };

  // Time States
  // For Stopwatch: stores elapsed time in centiseconds (1 second = 100 centiseconds)
  const [stopwatchCentiseconds, setStopwatchCentiseconds] = useState(0);

  // For Timer: stores customizable hours, minutes, seconds, and remaining centiseconds
  const [timerHours, setTimerHours] = useState(0);
  const [timerMinutes, setTimerMinutes] = useState(25);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerCentiseconds, setTimerCentiseconds] = useState(25 * 60 * 100);

  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const getTimerTotalSeconds = () => {
    let secs = timerHours * 3600 + timerMinutes * 60 + timerSeconds;
    if (secs < 1) secs = 1;
    if (secs > 99 * 3600) secs = 99 * 3600;
    return secs;
  };

  const updateTimerCentiseconds = (h: number, m: number, s: number) => {
    let totalSecs = h * 3600 + m * 60 + s;
    if (totalSecs < 1) totalSecs = 1;
    if (totalSecs > 99 * 3600) totalSecs = 99 * 3600;
    setTimerCentiseconds(totalSecs * 100);
  };

  const handleHourChange = (delta: number) => {
    setTimerHours((prev) => {
      const next = Math.max(0, Math.min(99, prev + delta));
      updateTimerCentiseconds(next, timerMinutes, timerSeconds);
      return next;
    });
  };

  const handleMinuteChange = (delta: number) => {
    setTimerMinutes((prev) => {
      const next = Math.max(0, Math.min(59, prev + delta));
      updateTimerCentiseconds(timerHours, next, timerSeconds);
      return next;
    });
  };

  const handleSecondChange = (delta: number) => {
    setTimerSeconds((prev) => {
      const next = Math.max(0, Math.min(59, prev + delta));
      updateTimerCentiseconds(timerHours, timerMinutes, next);
      return next;
    });
  };

  // Handle intervals
  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        if (mode === "stopwatch") {
          setStopwatchCentiseconds((prev) => prev + 1);
        } else {
          setTimerCentiseconds((prev) => {
            if (prev <= 1) {
              setIsRunning(false);
              const totalSecs = getTimerTotalSeconds();
              handleSaveRecord(totalSecs, "timer");
              alert("Study Focus Session Finished! Take a break.");
              return 0;
            }
            return prev - 1;
          });
        }
      }, 10); // runs every 10 milliseconds (100 times per second)
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning, mode, timerHours, timerMinutes, timerSeconds]);

  // Format Helper: outputs HH:MM:SS:CC (where CC goes 00 to 99)
  const formatTime = (totalCentiseconds: number) => {
    const hours = Math.floor(totalCentiseconds / 360000);
    const minutes = Math.floor((totalCentiseconds % 360000) / 6000);
    const seconds = Math.floor((totalCentiseconds % 6000) / 100);
    const centiseconds = totalCentiseconds % 100;

    const pad = (num: number) => String(num).padStart(2, "0");

    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}:${pad(centiseconds)}`;
  };

  // Convert study record duration to HH:MM:SS format
  const formatDurationSeconds = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  // Save Study Record
  const handleSaveRecord = (durationSecs: number, recordType: "timer" | "stopwatch") => {
    if (durationSecs <= 0) return;

    const newRecord: StudyRecord = {
      id: `record-${Date.now()}`,
      date: getTodayDateString(),
      type: recordType,
      durationSeconds: durationSecs,
      timestamp: new Date().toLocaleTimeString("en-US", { hour12: false })
    };

    setStudyRecords([newRecord, ...studyRecords]);
  };

  // Actions
  const handleStartStop = () => {
    setIsRunning(!isRunning);
  };

  const handleReset = () => {
    setIsRunning(false);
    if (mode === "stopwatch") {
      setStopwatchCentiseconds(0);
    } else {
      const totalSecs = getTimerTotalSeconds();
      setTimerCentiseconds(totalSecs * 100);
    }
  };

  const handleStopAndSave = () => {
    setIsRunning(false);
    if (mode === "stopwatch") {
      const durationSecs = Math.floor(stopwatchCentiseconds / 100);
      handleSaveRecord(durationSecs, "stopwatch");
      setStopwatchCentiseconds(0);
    } else {
      const totalSecs = getTimerTotalSeconds();
      const elapsedCentiseconds = (totalSecs * 100) - timerCentiseconds;
      const durationSecs = Math.max(0, Math.floor(elapsedCentiseconds / 100));
      handleSaveRecord(durationSecs, "timer");
      setTimerCentiseconds(totalSecs * 100);
    }
  };

  const handleDeleteRecord = (id: string) => {
    setStudyRecords(studyRecords.filter((r) => r.id !== id));
  };

  // Generate days array for calendar grid
  const year = currentCalendarDate.getFullYear();
  const month = currentCalendarDate.getMonth();
  const firstDayIndex = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();
  const prevMonthTotalDays = new Date(year, month, 0).getDate();

  const daysArray = [];
  // Prev month padding
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    daysArray.push({
      day: prevMonthTotalDays - i,
      isCurrentMonth: false,
      month: month === 0 ? 11 : month - 1,
      year: month === 0 ? year - 1 : year
    });
  }
  // Current month days
  for (let i = 1; i <= totalDays; i++) {
    daysArray.push({
      day: i,
      isCurrentMonth: true,
      month: month,
      year: year
    });
  }
  // Next month padding to complete a 6-week grid
  const remainingCells = 42 - daysArray.length;
  for (let i = 1; i <= remainingCells; i++) {
    daysArray.push({
      day: i,
      isCurrentMonth: false,
      month: month === 11 ? 0 : month + 1,
      year: month === 11 ? year + 1 : year
    });
  }

  const handlePrevMonth = () => {
    setCurrentCalendarDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentCalendarDate(new Date(year, month + 1, 1));
  };

  // Calculate total study time in the selected calendar month
  const monthTotalSeconds = studyRecords.reduce((total, rec) => {
    try {
      const d = new Date(rec.date);
      if (d.getFullYear() === year && d.getMonth() === month) {
        return total + rec.durationSeconds;
      }
    } catch (e) {}
    return total;
  }, 0);

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Header Row with Calendar Icon Option */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-[#161B22] border border-slate-800 rounded-3xl p-5 shadow-xl gap-4">
        <div>
          <h2 className="text-white text-md font-extrabold tracking-tight">Study Focus Tracker</h2>
          <p className="text-slate-400 text-xs mt-0.5">Track your daily focus time with stopwatch or pomodoro style countdown timers.</p>
        </div>
        <button
          onClick={() => setShowCalendarModal(true)}
          type="button"
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold px-4 py-2.5 rounded-xl transition-all active:scale-95 text-xs shadow-md cursor-pointer flex items-center gap-2 shrink-0 self-stretch sm:self-auto justify-center"
        >
          <Calendar className="w-4 h-4 text-indigo-200" />
          <span>Show Study Calendar</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Clock Visual Board */}
        <div className="lg:col-span-6 bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-xl text-center space-y-6">
          {/* Toggle Mode header */}
          <div className="flex bg-[#0A0C10] p-1.5 rounded-xl border border-slate-800 max-w-sm mx-auto">
            <button
              onClick={() => {
                if (isRunning) return;
                setMode("stopwatch");
              }}
              className={`flex-1 py-2 px-4 rounded-lg font-bold text-xs transition-all uppercase tracking-wider ${
                mode === "stopwatch"
                  ? "bg-indigo-600 text-white shadow-md"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Stop Watch
            </button>
            <button
              onClick={() => {
                if (isRunning) return;
                setMode("timer");
              }}
              className={`flex-1 py-2 px-4 rounded-lg font-bold text-xs transition-all uppercase tracking-wider ${
                mode === "timer" ? "bg-indigo-600 text-white shadow-md" : "text-slate-400 hover:text-white"
              }`}
            >
              Study Timer
            </button>
          </div>

          {/* Display Digit Panel (HH:MM:SS:MILLISECONDS) */}
          <div className="bg-[#0A0C10] border border-slate-800 p-8 rounded-2xl inline-block w-full">
            <p className="text-[10px] text-indigo-400 font-bold uppercase tracking-widest mb-3">
              {mode === "stopwatch" ? "Total Elapsed Study Time" : "Focus Study Timer Countdown"}
            </p>
            <h2 className="font-mono text-3xl md:text-4xl text-white font-black tracking-tight leading-none">
              {mode === "stopwatch" ? formatTime(stopwatchCentiseconds) : formatTime(timerCentiseconds)}
            </h2>
            <span className="text-[10px] text-slate-500 font-semibold block mt-3">
              HH : MM : SS : CS (1s = 100cs)
            </span>
          </div>

          {/* Custom Input for Timer with 99H max and 1s min */}
          {mode === "timer" && !isRunning && (
            <div className="space-y-3 max-w-sm mx-auto text-left bg-[#0A0C10] border border-slate-800 p-4 rounded-2xl">
              <span className="text-slate-500 font-bold text-[10px] uppercase tracking-widest block text-center">
                Configure Study Timer (Min 1s, Max 99H)
              </span>
              <div className="flex items-center justify-center gap-3">
                {/* Hours */}
                <div className="flex flex-col items-center">
                  <span className="text-[9px] text-slate-500 uppercase font-bold mb-1">Hours</span>
                  <div className="flex items-center bg-[#161B22] border border-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => handleHourChange(-1)}
                      className="px-2 py-1 text-slate-400 hover:text-white font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min="0"
                      max="99"
                      value={timerHours}
                      onChange={(e) => {
                        const val = isNaN(parseInt(e.target.value)) ? 0 : parseInt(e.target.value);
                        const clamped = Math.max(0, Math.min(99, val));
                        setTimerHours(clamped);
                        updateTimerCentiseconds(clamped, timerMinutes, timerSeconds);
                      }}
                      className="w-10 bg-transparent text-center text-white font-black text-xs border-none focus:ring-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleHourChange(1)}
                      className="px-2 py-1 text-slate-400 hover:text-white font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                <span className="text-slate-500 font-black text-xs mt-4">:</span>

                {/* Minutes */}
                <div className="flex flex-col items-center">
                  <span className="text-[9px] text-slate-500 uppercase font-bold mb-1">Minutes</span>
                  <div className="flex items-center bg-[#161B22] border border-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => handleMinuteChange(-1)}
                      className="px-2 py-1 text-slate-400 hover:text-white font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      value={timerMinutes}
                      onChange={(e) => {
                        const val = isNaN(parseInt(e.target.value)) ? 0 : parseInt(e.target.value);
                        const clamped = Math.max(0, Math.min(59, val));
                        setTimerMinutes(clamped);
                        updateTimerCentiseconds(timerHours, clamped, timerSeconds);
                      }}
                      className="w-10 bg-transparent text-center text-white font-black text-xs border-none focus:ring-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleMinuteChange(1)}
                      className="px-2 py-1 text-slate-400 hover:text-white font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                <span className="text-slate-500 font-black text-xs mt-4">:</span>

                {/* Seconds */}
                <div className="flex flex-col items-center">
                  <span className="text-[9px] text-slate-500 uppercase font-bold mb-1">Seconds</span>
                  <div className="flex items-center bg-[#161B22] border border-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => handleSecondChange(-1)}
                      className="px-2 py-1 text-slate-400 hover:text-white font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      value={timerSeconds}
                      onChange={(e) => {
                        const val = isNaN(parseInt(e.target.value)) ? 0 : parseInt(e.target.value);
                        const clamped = Math.max(0, Math.min(59, val));
                        setTimerSeconds(clamped);
                        updateTimerCentiseconds(timerHours, timerMinutes, clamped);
                      }}
                      className="w-10 bg-transparent text-center text-white font-black text-xs border-none focus:ring-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSecondChange(1)}
                      className="px-2 py-1 text-slate-400 hover:text-white font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Controls Layout */}
          <div className="flex justify-center gap-3 max-w-sm mx-auto pt-2">
            {/* Start/Pause */}
            <button
              onClick={handleStartStop}
              className={`flex-1 py-3 px-5 rounded-xl font-bold text-xs transition-all active:scale-97 flex items-center justify-center gap-2 shadow-lg ${
                isRunning ? "bg-amber-600 hover:bg-amber-500 text-white" : "bg-indigo-600 hover:bg-indigo-500 text-white"
              }`}
            >
              {isRunning ? (
                <>
                  <Pause className="w-4 h-4" /> Pause
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" /> Start Study
                </>
              )}
            </button>

            {/* Reset */}
            <button
              onClick={handleReset}
              className="p-3 bg-[#0A0C10] border border-slate-800 hover:bg-slate-900 rounded-xl text-slate-400 hover:text-white transition-colors cursor-pointer"
              title="Reset Clock"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            {/* Stop and Save Record */}
            <button
              onClick={handleStopAndSave}
              disabled={(!isRunning && stopwatchCentiseconds === 0 && mode === "stopwatch")}
              className="p-3 bg-rose-600 hover:bg-rose-500 disabled:bg-[#0A0C10] disabled:text-slate-700 rounded-xl text-white transition-colors shadow-md flex items-center gap-1 text-xs font-bold cursor-pointer"
              title="Stop & Log Session"
            >
              <Square className="w-4 h-4" /> Stop & Save
            </button>
          </div>
        </div>

        {/* History Log Panel */}
        <div className="lg:col-span-6 bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex justify-between items-center pb-2 border-b border-slate-800">
            <h3 className="text-white text-xs font-bold uppercase tracking-widest flex items-center gap-2">
              <History className="text-indigo-400 w-5 h-5" /> Today's Study Activity Logs (Daily Reset)
            </h3>
            <button
              onClick={() => setShowCalendarModal(true)}
              type="button"
              className="text-indigo-400 hover:text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
              title="Open Calendar Overview"
            >
              <Calendar className="w-4 h-4" />
              <span>Calendar View</span>
            </button>
          </div>

          {(() => {
            const todayStr = getTodayDateString();
            const todaysRecords = studyRecords.filter((rec) => rec.date === todayStr);
            if (todaysRecords.length === 0) {
              return (
                <div className="text-center py-10 text-slate-500 text-xs font-semibold space-y-2">
                  <Calendar className="w-8 h-8 text-slate-700 mx-auto" />
                  <p>No study sessions recorded today yet. Start timer to record progress!</p>
                </div>
              );
            }
            return (
              <div className="space-y-2.5">
                <div className="max-h-[220px] overflow-y-auto pr-1 space-y-2.5">
                  {todaysRecords.map((rec) => (
                    <div
                      key={rec.id}
                      className="bg-[#0A0C10] border border-slate-800 p-3 rounded-2xl flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/10">
                          <Clock className="w-4 h-4 text-indigo-400" />
                        </div>
                        <div>
                          <h4 className="text-white font-bold text-[10px] uppercase tracking-wider">
                            {rec.type === "stopwatch" ? "STOPWATCH FOCUS" : "TIMER SESSION"}
                          </h4>
                          <p className="text-[10px] text-slate-500 font-semibold flex items-center gap-1.5 mt-0.5">
                            <Calendar className="w-3.5 h-3.5" /> {rec.date} &bull; {rec.timestamp}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-bold text-slate-300">
                          {formatDurationSeconds(rec.durationSeconds)}
                        </span>
                        <button
                          onClick={() => handleDeleteRecord(rec.id)}
                          className="text-slate-500 hover:text-rose-400 p-1.5 hover:bg-[#161B22] rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Cumulative stats totals box */}
                {(() => {
                  const totalStopwatchSecs = todaysRecords
                    .filter((r) => r.type === "stopwatch")
                    .reduce((acc, r) => acc + r.durationSeconds, 0);
                  const totalTimerSecs = todaysRecords
                    .filter((r) => r.type === "timer")
                    .reduce((acc, r) => acc + r.durationSeconds, 0);

                  return (
                    <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-800">
                      <div className="bg-[#0A0C10] border border-slate-800 p-3 rounded-2xl flex flex-col justify-center">
                        <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Today's Stopwatch Time</span>
                        <span className="text-xs font-black text-indigo-400 font-mono mt-0.5">
                          {formatDurationSeconds(totalStopwatchSecs)}
                        </span>
                      </div>
                      <div className="bg-[#0A0C10] border border-slate-800 p-3 rounded-2xl flex flex-col justify-center">
                        <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Today's Timer Time</span>
                        <span className="text-xs font-black text-indigo-400 font-mono mt-0.5">
                          {formatDurationSeconds(totalTimerSecs)}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Monthly Study Calendar Modal */}
      {showCalendarModal && (
        <div className="fixed inset-0 bg-[#000]/70 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-[#161B22] border border-slate-800 rounded-3xl w-full max-w-xl p-6 shadow-2xl flex flex-col space-y-4 max-h-[90vh] overflow-hidden">
            {/* Modal Header */}
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-white font-extrabold text-sm flex items-center gap-2 uppercase tracking-wide">
                  <Calendar className="text-indigo-400 w-5 h-5" />
                  <span>Date-wise Study Tracker</span>
                </h3>
                <p className="text-slate-400 text-[11px] mt-0.5">View total study time recorded daily.</p>
              </div>
              <button
                onClick={() => setShowCalendarModal(false)}
                className="text-slate-400 hover:text-white p-2 bg-[#0A0C10] border border-slate-800 rounded-xl transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Month Navigator Header */}
            <div className="flex justify-between items-center bg-[#0A0C10] border border-slate-800 p-3 rounded-2xl">
              <button
                onClick={handlePrevMonth}
                className="p-1.5 bg-[#161B22] hover:bg-slate-900 text-slate-400 hover:text-white border border-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <h4 className="text-white font-extrabold text-xs tracking-wider uppercase font-mono">
                {monthNames[month]} {year}
              </h4>
              <button
                onClick={handleNextMonth}
                className="p-1.5 bg-[#161B22] hover:bg-slate-900 text-slate-400 hover:text-white border border-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Calendar Grid Container */}
            <div className="flex-1 overflow-y-auto pr-1">
              {/* Weekday columns */}
              <div className="grid grid-cols-7 gap-1 text-center mb-2 text-[10px] font-black uppercase text-indigo-400 tracking-wider">
                <div>Sun</div>
                <div>Mon</div>
                <div>Tue</div>
                <div>Wed</div>
                <div>Thu</div>
                <div>Fri</div>
                <div>Sat</div>
              </div>

              {/* Day cells */}
              <div className="grid grid-cols-7 gap-1.5">
                {daysArray.map((cell, idx) => {
                  const dailySecs = getDailyTotalSeconds(cell.year, cell.month, cell.day);
                  const isToday = 
                    new Date().getDate() === cell.day && 
                    new Date().getMonth() === cell.month && 
                    new Date().getFullYear() === cell.year;

                  return (
                    <div
                      key={`cal-cell-${idx}`}
                      className={`min-h-[64px] p-2 rounded-2xl flex flex-col justify-between items-start transition-all border ${
                        cell.isCurrentMonth
                          ? "bg-black border-slate-800 text-white shadow-md"
                          : "bg-transparent text-slate-700 border-transparent pointer-events-none"
                      } ${
                        isToday 
                          ? "ring-2 ring-indigo-500 border-transparent" 
                          : ""
                      }`}
                    >
                      {/* Day number (pure white as requested) */}
                      <span className={`text-xs font-black text-white`}>
                        {cell.day}
                      </span>

                      {/* Logged study total (white text total time as requested) */}
                      {cell.isCurrentMonth && dailySecs > 0 ? (
                        <span className="w-full bg-indigo-600/40 text-white border border-indigo-500/30 rounded-lg text-[9px] font-extrabold py-0.5 px-1 block text-center truncate" title={`Study Time: ${formatDurationSeconds(dailySecs)}`}>
                          {formatShortDuration(dailySecs)}
                        </span>
                      ) : cell.isCurrentMonth ? (
                        <span className="text-[8px] text-slate-600 font-semibold">0m</span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-[#0A0C10] border border-slate-800 p-3.5 rounded-2xl flex justify-between items-center">
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Total Month focus</p>
                <p className="text-white font-extrabold text-sm font-mono mt-0.5">
                  {formatDurationSeconds(monthTotalSeconds)}
                </p>
              </div>
              <button
                onClick={() => setShowCalendarModal(false)}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold px-4 py-2 rounded-xl transition-all active:scale-95 text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
