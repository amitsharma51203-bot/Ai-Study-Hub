import React, { useState } from "react";
import { Subject, CalendarTask, AppConfig } from "../types";
import { Sectograph } from "./Sectograph";
import {
  Calendar,
  Clock,
  ChevronRight,
  Check,
  TrendingUp,
  Award,
  CheckSquare,
  FileText,
  Trash2
} from "lucide-react";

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

interface SectographWidgetProps {
  config: AppConfig;
  tasks: CalendarTask[];
  selectedDate: string;
  configSectographView: "6H" | "12H" | "24H";
  setConfigSectographView: (view: "6H" | "12H" | "24H") => void;
  getSectographButtonClass: (mode: "6H" | "12H" | "24H") => string;
}

export const SectographWidget: React.FC<SectographWidgetProps> = ({
  config,
  tasks,
  selectedDate,
  configSectographView,
  setConfigSectographView,
  getSectographButtonClass,
}) => {
  return (
    <div className={`border rounded-3xl p-6 shadow-xl flex flex-col items-center justify-between gap-4 transition-all ${
      config.themeMode === "light" ? "bg-white border-slate-200 text-black" : "bg-[#161B22] border-slate-800 text-white"
    }`}>
      <div className="w-full flex justify-between items-center border-b border-slate-800/60 pb-3">
        <h3 className="font-bold text-xs flex items-center gap-1.5 uppercase tracking-widest">
          <Clock className="w-4.5 h-4.5 text-indigo-400" /> Sectograph Timing Dial
        </h3>
        <div className="flex bg-transparent p-0.5 rounded-full border border-slate-800/30 shrink-0 gap-1">
          {(["6H", "12H", "24H"] as const).map((vMode) => (
            <button
              key={`bento-s-${vMode}`}
              onClick={() => setConfigSectographView(vMode)}
              className={`text-[9px] font-black py-1 px-2.5 rounded-full transition-all ${getSectographButtonClass(vMode)}`}
            >
              {vMode}
            </button>
          ))}
        </div>
      </div>

      <div className="w-full flex justify-center py-4">
        <Sectograph tasks={tasks} selectedDate={selectedDate} viewMode={configSectographView} themeMode={config.themeMode} />
      </div>

      <p className="text-[10px] text-slate-500 font-semibold text-center leading-relaxed">
        Sectograph displays planned blocks on the dial. Edit scheduled blocks in the <span className="text-indigo-400">Task Scheduler</span>.
      </p>
    </div>
  );
};

interface CoreMetricsWidgetProps {
  config: AppConfig;
  daysRemaining: number;
  targetExamDate: string;
  targetExamTime?: string;
  getTotalRecordedTimeStr: () => string;
  radius: number;
  circumference: number;
  strokeDashoffset: number;
  overallPercent: number;
  overallCompleted: number;
  overallTotal: number;
  topicsPerDayPace: string;
  overallPending: number;
}

