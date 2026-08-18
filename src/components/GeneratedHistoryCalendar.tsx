import React, { useState } from "react";
import { X, Calendar, ChevronLeft, ChevronRight, FileText, CheckCircle, HelpCircle, ListOrdered, BookOpen, AlertCircle, MessageSquare, Download } from "lucide-react";
import { SolvedSession, AppConfig } from "../types";
import { parseNoteToQA } from "../utils/noteParser";
import { motion, AnimatePresence } from "motion/react";
import { downloadSessionAsPDF } from "../utils/pdfGenerator";

interface GeneratedHistoryCalendarProps {
  solvedSessions: SolvedSession[];
  onClose: () => void;
  config?: AppConfig;
}

export const GeneratedHistoryCalendar: React.FC<GeneratedHistoryCalendarProps> = ({
  solvedSessions,
  onClose,
  config
}) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDaySessions, setSelectedDaySessions] = useState<SolvedSession[] | null>(null);
  const [selectedDayStr, setSelectedDayStr] = useState<string>("");
  const [viewingDetailSession, setViewingDetailSession] = useState<SolvedSession | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  // Helper to format calendar cell dates into the comparison string "Jul 2, 2026"
  const getMatchDateStr = (y: number, m: number, d: number) => {
    return new Date(y, m, d).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  };

  // Monthly grid generation
  const firstDayIndex = new Date(year, month, 1).getDay();
  const lastDay = new Date(year, month + 1, 0).getDate();
  const prevLastDay = new Date(year, month, 0).getDate();

  const cells: { day: number; isCurrentMonth: boolean; year: number; month: number }[] = [];

  // Previous month days padding
  for (let i = firstDayIndex; i > 0; i--) {
    cells.push({
      day: prevLastDay - i + 1,
      isCurrentMonth: false,
      year: month === 0 ? year - 1 : year,
      month: month === 0 ? 11 : month - 1
    });
  }

  // Current month days
  for (let i = 1; i <= lastDay; i++) {
    cells.push({
      day: i,
      isCurrentMonth: true,
      year,
      month
    });
  }

  // Next month days padding
  const totalCells = 42; // standard 6 rows
  const nextMonthPaddingCount = totalCells - cells.length;
  for (let i = 1; i <= nextMonthPaddingCount; i++) {
    cells.push({
      day: i,
      isCurrentMonth: false,
      year: month === 11 ? year + 1 : year,
      month: month === 11 ? 0 : month + 1
    });
  }

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const handleSelectDay = (dayNum: number, isCurr: boolean, cellY: number, cellM: number) => {
    if (!isCurr) return;
    const matchStr = getMatchDateStr(cellY, cellM, dayNum);
    const daySessions = solvedSessions.filter(
      (s) => s.date === matchStr || s.date.replace(/\s+/g, "") === matchStr.replace(/\s+/g, "")
    );
    setSelectedDaySessions(daySessions);
    setSelectedDayStr(matchStr);
  };

  const isLight = config?.themeMode === "light";

  return (
    <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 z-[9999] overflow-y-auto">
      <div className={`border rounded-3xl w-full max-w-2xl p-6 shadow-2xl flex flex-col space-y-4 max-h-[90vh] overflow-hidden ${
        isLight ? "bg-white border-slate-200 text-slate-900" : "bg-slate-900 border-slate-800 text-white"
      }`}>
        
        {/* Modal Header */}
        <div className="flex justify-between items-center shrink-0">
          <div>
            <h3 className={`font-black text-sm md:text-base flex items-center gap-2 uppercase tracking-wide ${
              isLight ? "text-slate-900" : "text-white"
            }`}>
              <Calendar className="text-indigo-400 w-5 h-5" />
              <span>AI Study &amp; MCQ Record Calendar</span>
            </h3>
            <p className={`${isLight ? "text-slate-500" : "text-slate-400"} text-[11px] mt-0.5`}>Click any date to explore AI generated questions, flashcards and chat logs.</p>
          </div>
          <button
            onClick={onClose}
            className={`p-2 rounded-xl transition-all cursor-pointer border ${
              isLight ? "text-slate-500 hover:text-black hover:bg-slate-100 bg-slate-50 border-slate-200" : "text-slate-400 hover:text-white bg-slate-950 border-slate-800"
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Month Navigator Header */}
        <div className={`flex justify-between items-center border p-3 rounded-2xl shrink-0 ${
          isLight ? "bg-slate-50 border-slate-200" : "bg-slate-950 border-slate-800"
        }`}>
          <button
            onClick={handlePrevMonth}
            className={`p-1.5 border rounded-lg transition-colors cursor-pointer ${
              isLight ? "bg-white hover:bg-slate-100 text-slate-600 border-slate-200" : "bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border-slate-800"
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <h4 className={`font-extrabold text-xs tracking-wider uppercase font-mono ${
            isLight ? "text-slate-800" : "text-white"
          }`}>
            {monthNames[month]} {year}
          </h4>
          <button
            onClick={handleNextMonth}
            className={`p-1.5 border rounded-lg transition-colors cursor-pointer ${
              isLight ? "bg-white hover:bg-slate-100 text-slate-600 border-slate-200" : "bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border-slate-800"
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Calendar Main Grid */}
        <div className="flex-1 overflow-y-auto pr-1 min-h-[220px]">
          <div className={`grid grid-cols-7 gap-1 text-center mb-2 text-[10px] font-black uppercase tracking-wider ${
            isLight ? "text-indigo-600" : "text-indigo-400"
          }`}>
            <div>Sun</div>
            <div>Mon</div>
            <div>Tue</div>
            <div>Wed</div>
            <div>Thu</div>
            <div>Fri</div>
            <div>Sat</div>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((cell, idx) => {
              const cellMatchStr = getMatchDateStr(cell.year, cell.month, cell.day);
              const daySessions = solvedSessions.filter(
                (s) => s.date === cellMatchStr || s.date.replace(/\s+/g, "") === cellMatchStr.replace(/\s+/g, "")
              );
              const sessionCount = daySessions.length;
              const isToday =
                new Date().getDate() === cell.day &&
                new Date().getMonth() === cell.month &&
                new Date().getFullYear() === cell.year;

              return (
                <button
                  key={`gen-cal-cell-${idx}`}
                  disabled={!cell.isCurrentMonth}
                  onClick={() => handleSelectDay(cell.day, cell.isCurrentMonth, cell.year, cell.month)}
                  className={`min-h-[56px] p-2 rounded-2xl flex flex-col justify-between items-start transition-all border text-left cursor-pointer ${
                    cell.isCurrentMonth
                      ? isLight
                        ? "bg-white border-slate-200 hover:border-slate-350 text-slate-800 shadow-xs active:scale-95"
                        : "bg-slate-950 border-slate-800 hover:border-slate-700 text-white shadow-md active:scale-95"
                      : "bg-transparent text-slate-300 border-transparent pointer-events-none opacity-20"
                  } ${
                    isToday
                      ? isLight
                        ? "ring-2 ring-indigo-600 border-transparent"
                        : "ring-2 ring-indigo-500 border-transparent"
                      : ""
                  }`}
                >
                  <span className={`text-[10px] font-black ${isLight ? "text-slate-600" : "text-slate-300"}`}>
                    {cell.day}
                  </span>

                  {cell.isCurrentMonth && sessionCount > 0 ? (
                    <span className={`w-full border rounded-lg text-[8px] font-extrabold py-0.5 px-1 block text-center truncate ${
                      isLight
                        ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                        : "bg-indigo-500/20 text-indigo-300 border-indigo-500/30"
                    }`}>
                      {sessionCount} Record{sessionCount > 1 ? "s" : ""}
                    </span>
                  ) : cell.isCurrentMonth ? (
                    <span className={`text-[7px] font-bold ${isLight ? "text-slate-300" : "text-slate-700"}`}>Empty</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day's Generated Logs */}
        {selectedDaySessions && (
          <div className={`border pt-4 shrink-0 p-4 rounded-2xl space-y-2 max-h-[220px] overflow-y-auto ${
            isLight ? "bg-slate-50 border-slate-200" : "bg-slate-950 border-slate-800"
          }`}>
            <div className="flex justify-between items-center mb-1">
              <h5 className={`text-[10px] font-black uppercase tracking-wider ${isLight ? "text-slate-700" : "text-white"}`}>
                Records on {selectedDayStr}
              </h5>
              <button
                onClick={() => setSelectedDaySessions(null)}
                className={`text-[10px] font-bold ${isLight ? "text-slate-500 hover:text-indigo-650" : "text-slate-500 hover:text-white"}`}
              >
                Clear Selected
              </button>
            </div>

            {selectedDaySessions.length === 0 ? (
              <p className="text-slate-500 text-xs font-bold text-center py-2">No AI logs generated on this day.</p>
            ) : (
              <div className="space-y-1.5">
                {selectedDaySessions.map((session) => (
                  <div
                    key={session.id}
                    onClick={() => setViewingDetailSession(session)}
                    className={`p-2.5 rounded-xl border flex justify-between items-center cursor-pointer transition-all active:scale-99 ${
                      isLight
                        ? "bg-white border-slate-200 hover:border-slate-350 hover:bg-slate-100/50"
                        : "bg-slate-900 border-slate-800 hover:border-slate-750"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-[8px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded border ${
                          session.notes && session.notes.length > 0
                            ? isLight
                              ? "bg-amber-50 text-amber-800 border-amber-250"
                              : "bg-amber-950/50 text-amber-300 border-amber-900/40"
                            : session.mode === "flashcard"
                              ? isLight
                                ? "bg-emerald-50 text-emerald-800 border-emerald-250"
                                : "bg-emerald-950/50 text-emerald-300 border-emerald-900/40"
                              : isLight
                                ? "bg-indigo-50 text-indigo-800 border-indigo-250"
                                : "bg-indigo-950/50 text-indigo-300 border-indigo-900/40"
                        }`}>
                          {session.notes && session.notes.length > 0
                            ? "AI Response / Notes"
                            : session.mode === "flashcard"
                              ? "Flip Card"
                              : "MCQ Test"}
                        </span>
                        <span className={`${isLight ? "text-slate-400" : "text-slate-500"} text-[8px] font-mono`}>{session.examName}</span>
                      </div>
                      <h4 className={`font-bold text-xs truncate mt-1 ${isLight ? "text-slate-950" : "text-white"}`}>
                        {session.subject} &rsaquo; {session.topic}
                      </h4>
                    </div>
                    <BookOpen className="w-3.5 h-3.5 text-indigo-400 ml-2" />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Modal Footer */}
        <div className={`border p-3.5 rounded-2xl flex justify-between items-center shrink-0 ${
          isLight ? "bg-slate-50 border-slate-200" : "bg-slate-950 border-slate-800"
        }`}>
          <div>
            <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Cumulative Logs</p>
            <p className={`font-extrabold text-xs font-mono mt-0.5 ${isLight ? "text-slate-800" : "text-white"}`}>
              {solvedSessions.length} total generated records
            </p>
          </div>
          <button
            onClick={onClose}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold px-4 py-2 rounded-xl transition-all active:scale-95 text-xs cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>

      {/* Date Detail Popover (Modal inside Calendar Modal) */}
      <AnimatePresence>
        {viewingDetailSession && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-950/90 backdrop-blur-xs z-[99999] flex items-center justify-center p-4"
            onClick={() => setViewingDetailSession(null)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              transition={{ type: "spring", duration: 0.3 }}
              className="bg-white text-slate-900 rounded-3xl max-w-xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Popover Header */}
              <div className="border-b border-slate-100 p-4 flex justify-between items-center bg-white shrink-0">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="bg-slate-100 text-slate-600 text-[9px] font-black py-0.5 px-2 rounded-md border border-slate-200">
                      {viewingDetailSession.date}
                    </span>
                    <span className="bg-indigo-50 text-indigo-700 text-[9px] font-black py-0.5 px-2 rounded-md border border-indigo-100">
                      {viewingDetailSession.examName}
                    </span>
                  </div>
                  <h3 className="text-black font-black text-sm leading-tight truncate">
                    {viewingDetailSession.subject} &rsaquo; {viewingDetailSession.topic}
                  </h3>
                </div>
                <button
                  onClick={() => setViewingDetailSession(null)}
                  className="p-1.5 text-slate-400 hover:text-black hover:bg-slate-100 rounded-xl cursor-pointer transition-all shrink-0 ml-4"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>

              {/* Popover Content (Scrollable) */}
              <div className="overflow-y-auto p-4 space-y-4 flex-1 bg-slate-50">
                {viewingDetailSession.notes && viewingDetailSession.notes.length > 0 ? (
                  <div className="space-y-3">
                    {viewingDetailSession.notes.map((note, idx) => {
                      const parsed = parseNoteToQA(note, idx, viewingDetailSession.language);
                      return (
                        <div
                          key={idx}
                          className="bg-white border border-slate-200 border-l-[4px] border-l-emerald-600 p-3.5 rounded-r-xl rounded-l-xs flex flex-col space-y-1.5 shadow-2xs"
                        >
                          {/* Line 1: Question */}
                          <div className="text-slate-900 font-bold text-xs leading-snug">
                            <span className="font-extrabold text-slate-900 mr-1.5">{parsed.qLabel}</span>
                            <span>{parsed.question}</span>
                          </div>

                          {/* Line 2: Answer in RED */}
                          <div className="text-red-600 font-extrabold text-xs leading-snug pt-0.5">
                            <span className="font-black text-red-700 mr-1.5">{parsed.aLabel}</span>
                            <span className="font-bold text-red-600">{parsed.answer}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  viewingDetailSession.questions.map((q, idx) => {
                    const isAnswered = q.userAnswerIndex !== undefined && q.userAnswerIndex !== -1;
                    const uAns = q.userAnswerIndex;
                    const isCorrect = uAns === q.correctIndex;

                    return (
                      <div key={idx} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-3xs">
                        <div className="flex justify-between items-start gap-2">
                          <h5 className="text-black font-black text-xs leading-relaxed flex-1">
                            <span className="text-indigo-600 font-extrabold mr-1">Q{idx + 1}.</span> {q.questionText}
                          </h5>
                          {isAnswered && (
                            <span className={`text-[8px] uppercase font-black px-2 py-0.5 rounded-lg border shrink-0 ${
                              isCorrect 
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                                : "bg-rose-50 text-rose-700 border-rose-200"
                            }`}>
                              {isCorrect ? "Correct" : "Incorrect"}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-2">
                          {q.options.map((option, oIdx) => {
                            const isUserChoice = uAns === oIdx;
                            const isCorrectChoice = q.correctIndex === oIdx;

                            let optionClass = "bg-slate-50/50 border-slate-200/80 text-slate-700";
                            if (isCorrectChoice) {
                              optionClass = "bg-emerald-50/80 border-emerald-300 text-emerald-900 font-bold";
                            } else if (isUserChoice) {
                              optionClass = "bg-rose-50/80 border-rose-300 text-rose-900 font-bold";
                            }

                            return (
                              <div
                                key={oIdx}
                                className={`py-2 px-3 rounded-xl border text-xs flex items-center gap-2 ${optionClass}`}
                              >
                                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black shrink-0 ${
                                  isCorrectChoice 
                                    ? "bg-emerald-600 text-white" 
                                    : isUserChoice 
                                      ? "bg-rose-600 text-white" 
                                      : "bg-white border border-slate-200 text-slate-500"
                                }`}>
                                  {String.fromCharCode(65 + oIdx)}
                                </span>
                                <span className="flex-1 leading-normal">{option}</span>
                              </div>
                            );
                          })}
                        </div>

                        {q.explanation && (
                          <div className="bg-slate-50/80 border border-slate-200 p-3 rounded-xl">
                            <span className="text-indigo-600 text-[8px] uppercase font-black tracking-wider block mb-0.5">
                              Concept Explanation
                            </span>
                            <p className="text-slate-700 font-bold text-[11px] leading-relaxed">
                              {q.explanation}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Popover Footer */}
              <div className="border-t border-slate-100 p-3.5 bg-white flex justify-between items-center shrink-0 gap-3">
                <button
                  onClick={() => downloadSessionAsPDF(viewingDetailSession)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-4 rounded-xl font-bold text-xs uppercase tracking-wider transition-all active:scale-95 cursor-pointer shadow-sm flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" /> Download PDF
                </button>
                <button
                  onClick={() => setViewingDetailSession(null)}
                  className="bg-black hover:bg-slate-900 text-white py-2 px-5 rounded-xl font-bold text-xs uppercase tracking-wider transition-all active:scale-95 cursor-pointer shadow-sm"
                >
                  Close Detail
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