const getProgressColor = (percent: number) => {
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

export const CoreMetricsWidget: React.FC<CoreMetricsWidgetProps> = ({
  config,
  daysRemaining,
  targetExamDate,
  targetExamTime = "00:00",
  getTotalRecordedTimeStr,
  radius,
  circumference,
  strokeDashoffset,
  overallPercent,
  overallCompleted,
  overallTotal,
  topicsPerDayPace,
  overallPending,
}) => {
  const progressColor = getProgressColor(overallPercent);

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-6">
      {/* Exam Countdown */}
      <div className={`border rounded-3xl p-4 sm:p-5 shadow-xl flex flex-col justify-between h-[135px] sm:h-[155px] md:h-[170px] ${
        config.themeMode === "light" ? "bg-white border-slate-200" : "bg-[#161B22] border-slate-800"
      }`}>
        <span className="text-slate-500 text-[9px] sm:text-[10px] uppercase font-black tracking-widest flex items-center gap-1 sm:gap-1.5 truncate">
          <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-500 shrink-0" /> Exam Countdown
        </span>
        <div className="my-auto">
          <h4 className="text-rose-500 text-lg sm:text-2xl md:text-3xl font-black font-mono tracking-wider">
            {daysRemaining} <span className="text-slate-400 text-[9px] sm:text-xs font-semibold uppercase tracking-widest">Days Left</span>
          </h4>
          <p className="text-[9px] sm:text-[10px] text-slate-500 font-semibold mt-1 truncate">
            Target: {new Date(`${targetExamDate}T${targetExamTime || "00:00"}`).toLocaleDateString("en-US", { month: "short", day: "numeric" })} at {targetExamTime || "00:00"}
          </p>
        </div>
      </div>

      {/* Total Stopwatch & Timer Recorded Time */}
      <div className={`border rounded-3xl p-4 sm:p-5 shadow-xl flex flex-col justify-between h-[135px] sm:h-[155px] md:h-[170px] ${
        config.themeMode === "light" ? "bg-white border-slate-200" : "bg-[#161B22] border-slate-800"
      }`}>
        <span className="text-slate-500 text-[9px] sm:text-[10px] uppercase font-black tracking-widest flex items-center gap-1 sm:gap-1.5 truncate">
          <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-500 shrink-0" /> Total Study Hour
        </span>
        <div className="my-auto">
          <h4 className={`text-lg sm:text-2xl md:text-3xl font-black font-mono tracking-wider truncate ${
            config.themeMode === "light" ? "text-slate-800" : "text-white"
          }`}>
            {getTotalRecordedTimeStr()}
          </h4>
          <p className="text-[9px] sm:text-[10px] text-slate-500 font-semibold mt-1 leading-snug">
            Stopwatch & Timer history total
          </p>
        </div>
      </div>

      {/* Syllabus Percentage Circle */}
      <div className={`border rounded-3xl p-4 sm:p-5 shadow-xl flex flex-col justify-between h-[135px] sm:h-[155px] md:h-[170px] ${
        config.themeMode === "light" ? "bg-white border-slate-200" : "bg-[#161B22] border-slate-800"
      }`}>
        <span className="text-slate-500 text-[9px] sm:text-[10px] uppercase font-black tracking-widest flex items-center gap-1 sm:gap-1.5 truncate">
          <Award className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-500 shrink-0" /> Syllabus %
        </span>
        <div className="flex items-center gap-2 sm:gap-4 my-auto min-w-0">
          <div className="relative flex items-center justify-center w-14 h-14 sm:w-20 sm:h-20 shrink-0">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 60 60">
              <circle
                cx="30"
                cy="30"
                r={radius}
                stroke={config.themeMode === "light" ? "rgba(0, 0, 0, 0.08)" : "rgba(255, 255, 255, 0.2)"}
                strokeWidth="5.5"
                fill="transparent"
              />
              <circle
                cx="30"
                cy="30"
                r={radius}
                strokeWidth="5.5"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                stroke={progressColor}
                fill="transparent"
              />
            </svg>
            <div className="absolute text-center">
              <span 
                className="text-[11px] sm:text-sm font-mono font-black"
                style={{ color: progressColor }}
              >
                {overallPercent}%
              </span>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className={`font-extrabold text-[10px] sm:text-xs truncate ${
              config.themeMode === "light" ? "text-slate-700" : "text-slate-300"
            }`}>Progress</p>
            <p className="text-slate-500 text-[8px] sm:text-[10px] font-bold uppercase mt-0.5 truncate">
              {overallCompleted}/{overallTotal} Chs
            </p>
          </div>
        </div>
      </div>

      {/* Topic Per Day Velocity */}
      <div className={`border rounded-3xl p-4 sm:p-5 shadow-xl flex flex-col justify-between h-[135px] sm:h-[155px] md:h-[170px] ${
        config.themeMode === "light" ? "bg-white border-slate-200" : "bg-[#161B22] border-slate-800"
      }`}>
        <span className="text-slate-500 text-[9px] sm:text-[10px] uppercase font-black tracking-widest flex items-center gap-1 sm:gap-1.5 truncate">
          <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-500 shrink-0" /> Target Pace
        </span>
        <div className="my-auto">
          <h4 className={`text-lg sm:text-2xl md:text-3xl font-black font-mono tracking-wider truncate ${
            config.themeMode === "light" ? "text-black" : "text-white"
          }`}>
            {topicsPerDayPace} <span className="text-[10px] sm:text-xs text-slate-400 font-semibold uppercase tracking-widest">/ Day</span>
          </h4>
          <p className="text-[9px] sm:text-[10px] text-slate-500 font-semibold mt-1 leading-snug">
            {overallPending} topics left in syllabus
          </p>
        </div>
      </div>
    </div>
  );
};

interface SyllabusChecklistWidgetProps {
  config: AppConfig;
  subjects: Subject[];
  expandedSubjectId: string | null;
  setExpandedSubjectId: (id: string | null) => void;
  handleToggleTopicCompleted: (subjectId: string, topicId: string) => void;
}

export const SyllabusChecklistWidget: React.FC<SyllabusChecklistWidgetProps> = ({
  config,
  subjects,
  expandedSubjectId,
  setExpandedSubjectId,
  handleToggleTopicCompleted,
}) => {
  return (
    <div className={`border rounded-3xl p-6 shadow-xl space-y-4 ${
      config.themeMode === "light" ? "bg-white border-slate-200 text-black" : "bg-[#161B22] border-slate-800 text-white"
    }`}>
      <div className="border-b border-slate-800/60 pb-3 flex items-center justify-between">
        <h3 className="font-bold text-xs flex items-center gap-1.5 uppercase tracking-widest">
          <CheckSquare className="text-emerald-500 w-4.5 h-4.5" /> Syllabus Progress Checklist
        </h3>
        <span className="bg-emerald-500/10 text-emerald-400 text-[9px] font-black py-0.5 px-2 rounded-md uppercase border border-emerald-500/20">
          Progress
        </span>
      </div>

      <div className="space-y-2.5">
        {subjects.length === 0 ? (
          <div className={`text-center py-8 text-slate-550 text-xs font-semibold leading-relaxed border border-dashed rounded-2xl p-4 ${
            config.themeMode === "light" ? "bg-slate-50 border-slate-200" : "bg-[#161B22]/40 border-slate-800"
          }`}>
            No subjects in syllabus. <br />
            Go to the <span className="text-indigo-400 font-bold">Syllabus Manager</span> tab to add your subjects!
          </div>
        ) : (
          subjects.map((sub) => {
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

            return (
              <div 
                key={`bento-sub-${sub.id}`} 
                className={`rounded-xl overflow-hidden shadow-sm border transition-colors ${
                  config.themeMode === "light"
                    ? "bg-white border-slate-200"
                    : "bg-[#1F2937]/30 border-slate-800"
                }`}
              >
                <div
                  onClick={() => setExpandedSubjectId(isOpen ? null : sub.id)}
                  style={{ borderBottom: `2px solid ${sub.color}` }}
                  className={`p-3.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                    config.themeMode === "light" ? "hover:bg-slate-50" : "hover:bg-slate-800/30"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                     <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: sub.color }} />
                     <span 
                       style={{ 
                         backgroundColor: sub.color,
                         color: getContrastTextColor(sub.color),
                         border: `1.5px solid ${sub.color}`
                       }}
                       className="font-black text-xs truncate uppercase tracking-tight px-2 py-0.5 rounded-md shadow-2xs"
                     >
                       {sub.name}
                     </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`text-[10px] font-black px-1.5 py-0.5 rounded border ${
                      config.themeMode === "light" ? "bg-slate-100 text-slate-800 border-slate-200" : "bg-slate-800 text-slate-200 border-slate-700"
                    }`}>
                      Topics: {topicPercent}%
                    </span>
                    <span className={`text-[10px] font-black px-1.5 py-0.5 rounded border ${
                      config.themeMode === "light" ? "bg-indigo-50 text-indigo-800 border-indigo-200" : "bg-indigo-950 text-indigo-200 border-indigo-800"
                    }`}>
                      Tasks: {taskPercent}%
                    </span>
                    <ChevronRight className={`w-4 h-4 transition-transform ${
                      config.themeMode === "light" ? "text-slate-500" : "text-slate-400"
                    } ${isOpen ? "rotate-90" : ""}`} />
                  </div>
                </div>

                {/* Visual Progress Bar Section */}
                <div className={`px-3 py-2 border-t border-b space-y-2 ${
                  config.themeMode === "light" ? "bg-slate-50/80 border-slate-200" : "bg-slate-900/80 border-slate-800"
                }`}>
                  {/* Topics Progress */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-black">
                      <span className={`flex items-center gap-1.5 truncate ${
                        config.themeMode === "light" ? "text-slate-700" : "text-slate-300"
                      }`}>
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: sub.color }} />
                        Topics Progress: <strong className={config.themeMode === "light" ? "text-black" : "text-white"}>{completedTopics} / {totalTopics}</strong> completed
                      </span>
                      <span 
                        className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider shrink-0 border"
                        style={{
                          backgroundColor: `${sub.color}20`,
                          color: sub.color,
                          borderColor: `${sub.color}40`
                        }}
                      >
                        {topicPercent === 100 ? "Topics 100% 🎉" : `Topics: ${topicPercent}%`}
                      </span>
                    </div>
                    <div className={`w-full h-2 rounded-full overflow-hidden p-0.5 border shadow-inner ${
                      config.themeMode === "light" ? "bg-slate-200 border-slate-300/80" : "bg-slate-800 border-slate-700/80"
                    }`}>
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-out shadow-xs"
                        style={{ width: `${topicPercent}%`, backgroundColor: sub.color }}
                      />
                    </div>
                  </div>

                  {/* Tasks Progress */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-black">
                      <span className={`flex items-center gap-1.5 truncate ${
                        config.themeMode === "light" ? "text-slate-700" : "text-slate-300"
                      }`}>
                        <span className="w-2 h-2 rounded-full shrink-0 bg-indigo-500" />
                        Tasks Progress: <strong className={config.themeMode === "light" ? "text-black" : "text-white"}>{completedTasks} / {totalTasks}</strong> completed
                      </span>
                      <span 
                        className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider shrink-0 border bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800"
                      >
                        {taskPercent === 100 ? "Tasks 100% 🎉" : `Tasks: ${taskPercent}%`}
                      </span>
                    </div>
                    <div className={`w-full h-2 rounded-full overflow-hidden p-0.5 border shadow-inner ${
                      config.themeMode === "light" ? "bg-slate-200 border-slate-300/80" : "bg-slate-800 border-slate-700/80"
                    }`}>
                      <div
                        className="h-full bg-indigo-600 rounded-full transition-all duration-500 ease-out shadow-xs"
                        style={{ width: `${taskPercent}%` }}
                      />
                    </div>
                  </div>
                </div>

                {isOpen && (
                  <div className="p-3 border-t text-xs space-y-2 max-h-40 overflow-y-auto bg-transparent border-slate-200 dark:border-slate-800">
                    {sub.topics.length === 0 ? (
                      <p className="text-slate-550 italic">No topics inside this subject yet.</p>
                    ) : (
                      sub.topics.map((topic) => (
                        <div
                          key={`bTopic-${topic.id}`}
                          style={{ 
                            backgroundColor: config.themeMode === "light" ? "#ffffff" : "#1e293b",
                            borderColor: `${sub.color}40`
                          }}
                          className="flex items-center justify-between gap-2 p-2 rounded-lg border shadow-2xs transition-all"
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: sub.color }} />
                            <span className={`font-bold ${
                              topic.completed 
                                ? "line-through text-slate-400 dark:text-slate-500 font-medium" 
                                : (config.themeMode === "light" ? "text-slate-800" : "text-white")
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
                            className="w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer text-white"
                          >
                            {topic.completed && <Check className="w-2.5 h-2.5" />}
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
  );
};

interface QuickNotesWidgetProps {
  config: AppConfig;
  quickNotesText: string;
  setQuickNotesText: (text: string | ((prev: string) => string)) => void;
  handleInsertTemplate: (type: "math" | "physics") => void;
  newTodoText: string;
  setNewTodoText: (text: string) => void;
  handleAddTodo: () => void;
  quickChecklist: { id: string; text: string; completed: boolean }[];
  handleToggleTodo: (id: string) => void;
  handleDeleteTodo: (id: string) => void;
}

export const QuickNotesWidget: React.FC<QuickNotesWidgetProps> = ({
  config,
  quickNotesText,
  setQuickNotesText,
  handleInsertTemplate,
  newTodoText,
  setNewTodoText,
  handleAddTodo,
  quickChecklist,
  handleToggleTodo,
  handleDeleteTodo,
}) => {
  const [deletingTodoId, setDeletingTodoId] = useState<string | null>(null);
  return (
    <div className={`border rounded-3xl p-6 shadow-xl space-y-4 transition-all ${
      config.themeMode === "light" ? "bg-white border-slate-200 text-black" : "bg-[#161B22] border-slate-800 text-white"
    }`}>
      <div className="border-b border-slate-800/60 pb-3 flex justify-between items-center">
        <h3 className="font-extrabold text-xs flex items-center gap-1.5 uppercase tracking-wider bg-[#000000] border-[#2e7e6a] border [border-style:inset] italic no-underline p-1.5 rounded-lg">
          <FileText className="w-4.5 h-4.5 text-amber-500" /> Quick Notes & Formula Scratchpad
        </h3>
        <div className="flex gap-1.5">
          <button
            onClick={() => handleInsertTemplate("math")}
            className="px-2.5 py-1 rounded-xl bg-indigo-500/10 text-indigo-400 text-[9px] font-bold border border-indigo-500/20 hover:bg-indigo-500/20 cursor-pointer"
          >
            + Math Formulas
          </button>
          <button
            onClick={() => handleInsertTemplate("physics")}
            className="px-2.5 py-1 rounded-xl bg-indigo-500/10 text-indigo-400 text-[9px] font-bold border border-indigo-500/20 hover:bg-indigo-500/20 cursor-pointer"
          >
            + Physics Constants
          </button>
          <button
            onClick={() => {
              if (confirm("Clear notes scratchpad?")) {
                setQuickNotesText("");
              }
            }}
            className="px-2 py-1 rounded-xl bg-rose-500/10 text-rose-400 text-[9px] font-bold border border-rose-500/20 hover:bg-rose-500/20 cursor-pointer"
          >
            Clear
          </button>
        </div>
      </div>

      <textarea
        value={quickNotesText}
        onChange={(e) => setQuickNotesText(e.target.value)}
        placeholder="Jot down quick reminders, equations, or exam formulas here... (Saves to local storage automatically!)"
        className={`w-full min-h-[120px] p-4 text-xs sm:text-sm rounded-2xl border font-semibold leading-relaxed focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-mono resize-none ${
          config.themeMode === "light"
            ? "bg-slate-50 border-slate-200 text-slate-800"
            : "bg-slate-950/40 border-slate-800 text-slate-100"
        }`}
      />

      <div className="border-t border-slate-800/60 pt-4 grid md:grid-cols-2 gap-4">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400 mb-2 block">Immediate To-Do Checklist</span>
          <div className="flex gap-2 mb-3">
            <input
              type="text"
              value={newTodoText}
              onChange={(e) => setNewTodoText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddTodo()}
              placeholder="Add urgent exam milestone..."
              className={`flex-1 px-3 py-2 text-xs rounded-xl border font-semibold focus:outline-hidden focus:ring-1 focus:ring-indigo-500 ${
                config.themeMode === "light"
                  ? "bg-slate-50 border-slate-200 text-slate-800"
                  : "bg-slate-950/40 border-slate-800 text-slate-200"
              }`}
            />
            <button
              onClick={handleAddTodo}
              className="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-2 rounded-xl text-xs font-black cursor-pointer"
            >
              Add Task
            </button>
          </div>

          <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-1">
            {quickChecklist.length === 0 ? (
              <div className="text-center py-4 text-[11px] text-slate-400 italic">No checklist items! Type above to create one.</div>
            ) : (
              quickChecklist.map((item) => (
                <div key={`desk-todo-${item.id}`} className={`flex items-center justify-between border p-2 rounded-xl gap-2 ${
                  config.themeMode === "light" ? "bg-slate-50/50 border-slate-200" : "bg-slate-950/20 border-slate-800/50"
                }`}>
                  <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={item.completed}
                      onChange={() => handleToggleTodo(item.id)}
                      className="rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-indigo-500 h-4 w-4"
                    />
                    <span className={`text-xs font-semibold truncate leading-none ${item.completed ? "line-through text-slate-400" : ""}`}>
                      {item.text}
                    </span>
                  </label>
                  {deletingTodoId === item.id ? (
                    <div className="flex items-center gap-1 bg-rose-50 dark:bg-rose-950/50 p-0.5 rounded-lg border border-rose-200 dark:border-rose-900/60 animate-fadeIn">
                      <button
                        onClick={() => {
                          handleDeleteTodo(item.id);
                          setDeletingTodoId(null);
                        }}
                        className="bg-rose-600 hover:bg-rose-500 text-white font-black text-[9px] py-0.5 px-1.5 rounded cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        onClick={() => setDeletingTodoId(null)}
                        className="bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-[9px] py-0.5 px-1.5 rounded cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setDeletingTodoId(item.id)}
                      className="text-slate-400 hover:text-rose-500 transition-colors p-1 cursor-pointer"
                      title="Delete Item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className={`p-4 rounded-2xl border ${
          config.themeMode === "light" ? "bg-slate-50 border-slate-200" : "bg-[#1e293b]/20 border-slate-800"
        }`}>
          <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">💡 Quick Desk Tip</h4>
          <p className="text-xs text-black dark:text-slate-300 font-medium leading-relaxed">
            Use the Scratchpad to keep track of difficult formulas and complex derivations. The notes auto-save to browser local storage so your critical revision points will be right here next time you log in!
          </p>
        </div>
      </div>
    </div>
  );
};

interface PaceEstimatorWidgetProps {
  config: AppConfig;
  simulatedChapters: string;
  setSimulatedChapters: (val: string) => void;
  simulatedDays: string;
  setSimulatedDays: (val: string) => void;
  simulatedPace: string;
}

export const PaceEstimatorWidget: React.FC<PaceEstimatorWidgetProps> = ({
  config,
  simulatedChapters,
  setSimulatedChapters,
  simulatedDays,
  setSimulatedDays,
  simulatedPace,
}) => {
  return (
    <div className={`border rounded-3xl p-6 shadow-xl space-y-4 transition-all ${
      config.themeMode === "light" ? "bg-white border-slate-200 text-black" : "bg-[#161B22] border-slate-800 text-white"
    }`}>
      <h3 className="font-extrabold text-xs flex items-center gap-1.5 uppercase tracking-wider border-b border-slate-800/60 pb-3">
        <TrendingUp className="w-4.5 h-4.5 text-indigo-500" /> Velocity Study Pace Estimator
      </h3>

      <div className="grid md:grid-cols-2 gap-4">
        <div className={`p-4 rounded-2xl space-y-4 border ${
          config.themeMode === "light" ? "bg-slate-50 border-slate-200" : "bg-slate-950/20 border-slate-800"
        }`}>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-bold">
              <span className="text-slate-400">Chapters/Topics Remaining</span>
              <span className="text-indigo-400 font-mono font-black">{simulatedChapters}</span>
            </div>
            <input
              type="range"
              min="1"
              max="100"
              value={simulatedChapters}
              onChange={(e) => setSimulatedChapters(e.target.value)}
              className="w-full accent-indigo-500 h-1.5 bg-slate-950 rounded-lg cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-bold">
              <span className="text-slate-400">Target Days Limit</span>
              <span className="text-rose-400 font-mono font-black">{simulatedDays} Days</span>
            </div>
            <input
              type="range"
              min="1"
              max="365"
              value={simulatedDays}
              onChange={(e) => setSimulatedDays(e.target.value)}
              className="w-full accent-rose-500 h-1.5 bg-slate-950 rounded-lg cursor-pointer"
            />
          </div>
        </div>

        <div className={`p-5 rounded-2xl border flex flex-col justify-center items-center text-center space-y-3 ${
          config.themeMode === "light" ? "bg-indigo-50/40 border-indigo-100" : "bg-indigo-950/10 border-indigo-900/40"
        }`}>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-black dark:text-slate-400">Required Learning Speed</span>
          <div className="text-3xl font-black text-indigo-500 font-mono leading-none">
            {simulatedPace} <span className="text-xs text-slate-400 font-bold block mt-1">topics / day</span>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-wider bg-slate-950 border border-slate-800">
            {parseFloat(simulatedPace) < 0.55 ? (
              <>
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-emerald-400 font-bold">Relaxed Flow</span>
              </>
            ) : parseFloat(simulatedPace) >= 0.55 && parseFloat(simulatedPace) < 1.50 ? (
              <>
                <div className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                <span className="text-amber-400 font-bold">Consistent Study</span>
              </>
            ) : (
              <>
                <div className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                <span className="text-rose-400 font-bold">UPSC/SSC Exam Rush</span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface CompetitionHubWidgetProps {
  config: AppConfig;
  overallPending: number;
  dayUnitExam: number;
  setDayUnitExam: (val: number | ((prev: number) => number)) => void;
  subjects: Subject[];
  daysRemaining: number;
  handleToggleTopicCompleted: (subjectId: string, topicId: string) => void;
}

export const CompetitionHubWidget: React.FC<CompetitionHubWidgetProps> = ({
  config,
  overallPending,
  dayUnitExam,
  setDayUnitExam,
  subjects,
  daysRemaining,
  handleToggleTopicCompleted,
}) => {
  return (
    <div className={`border rounded-3xl p-6 shadow-xl space-y-4 transition-all ${
      config.themeMode === "light" ? "bg-white border-slate-200 text-black" : "bg-[#161B22] border-slate-800 text-white"
    }`}>
      <div className="border-b border-slate-800/60 pb-3 flex justify-between items-center">
        <h3 className="font-extrabold text-xs flex items-center gap-1.5 uppercase tracking-wider">
          <Award className="w-4.5 h-4.5 text-indigo-500 animate-bounce" /> Study Competition Hub Widget
        </h3>
        <span className="bg-amber-500/10 text-amber-500 text-[9px] font-black py-0.5 px-2 rounded-md uppercase border border-amber-500/20 font-mono">
          Syllabus Competitor Rank #1
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Topic Left */}
        <div className={`p-3.5 rounded-2xl border text-center flex flex-col justify-between ${
          config.themeMode === "light" ? "bg-slate-50 border-slate-200" : "bg-slate-950/20 border-slate-800/80"
        }`}>
          <span className="text-[8px] text-slate-405 font-extrabold uppercase tracking-widest block mb-1">Topics Remaining</span>
          <span className="text-xl font-black text-indigo-400 font-mono leading-none block my-1">
            {overallPending}
          </span>
          <span className="text-[8px] text-slate-500 font-bold block mt-1">Left to complete</span>
        </div>

        {/* Day Unit Exam */}
        <div className={`p-3.5 rounded-2xl border text-center flex flex-col justify-between ${
          config.themeMode === "light" ? "bg-slate-50 border-slate-200" : "bg-slate-950/20 border-slate-800/80"
        }`}>
          <span className="text-[8px] text-slate-405 font-extrabold uppercase tracking-widest block mb-1">Day Unit Exam</span>
          <div className="flex items-center justify-center gap-1.5 my-1">
            <button
              onClick={() => setDayUnitExam((prev: number) => Math.max(0, prev - 1))}
              className="w-5 h-5 rounded bg-slate-800 text-white text-xs font-black flex items-center justify-center cursor-pointer hover:bg-slate-700 active:scale-95"
            >
              -
            </button>
            <span className="text-base font-black text-amber-400 font-mono leading-none">
              {dayUnitExam}d
            </span>
            <button
              onClick={() => setDayUnitExam((prev: number) => prev + 1)}
              className="w-5 h-5 rounded bg-slate-800 text-white text-xs font-black flex items-center justify-center cursor-pointer hover:bg-slate-700 active:scale-95"
            >
              +
            </button>
          </div>
          <span className="text-[8px] text-slate-500 font-bold block mt-1">Countdown to next test</span>
        </div>

        {/* Pending Topic Count */}
        <div className={`p-3.5 rounded-2xl border text-center flex flex-col justify-between ${
          config.themeMode === "light" ? "bg-slate-50 border-slate-200" : "bg-slate-950/20 border-slate-800/80"
        }`}>
          <span className="text-[8px] text-slate-405 font-extrabold uppercase tracking-widest block mb-1">Pending Chapters</span>
          <span className="text-xl font-black text-rose-400 font-mono leading-none block my-1">
            {subjects.reduce((sum, s) => sum + s.topics.filter(t => !t.completed).length, 0)}
          </span>
          <span className="text-[8px] text-slate-500 font-bold block mt-1">Requires immediate recall</span>
        </div>

        {/* Remaining Day */}
        <div className={`p-3.5 rounded-2xl border text-center flex flex-col justify-between ${
          config.themeMode === "light" ? "bg-slate-50 border-slate-200" : "bg-slate-950/20 border-slate-800/80"
        }`}>
          <span className="text-[8px] text-slate-405 font-extrabold uppercase tracking-widest block mb-1">Remaining Day</span>
          <span className="text-xl font-black text-emerald-400 font-mono leading-none block my-1">
            {daysRemaining}d
          </span>
          <span className="text-[8px] text-slate-500 font-bold block mt-1">Until big final exam</span>
        </div>
      </div>

      {/* Pending Topics Scrollable List with quick complete trigger */}
      <div className={`p-4 rounded-2xl border ${
        config.themeMode === "light" ? "bg-slate-50 border-slate-200" : "bg-slate-950/30 border-slate-800"
      }`}>
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-2 block">Syllabus Competition - Quick Action Checklist</span>
        
        <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
          {subjects.length === 0 || subjects.every(s => s.topics.every(t => t.completed)) ? (
            <div className="text-center py-6 text-black dark:text-slate-300 text-xs italic">
              🏆 All topics complete! You have conquered the competitive syllabus.
            </div>
          ) : (
            subjects.flatMap(sub => 
              sub.topics.filter(t => !t.completed).map(topic => (
                <div 
                  key={`comp-item-${sub.id}-${topic.id}`}
                  className={`flex items-center justify-between p-2 rounded-xl border text-xs ${
                    config.themeMode === "light" ? "bg-white border-slate-200" : "bg-slate-950/50 border-slate-800/60"
                  }`}
                >
                  <div className="flex flex-col min-w-0">
                    <span className={`font-bold truncate ${
                      config.themeMode === "light" ? "text-slate-800" : "text-slate-200"
                    }`}>{topic.name}</span>
                    <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">{sub.name}</span>
                  </div>
                  <button
                    onClick={() => handleToggleTopicCompleted(sub.id, topic.id)}
                    className="px-2.5 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 text-[10px] font-black rounded-lg transition-all active:scale-95 cursor-pointer"
                  >
                    Complete Topic
                  </button>
                </div>
              ))
            )
          )}
        </div>
      </div>
    </div>
  );
};
