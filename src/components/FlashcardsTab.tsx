import React, { useState, useEffect } from "react";
import { Subject, FlashcardQuestion, SolvedSession, AppConfig, getThemeAccent } from "../types";
import { parseNoteToQA } from "../utils/noteParser";
import { GeneratedHistoryCalendar } from "./GeneratedHistoryCalendar";
import { Sparkles, Play, RotateCcw, Clock, Check, HelpCircle, Calendar, Trophy, Globe, History, AlertCircle, RefreshCw, Layers, CheckSquare, ListOrdered, ChevronRight, Trash2, X, FileText } from "lucide-react";
import { indianLanguages } from "../data";
import { motion, AnimatePresence } from "motion/react";
// @ts-ignore
import html2pdf from "html2pdf.js";

interface FlashcardsTabProps {
  subjects: Subject[];
  solvedSessions: SolvedSession[];
  setSolvedSessions: React.Dispatch<React.SetStateAction<SolvedSession[]>>;
  config: AppConfig;
}

export const FlashcardsTab: React.FC<FlashcardsTabProps> = ({
  subjects,
  solvedSessions,
  setSolvedSessions,
  config
}) => {
  const themeAccent = getThemeAccent(config);
  const isDark = config.themeMode === "dark";

  // Configuration States
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState("");
  const [examName, setExamName] = useState("");
  const [quizLanguage, setQuizLanguage] = useState("English");
  const [studyMode, setStudyMode] = useState<"quiz" | "flashcard" | "notes">("quiz"); // Dual/Triple Study Modes!
  const [viewingHistorySession, setViewingHistorySession] = useState<SolvedSession | null>(null);
  const [showGeneratedCalendar, setShowGeneratedCalendar] = useState(false);

  // API Call & Generation States
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [generatedNotes, setGeneratedNotes] = useState<string[]>([]); // Generated notes state

  // Play States
  const [isPlaying, setIsPlaying] = useState(false);
  const [questions, setQuestions] = useState<FlashcardQuestion[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  // MCQ Mode States
  const [selectedAnswerIndex, setSelectedAnswerIndex] = useState<number | null>(null);
  const [isTimeOver, setIsTimeOver] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(60);
  const [userAnswers, setUserAnswers] = useState<number[]>([]); // Selected indexes (-1 for timeout)

  // Flashcard Mode States
  const [isFlipped, setIsFlipped] = useState(false);

  // Finished & score states
  const [quizFinished, setQuizFinished] = useState(false);

  // Helper to download study notes as a neat txt file
  const downloadNotesAsFile = (subjectName: string, topicName: string, notesList: string[]) => {
    const header = `==================================================\nAI STUDY NOTES: ${subjectName.toUpperCase()} - ${topicName.toUpperCase()}\nTarget Exam: ${examName || "General Study"}\nLanguage: ${quizLanguage}\nGenerated on: ${new Date().toLocaleDateString()}\n==================================================\n\n`;
    const body = notesList.map((note, idx) => {
      const parsed = parseNoteToQA(note, idx, quizLanguage);
      return `${parsed.qLabel} ${parsed.question}\n${parsed.aLabel} ${parsed.answer}`;
    }).join("\n\n");
    const footer = `\n\n==================================================\nStudy smart with AI Sectograph Planner\n==================================================`;
    
    const element = document.createElement("a");
    const file = new Blob([header + body + footer], { type: 'text/plain;charset=utf-8' });
    element.href = URL.createObjectURL(file);
    element.download = `${subjectName.replace(/\s+/g, "_")}_${topicName.replace(/\s+/g, "_")}_notes.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  // Helper to download study notes as a neat PDF file with Question & Answer format (Line 1: Question, Line 2: Answer)
  const downloadNotesAsPDF = (subjectName: string, topicName: string, notesList: string[]) => {
    const element = document.createElement("div");
    
    // Setup container dimensions and custom typography
    element.style.padding = "30px 35px";
    element.style.backgroundColor = "#ffffff";
    element.style.color = "#1e293b";
    element.style.fontFamily = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
    element.style.width = "750px";

    const notesHtml = notesList
      .map((note, idx) => {
        const parsed = parseNoteToQA(note, idx, quizLanguage);
        return `
        <div style="background-color: #ffffff; border: 1px solid #e2e8f0; border-left: 5px solid #059669; border-radius: 8px; padding: 12px 16px; margin-bottom: 12px; page-break-inside: avoid;">
          <div style="font-size: 13.5px; font-weight: 700; color: #0f172a; margin-bottom: 5px; line-height: 1.45;">
            <span style="font-weight: 900; color: #0f172a; margin-right: 6px;">${parsed.qLabel}</span>
            <span>${parsed.question}</span>
          </div>
          <div style="font-size: 13.5px; font-weight: 800; color: #dc2626; line-height: 1.45;">
            <span style="font-weight: 900; color: #b91c1c; margin-right: 6px;">${parsed.aLabel}</span>
            <span>${parsed.answer}</span>
          </div>
        </div>
      `;
      })
      .join("");

    element.innerHTML = `
      <style>
        * {
          word-break: break-word !important;
          word-wrap: break-word !important;
          overflow-wrap: break-word !important;
        }
        p, li {
          page-break-inside: auto !important;
          break-inside: auto !important;
        }
        h1, h2, h3, h4, h5, h6, tr, td, pre, code, blockquote, svg, img, .avoid-break {
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }
      </style>
      
      <!-- Styled Header Banner Matching Image Format -->
      <div style="border: 2px solid #059669; border-radius: 16px; padding: 18px; text-align: center; margin-bottom: 22px; background-color: #ffffff;">
        <h1 style="font-size: 22px; font-weight: 900; color: #065f46; margin: 0 0 4px 0; text-transform: uppercase; letter-spacing: -0.01em;">
          ${subjectName} (${topicName})
        </h1>
        <h2 style="font-size: 26px; font-weight: 900; color: #dc2626; margin: 0 0 8px 0;">
          ${notesList.length} वन-लाइनर प्रश्न
        </h2>
        <div style="display: inline-block; background-color: #d1fae5; border: 1px solid #a7f3d0; color: #064e3b; font-weight: 900; font-size: 12px; padding: 5px 16px; border-radius: 20px;">
          महत्वपूर्ण प्रश्नोत्तर संग्रह (बड़े अक्षरों में)
        </div>
        ${examName ? `<p style="font-size: 11px; font-weight: 800; color: #64748b; text-transform: uppercase; margin: 8px 0 0 0;">${examName} हेतु विशेष अध्ययन सामग्री</p>` : ""}
      </div>

      <div style="display: flex; flex-direction: column;">
        ${notesHtml}
      </div>
      
      <div style="margin-top: 30px; border-top: 2px dashed #e2e8f0; padding-top: 16px; text-align: center; font-size: 11px; color: #94a3b8; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; font-family: sans-serif;">
        AI Study Companion • 1-Liner Q&A Cheat Sheet • Language: ${quizLanguage.toUpperCase()}
      </div>
    `;

    // Create a parent wrapper to hide container from human sight without clipping styles or using opacity
    const wrapper = document.createElement("div");
    wrapper.style.position = "fixed";
    wrapper.style.left = "0";
    wrapper.style.top = "0";
    wrapper.style.width = "1px";
    wrapper.style.height = "1px";
    wrapper.style.overflow = "hidden";
    wrapper.style.zIndex = "-9999";
    wrapper.style.pointerEvents = "none";
    document.body.appendChild(wrapper);

    // Style container with 100% solid opacity so html2canvas renders it beautifully
    element.style.position = "relative";
    element.style.width = "750px";
    element.style.opacity = "1";
    element.style.backgroundColor = "#ffffff";
    wrapper.appendChild(element);

    const opt: any = {
      margin: [10, 10, 10, 10],
      filename: `${subjectName.replace(/\s+/g, "_")}_${topicName.replace(/\s+/g, "_")}_Notes.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, logging: false, width: 750, windowWidth: 750 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ["avoid-all", "css", "legacy"] }
    };

    html2pdf()
      .set(opt)
      .from(element)
      .save()
      .then(() => {
        document.body.removeChild(wrapper);
      })
      .catch((err: any) => {
        console.error("PDF generation failed", err);
        document.body.removeChild(wrapper);
      });
  };

  // Helpers for mapping subject/topics
  const selectedSubject = subjects.find((s) => s.id === selectedSubjectId);
  const availableTopics = selectedSubject ? selectedSubject.topics : [];

  // Sync available topics
  useEffect(() => {
    if (availableTopics.length > 0) {
      setSelectedTopicId(availableTopics[0].id);
    } else {
      setSelectedTopicId("");
    }
  }, [selectedSubjectId, availableTopics]);

  // Set initial selected subject if exists
  useEffect(() => {
    if (subjects.length > 0 && !selectedSubjectId) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, selectedSubjectId]);

  // Per-question countdown timer for MCQ Mode
  useEffect(() => {
    if (!isPlaying || studyMode !== "quiz" || quizFinished || isTimeOver || selectedAnswerIndex !== null) return;

    if (secondsRemaining <= 0) {
      setIsTimeOver(true);
      setSelectedAnswerIndex(-1);
      const updated = [...userAnswers];
      updated[currentQuestionIndex] = -1;
      setUserAnswers(updated);
      return;
    }

    const timer = setTimeout(() => {
      setSecondsRemaining((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [isPlaying, secondsRemaining, quizFinished, selectedAnswerIndex, isTimeOver, currentQuestionIndex, userAnswers, studyMode]);

  // Trigger flashcard generation API
  const handleGenerateFlashcards = async () => {
    if (!selectedSubjectId || !selectedTopicId) {
      alert("Please select a subject and topic!");
      return;
    }

    const subjectObj = subjects.find((s) => s.id === selectedSubjectId);
    const topicObj = subjectObj?.topics.find((t) => t.id === selectedTopicId);

    setIsLoading(true);
    setErrorMessage("");
    try {
      if (studyMode === "notes") {
        // Generate Notes!
        const response = await fetch("/api/notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subject: subjectObj?.name || "",
            topic: topicObj?.name || "",
            examName: examName || "General Study Exam",
            language: quizLanguage,
            seed: Math.random().toString(36).substring(2, 10)
          })
        });

        if (!response.ok) {
          let errMessage = "Failed to generate study notes. Try again.";
          try {
            const errData = await response.json();
            if (errData && errData.error) {
              errMessage = errData.error;
              if (errData.isQuotaError && errData.solution) {
                errMessage = `${errData.error} Solution: ${errData.solution}`;
              } else if (errData.isUnavailableError && errData.solution) {
                errMessage = `⚡ ${errData.error} Solution: ${errData.solution}`;
              }
            }
          } catch (_) {}
          throw new Error(errMessage);
        }

        const data = await response.json();
        if (!data.notes || data.notes.length === 0) {
          throw new Error("No educational notes were compiled. Try with a different topic.");
        }

        setGeneratedNotes(data.notes);
        
        // Save Notes session to history immediately!
        const record: SolvedSession = {
          id: `session-${Date.now()}`,
          date: new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
          subject: subjectObj?.name || "Subject",
          topic: topicObj?.name || "Topic",
          examName: examName || "General Exam",
          language: quizLanguage,
          mode: "notes",
          notes: data.notes,
          questions: [] // No questions for notes
        };
        setSolvedSessions([record, ...solvedSessions]);

        // Start active viewing state
        setIsPlaying(true);
        setQuizFinished(false);
      } else {
        const response = await fetch("/api/flashcards", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subject: subjectObj?.name || "",
            topic: topicObj?.name || "",
            examName: examName || "General Study Exam",
            language: quizLanguage,
            seed: Math.random().toString(36).substring(2, 10)
          })
        });

        if (!response.ok) {
          let errMessage = "Failed to generate study deck. Try again.";
          try {
            const errData = await response.json();
            if (errData && errData.error) {
              errMessage = errData.error;
              if (errData.isQuotaError && errData.solution) {
                errMessage = `${errData.error} Solution: ${errData.solution}`;
              } else if (errData.isUnavailableError && errData.solution) {
                errMessage = `⚡ ${errData.error} Solution: ${errData.solution}`;
              }
            }
          } catch (_) {}
          throw new Error(errMessage);
        }

        const data = await response.json();
        if (!data.questions || data.questions.length === 0) {
          throw new Error("No educational questions were compiled. Try with a different topic.");
        }

        setQuestions(data.questions);
        setCurrentQuestionIndex(0);
        setSelectedAnswerIndex(null);
        setIsTimeOver(false);
        setSecondsRemaining(60);
        setUserAnswers([]);
        setIsFlipped(false);
        setQuizFinished(false);
        setIsPlaying(true);
      }
    } catch (error: any) {
      console.error(error);
      setErrorMessage(error.message || "Failed to reach AI Study compiler. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Select option in MCQ Mode
  const handleSelectOption = (idx: number) => {
    if (selectedAnswerIndex !== null || isTimeOver) return;
    setSelectedAnswerIndex(idx);
    const updated = [...userAnswers];
    updated[currentQuestionIndex] = idx;
    setUserAnswers(updated);
  };

  // Next Question/Card handler
  const handleNextQuestion = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
      setSelectedAnswerIndex(null);
      setIsTimeOver(false);
      setSecondsRemaining(60);
      setIsFlipped(false);
    } else {
      setQuizFinished(true);
      if (studyMode === "quiz" || studyMode === "flashcard") {
        saveSolvedRecord();
      }
    }
  };

  // Save completed session to local list state
  const saveSolvedRecord = () => {
    const subjectObj = subjects.find((s) => s.id === selectedSubjectId);
    const topicObj = subjectObj?.topics.find((t) => t.id === selectedTopicId);

    const record: SolvedSession = {
      id: `session-${Date.now()}`,
      date: new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
      subject: subjectObj?.name || "Subject",
      topic: topicObj?.name || "Topic",
      examName: examName || "General Exam",
      language: quizLanguage,
      mode: studyMode,
      questions: questions.map((q, idx) => ({
        questionText: q.questionText,
        options: q.options,
        userAnswerIndex: userAnswers[idx] !== undefined ? userAnswers[idx] : -1,
        correctIndex: q.correctIndex,
        explanation: q.explanation
      }))
    };

    setSolvedSessions([record, ...solvedSessions]);
  };

  const calculateScore = () => {
    let score = 0;
    questions.forEach((q, idx) => {
      if (userAnswers[idx] === q.correctIndex) score++;
    });
    return score;
  };

  const handleClearHistory = () => {
    if (window.confirm("Are you sure you want to clear all study performance history? This cannot be undone.")) {
      setSolvedSessions([]);
    }
  };

  const handleDeleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSolvedSessions((prev) => prev.filter((s) => s.id !== id));
    if (viewingHistorySession?.id === id) {
      setViewingHistorySession(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. QUIZ SETTING SCREEN */}
      {!isPlaying && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Settings configurator panel */}
          <div className="lg:col-span-7 bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-5">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <h3 className="text-black dark:text-white text-sm font-black uppercase tracking-wider flex items-center gap-2">
                  <Sparkles className="text-indigo-600 dark:text-indigo-400 w-5 h-5" /> AI Study Desk
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGeneratedCalendar(true)}
                  className="bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 p-1.5 rounded-xl flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider cursor-pointer transition-all active:scale-95"
                  title="Open Study Record Calendar"
                >
                  <Calendar className="w-3.5 h-3.5" /> Calendar
                </button>
              </div>
              {/* Study Style toggle */}
              <div className="flex gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setStudyMode("quiz")}
                  style={{
                    backgroundColor: studyMode === "quiz" ? "#5566ff" : isDark ? "#1f2937" : "#ffffff",
                    color: studyMode === "quiz" ? "#ffffff" : isDark ? "#e2e8f0" : "#000000",
                    borderColor: studyMode === "quiz" ? "#0021ff" : isDark ? "#374151" : "#cbd5e1",
                    borderWidth: "2px",
                    borderStyle: "solid"
                  }}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wide transition-all duration-150 cursor-pointer shadow-2xs"
                >
                  <ListOrdered className={`w-3.5 h-3.5 transition-colors ${studyMode === "quiz" ? "text-white" : "text-indigo-600 dark:text-indigo-400"}`} /> MCQ Test
                </button>
                <button
                  type="button"
                  onClick={() => setStudyMode("flashcard")}
                  style={{
                    backgroundColor: studyMode === "flashcard" ? "#acff9a" : isDark ? "#1f2937" : "#ffffff",
                    color: studyMode === "flashcard" ? "#000000" : isDark ? "#e2e8f0" : "#000000",
                    borderColor: studyMode === "flashcard" ? "#00ff3a" : isDark ? "#374151" : "#cbd5e1",
                    borderWidth: "2px",
                    borderStyle: "solid"
                  }}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wide transition-all duration-150 cursor-pointer shadow-2xs"
                >
                  <Layers className={`w-3.5 h-3.5 transition-colors ${studyMode === "flashcard" ? "text-emerald-950" : "text-emerald-600 dark:text-emerald-400"}`} /> Flip Card
                </button>
                <button
                  type="button"
                  onClick={() => setStudyMode("notes")}
                  style={{
                    backgroundColor: studyMode === "notes" ? "#ffb860" : isDark ? "#1f2937" : "#ffffff",
                    color: studyMode === "notes" ? "#000000" : isDark ? "#e2e8f0" : "#000000",
                    borderColor: studyMode === "notes" ? "#ff8a00" : isDark ? "#374151" : "#cbd5e1",
                    borderWidth: "2px",
                    borderStyle: "solid"
                  }}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wide transition-all duration-150 cursor-pointer shadow-2xs"
                >
                  <CheckSquare className={`w-3.5 h-3.5 transition-colors ${studyMode === "notes" ? "text-amber-950" : "text-amber-500 dark:text-amber-400"}`} /> 1-Line Notes
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Subject Dropdown Selector */}
              <div className="space-y-1.5">
                <label className="text-black dark:text-slate-200 font-black text-[10px] uppercase tracking-wider">Select Subject</label>
                {(() => {
                  const activeSub = subjects.find(s => s.id === selectedSubjectId);
                  const subColor = activeSub?.color || "#6366f1";
                  return (
                    <select
                      style={{
                        borderColor: subColor,
                        boxShadow: `0 0 10px ${subColor}15`,
                        color: subColor,
                        fontWeight: "bold"
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-800/80 rounded-xl py-3 px-4 border outline-none text-xs cursor-pointer transition-all duration-300"
                      value={selectedSubjectId}
                      onChange={(e) => setSelectedSubjectId(e.target.value)}
                    >
                      {subjects.map((sub) => (
                        <option key={sub.id} value={sub.id} style={{ color: sub.color }} className="font-bold bg-white dark:bg-slate-800">
                          {sub.name}
                        </option>
                      ))}
                    </select>
                  );
                })()}
              </div>

              {/* Topic Dropdown Selector */}
              <div className="space-y-1.5">
                <label className="text-black dark:text-slate-200 font-black text-[10px] uppercase tracking-wider">Select Topic</label>
                {(() => {
                  const activeTopic = availableTopics.find(t => t.id === selectedTopicId);
                  const topicColor = activeTopic ? (activeTopic.completed ? "#10B981" : "#F59E0B") : "#6366f1";
                  return (
                    <select
                      style={{
                        borderColor: topicColor,
                        boxShadow: `0 0 10px ${topicColor}15`,
                        color: topicColor,
                        fontWeight: "bold"
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-800/80 rounded-xl py-3 px-4 border outline-none text-xs cursor-pointer transition-all duration-300"
                      value={selectedTopicId}
                      onChange={(e) => setSelectedTopicId(e.target.value)}
                      disabled={availableTopics.length === 0}
                    >
                      {availableTopics.length === 0 ? (
                        <option value="" className="text-slate-400 bg-white dark:bg-slate-800">No topics inside this subject yet.</option>
                      ) : (
                        availableTopics.map((top) => (
                          <option key={top.id} value={top.id} style={{ color: top.completed ? "#10B981" : "#F59E0B" }} className="font-bold bg-white dark:bg-slate-800">
                            {top.name} {top.completed ? "✓" : "•"}
                          </option>
                        ))
                      )}
                    </select>
                  );
                })()}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Exam Name Target */}
              <div className="space-y-1.5">
                <label className="text-black dark:text-slate-200 font-black text-[10px] uppercase tracking-wider">Target Exam Name</label>
                <input
                  type="text"
                  placeholder="e.g., UPSC, JEE, Boards, GK Quiz..."
                  className="w-full bg-slate-50 dark:bg-slate-800/80 text-black dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 outline-none focus:border-indigo-500 font-bold text-xs placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                />
              </div>

              {/* Language custom selection */}
              <div className="space-y-1.5">
                <label className="text-black dark:text-slate-200 font-black text-[10px] uppercase tracking-wider flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" /> Language
                </label>
                {(() => {
                  const getLangColor = (lang: string) => {
                    const colors: {[key: string]: string} = {
                      "English": "#4F46E5",
                      "Hindi (हिंदी)": "#EF4444",
                      "Bengali (বাংলা)": "#F59E0B",
                      "Telugu (తెలుగు)": "#10B981",
                      "Marathi (मराठी)": "#EC4899",
                      "Tamil (தமிழ்)": "#8B5CF6",
                      "Gujarati (ગુજરાતી)": "#06B6D4",
                      "Urdu (اردو)": "#14B8A6",
                      "Kannada (ಕನ್ನಡ)": "#F43F5E",
                      "Odia (ଓଡ଼ିଆ)": "#84CC16",
                      "Malayalam (മലയാളം)": "#3B82F6",
                      "Punjabi (ਪੰਜਾਬੀ)": "#10B981"
                    };
                    return colors[lang] || "#6366f1";
                  };
                  const langColor = getLangColor(quizLanguage);
                  return (
                    <select
                      style={{
                        borderColor: langColor,
                        boxShadow: `0 0 10px ${langColor}15`,
                        color: langColor,
                        fontWeight: "bold"
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-800/80 rounded-xl py-3 px-4 border outline-none text-xs cursor-pointer transition-all duration-300"
                      value={quizLanguage}
                      onChange={(e) => setQuizLanguage(e.target.value)}
                    >
                      {indianLanguages.map((lang) => (
                        <option key={lang} value={lang} style={{ color: getLangColor(lang) }} className="font-bold bg-white dark:bg-slate-800">
                          {lang}
                        </option>
                      ))}
                    </select>
                  );
                })()}
              </div>
            </div>

            {errorMessage && (
              <div className="bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 p-3.5 rounded-xl border border-rose-100 dark:border-rose-900/60 flex items-center gap-2.5 text-xs font-bold">
                <AlertCircle className="w-4.5 h-4.5 text-rose-500 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Launch study campaign */}
            <button
              onClick={handleGenerateFlashcards}
              disabled={isLoading || availableTopics.length === 0}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 text-white py-3.5 px-6 rounded-xl font-black text-xs uppercase tracking-wide transition-all active:scale-98 shadow-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Generating {studyMode === "notes" ? "Short 1-Line Notes" : "Study Deck"} with AI...
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" /> Start {studyMode === "quiz" ? "MCQ Test" : studyMode === "flashcard" ? "Flashcard Flip" : "1-Line Notes"} Session
                </>
              )}
            </button>
          </div>

          {/* Right explanation panel */}
          <div className="lg:col-span-5 bg-slate-50 dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 flex flex-col justify-center space-y-4">
            <h4 className="text-black dark:text-white font-black text-xs uppercase tracking-wider flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              <HelpCircle className="text-indigo-600 dark:text-indigo-400 w-4.5 h-4.5" /> Study Formats
            </h4>
            
            <div className="space-y-4">
              <div className="flex gap-3 items-start">
                <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-100 dark:border-indigo-900 flex items-center justify-center shrink-0 text-indigo-600 dark:text-indigo-400 mt-0.5">
                  <ListOrdered className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-black dark:text-white font-black text-xs uppercase tracking-wider">MCQ Evaluation Test</h5>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-bold leading-relaxed mt-0.5">
                    Generates 10 high-quality randomized multiple choice questions. Features a 60-second limit per question with detailed explanations unlocked instantly upon answer submission.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 items-start">
                <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-100 dark:border-emerald-900 flex items-center justify-center shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-black dark:text-white font-black text-xs uppercase tracking-wider">Flippable Flashcards</h5>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-bold leading-relaxed mt-0.5">
                    Self-paced study module. Click any card to trigger a gorgeous 3D flipping animation, revealing the correct answers, key explanations, and summary points instantly.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 items-start">
                <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-100 dark:border-amber-900 flex items-center justify-center shrink-0 text-amber-600 dark:text-amber-400 mt-0.5">
                  <CheckSquare className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                </div>
                <div>
                  <h5 className="text-black dark:text-white font-black text-xs uppercase tracking-wider">1-Line Notes Maker</h5>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-bold leading-relaxed mt-0.5">
                    Generates 20 to 50 crisp, high-yield single-line study notes covering formulas, facts, and key concepts of the topic. Save to study performance history and download instantly as a text cheat-sheet.
                  </p>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-[10px] text-slate-500 dark:text-slate-300 font-bold leading-normal">
                💡 **Pro Tip**: If you haven't added any topics yet, go to the **Syllabus Manager** tab to load your syllabus items first.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. ACTIVE QUIZ PLAY / FLASHCARD PLAY SCREEN */}
      {isPlaying && !quizFinished && studyMode !== "notes" && (
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Header Progress Bar */}
          <div className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs flex justify-between items-center">
            <div className="flex items-center gap-3">
              <span className="bg-slate-100 dark:bg-slate-800 text-black dark:text-white px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-black text-xs tracking-wider">
                CARD {currentQuestionIndex + 1} / {questions.length}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-extrabold uppercase tracking-wide hidden sm:inline">
                {studyMode === "quiz" ? "MCQ Test" : "Flashcard Deck"}
              </span>
            </div>

            {/* MCQ Timer Bar */}
            {studyMode === "quiz" && (
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-rose-500" />
                <span className={`text-xs font-black tracking-wider ${secondsRemaining <= 10 ? "text-rose-600 animate-pulse" : "text-black dark:text-white"}`}>
                  {secondsRemaining}s
                </span>
                <div className="w-16 bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700">
                  <div
                    className={`h-full transition-all duration-1000 ${secondsRemaining <= 10 ? "bg-rose-500" : "bg-indigo-600"}`}
                    style={{ width: `${(secondsRemaining / 60) * 100}%` }}
                  />
                </div>
              </div>
            )}

            {/* Exit button */}
            <button
              onClick={() => {
                if (confirm("Are you sure you want to end this study session? Your progress will not be stored.")) {
                  setIsPlaying(false);
                  setQuestions([]);
                }
              }}
              className="text-slate-500 dark:text-slate-400 hover:text-black dark:hover:text-white font-black text-xs uppercase tracking-wide cursor-pointer transition-colors"
            >
              Exit Session
            </button>
          </div>

          {/* PLAYGROUND FRAME */}
          {studyMode === "quiz" ? (
            /* MCQ QUESTION BOX DESIGN */
            <div className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-5">
              <h4 className="text-black dark:text-white font-black text-sm md:text-base leading-relaxed">
                {questions[currentQuestionIndex]?.questionText}
              </h4>

              {/* Options Listing */}
              <div className="grid grid-cols-1 gap-3">
                {questions[currentQuestionIndex]?.options.map((option, idx) => {
                  const isSelected = selectedAnswerIndex === idx;
                  const isCorrect = idx === questions[currentQuestionIndex]?.correctIndex;
                  const hasAnswered = selectedAnswerIndex !== null;

                  const optionStyles = [
                    {
                      normal: "bg-amber-50/40 dark:bg-amber-950/20 hover:bg-amber-50/90 dark:hover:bg-amber-950/50 border-amber-200 dark:border-amber-800/60 text-amber-950 dark:text-amber-200",
                      selected: "bg-amber-100 dark:bg-amber-900/60 border-amber-500 dark:border-amber-400 text-amber-950 dark:text-amber-100 font-black ring-2 ring-amber-500/20",
                      badge: "bg-amber-500 text-white"
                    },
                    {
                      normal: "bg-indigo-50/40 dark:bg-indigo-950/20 hover:bg-indigo-50/90 dark:hover:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800/60 text-indigo-950 dark:text-indigo-200",
                      selected: "bg-indigo-100 dark:bg-indigo-900/60 border-indigo-500 dark:border-indigo-400 text-indigo-950 dark:text-indigo-100 font-black ring-2 ring-indigo-500/20",
                      badge: "bg-indigo-600 text-white"
                    },
                    {
                      normal: "bg-rose-50/40 dark:bg-rose-950/20 hover:bg-rose-50/90 dark:hover:bg-rose-950/50 border-rose-200 dark:border-rose-800/60 text-rose-950 dark:text-rose-200",
                      selected: "bg-rose-100 dark:bg-rose-900/60 border-rose-500 dark:border-rose-400 text-rose-950 dark:text-rose-100 font-black ring-2 ring-rose-500/20",
                      badge: "bg-rose-500 text-white"
                    },
                    {
                      normal: "bg-teal-50/40 dark:bg-teal-950/20 hover:bg-teal-50/90 dark:hover:bg-teal-950/50 border-teal-200 dark:border-teal-800/60 text-teal-950 dark:text-teal-200",
                      selected: "bg-teal-100 dark:bg-teal-900/60 border-teal-500 dark:border-teal-400 text-teal-950 dark:text-teal-100 font-black ring-2 ring-teal-500/20",
                      badge: "bg-teal-600 text-white"
                    }
                  ];

                  const style = optionStyles[idx % optionStyles.length];
                  let optionClass = style.normal;
                  let badgeClass = `bg-white dark:bg-slate-800 border text-slate-700 dark:text-slate-200 ${idx === 0 ? "border-amber-300 dark:border-amber-700" : idx === 1 ? "border-indigo-300 dark:border-indigo-700" : idx === 2 ? "border-rose-300 dark:border-rose-700" : "border-teal-300 dark:border-teal-700"}`;

                  if (isSelected) {
                    optionClass = style.selected;
                    badgeClass = `${style.badge} border-transparent shadow-xs`;
                  } else if (hasAnswered) {
                    optionClass = `${style.normal} opacity-50`;
                  }

                  return (
                    <button
                      key={idx}
                      onClick={() => handleSelectOption(idx)}
                      disabled={hasAnswered}
                      className={`w-full py-3.5 px-4 rounded-xl border text-left text-xs font-bold transition-all flex justify-between items-center cursor-pointer ${optionClass}`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`w-5.5 h-5.5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 transition-all ${badgeClass}`}>
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span>{option}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Action trigger button */}
              {selectedAnswerIndex !== null && (
                <button
                  onClick={handleNextQuestion}
                  style={{
                    backgroundColor: "#ff0000",
                    borderColor: "#800000",
                    borderWidth: "2px",
                    borderStyle: "solid"
                  }}
                  className="w-full hover:bg-red-700 text-white py-3 px-5 rounded-xl text-xs font-black uppercase tracking-wide transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-red-100"
                >
                  <span>{currentQuestionIndex === questions.length - 1 ? "Submit Quiz & Save" : "Next MCQ Question"}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : (
            /* FLIP FLASHCARD COMPONENT DESIGN */
            <div className="space-y-6">
              {/* Double-sided card area */}
              <div
                onClick={() => setIsFlipped(!isFlipped)}
                className="perspective-1000 w-full min-h-[420px] cursor-pointer"
              >
                <div
                  className={`relative w-full h-full min-h-[420px] transition-transform duration-500 transform-style-3d ${
                    isFlipped ? "rotate-y-180" : ""
                  }`}
                >
                  {/* Front Side: Question with 4 selectable options */}
                  <div className="absolute inset-0 w-full h-full backface-hidden bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 flex flex-col justify-between shadow-sm overflow-y-auto">
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <span className="bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider border border-indigo-100 dark:border-indigo-800 inline-block">
                          Question Card
                        </span>
                        {selectedAnswerIndex !== null && (
                          <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-extrabold bg-indigo-50/50 dark:bg-indigo-950/30 px-2.5 py-1 rounded-lg border border-indigo-100 dark:border-indigo-800">
                            Option {String.fromCharCode(65 + selectedAnswerIndex)} Selected
                          </span>
                        )}
                      </div>
                      <h3 className="text-black dark:text-white font-black text-sm md:text-base leading-relaxed">
                        {questions[currentQuestionIndex]?.questionText}
                      </h3>

                      {/* 4 Clickable Options */}
                      <div className="grid grid-cols-1 gap-2.5 pt-2">
                        {questions[currentQuestionIndex]?.options.map((option, idx) => {
                          const isSelected = selectedAnswerIndex === idx;

                          const optionStyles = [
                            {
                              normal: "bg-amber-50/40 dark:bg-amber-950/20 hover:bg-amber-50/90 dark:hover:bg-amber-950/50 border-amber-200 dark:border-amber-800/60 text-amber-950 dark:text-amber-200",
                              selected: "bg-amber-100 dark:bg-amber-900/60 border-amber-500 dark:border-amber-400 text-amber-950 dark:text-amber-100 font-black ring-2 ring-amber-500/20",
                              badge: "bg-amber-500 text-white"
                            },
                            {
                              normal: "bg-indigo-50/40 dark:bg-indigo-950/20 hover:bg-indigo-50/90 dark:hover:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800/60 text-indigo-950 dark:text-indigo-200",
                              selected: "bg-indigo-100 dark:bg-indigo-900/60 border-indigo-500 dark:border-indigo-400 text-indigo-950 dark:text-indigo-100 font-black ring-2 ring-indigo-500/20",
                              badge: "bg-indigo-600 text-white"
                            },
                            {
                              normal: "bg-rose-50/40 dark:bg-rose-950/20 hover:bg-rose-50/90 dark:hover:bg-rose-950/50 border-rose-200 dark:border-rose-800/60 text-rose-950 dark:text-rose-200",
                              selected: "bg-rose-100 dark:bg-rose-900/60 border-rose-500 dark:border-rose-400 text-rose-950 dark:text-rose-100 font-black ring-2 ring-rose-500/20",
                              badge: "bg-rose-500 text-white"
                            },
                            {
                              normal: "bg-teal-50/40 dark:bg-teal-950/20 hover:bg-teal-50/90 dark:hover:bg-teal-950/50 border-teal-200 dark:border-teal-800/60 text-teal-950 dark:text-teal-200",
                              selected: "bg-teal-100 dark:bg-teal-900/60 border-teal-500 dark:border-teal-400 text-teal-950 dark:text-teal-100 font-black ring-2 ring-teal-500/20",
                              badge: "bg-teal-600 text-white"
                            }
                          ];

                          const style = optionStyles[idx % optionStyles.length];
                          let optionClass = style.normal;
                          let badgeClass = `bg-white dark:bg-slate-800 border text-slate-700 dark:text-slate-200 ${idx === 0 ? "border-amber-300 dark:border-amber-700" : idx === 1 ? "border-indigo-300 dark:border-indigo-700" : idx === 2 ? "border-rose-300 dark:border-rose-700" : "border-teal-300 dark:border-teal-700"}`;

                          if (isSelected) {
                            optionClass = style.selected;
                            badgeClass = `${style.badge} border-transparent shadow-xs`;
                          }

                          return (
                            <button
                              key={idx}
                              onClick={(e) => {
                                e.stopPropagation(); // Stop click from propagating and flipping the card!
                                setSelectedAnswerIndex(idx);
                              }}
                              className={`w-full py-3 px-3.5 rounded-xl border text-left text-xs font-semibold transition-all flex items-center gap-3 cursor-pointer ${optionClass}`}
                            >
                              <span className={`w-5.5 h-5.5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 transition-all ${badgeClass}`}>
                                {String.fromCharCode(65 + idx)}
                              </span>
                              <span className="flex-1">{option}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <p className="text-[10px] text-slate-400 dark:text-slate-500 font-black tracking-widest uppercase text-center mt-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                      👉 Click anywhere outside options to flip & reveal answer
                    </p>
                  </div>

                  {/* Back Side: Answer & Explanation */}
                  <div className="absolute inset-0 w-full h-full backface-hidden rotate-y-180 bg-white dark:bg-[#161B22] border border-indigo-100 dark:border-indigo-900/60 rounded-3xl p-6 flex flex-col justify-between shadow-sm overflow-y-auto">
                    <div className="space-y-4">
                      <span className="bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider border border-emerald-100 dark:border-emerald-800 inline-block">
                        Correct Answer Revealed
                      </span>
                      
                      <div className="bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-800 rounded-xl p-3">
                        <p className="text-xs text-emerald-900 dark:text-emerald-200 font-black">
                          Correct Option: {String.fromCharCode(65 + (questions[currentQuestionIndex]?.correctIndex || 0))}. {questions[currentQuestionIndex]?.options[questions[currentQuestionIndex]?.correctIndex]}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <h5 className="text-[10px] text-slate-400 font-black uppercase tracking-wider">Concept Explanation (व्याख्या):</h5>
                        <p className="text-xs text-black dark:text-white font-bold leading-relaxed">
                          {questions[currentQuestionIndex]?.explanation}
                        </p>
                      </div>
                    </div>

                    <p className="text-[10px] text-indigo-500 dark:text-indigo-400 font-black tracking-widest uppercase text-center mt-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                      👉 Click card to view question & selected option again
                    </p>
                  </div>
                </div>
              </div>

              {/* Next Control bar for Flashcard Mode */}
              <div className="flex gap-3 justify-between items-center">
                <button
                  onClick={() => setIsFlipped(!isFlipped)}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-black dark:text-white bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-black uppercase tracking-wide cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Flip Card
                </button>

                <button
                  onClick={handleNextQuestion}
                  style={{
                    backgroundColor: "#ff0000",
                    borderColor: "#800000",
                    borderWidth: "2px",
                    borderStyle: "solid"
                  }}
                  className="hover:bg-red-700 text-white px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wide flex items-center gap-1.5 cursor-pointer shadow-lg shadow-red-100"
                >
                  <span>{currentQuestionIndex === questions.length - 1 ? "Finish Revision Deck" : "Next Card"}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ACTIVE 1-LINE STUDY NOTES SCREEN */}
      {isPlaying && studyMode === "notes" && (
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Action Bar Header */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <span className="bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 text-[9px] rounded-lg font-black uppercase tracking-wider">
                  1-Liner Q&A Deck
                </span>
                <span className="text-[10px] text-slate-500 font-extrabold uppercase">
                  {selectedSubject?.name} &rsaquo; {availableTopics.find(t => t.id === selectedTopicId)?.name}
                </span>
              </div>
              <h3 className="text-black dark:text-white font-black text-sm uppercase tracking-wide">
                Interactive Study Sheet ({generatedNotes.length} Notes)
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  const subName = selectedSubject?.name || "Subject";
                  const topName = availableTopics.find(t => t.id === selectedTopicId)?.name || "Topic";
                  downloadNotesAsPDF(subName, topName, generatedNotes);
                }}
                className="flex-1 sm:flex-none bg-rose-600 hover:bg-rose-500 text-white font-bold py-2 px-3.5 rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs active:scale-95 border border-rose-700/30"
              >
                <FileText className="w-3.5 h-3.5" /> Download PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  const subName = selectedSubject?.name || "Subject";
                  const topName = availableTopics.find(t => t.id === selectedTopicId)?.name || "Topic";
                  downloadNotesAsFile(subName, topName, generatedNotes);
                }}
                className="flex-1 sm:flex-none bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-bold py-2 px-3.5 rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs active:scale-95 border border-slate-200 dark:border-slate-700"
              >
                <Globe className="w-3.5 h-3.5 text-slate-500" /> Download TXT
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setGeneratedNotes([]);
                }}
                style={{
                  backgroundColor: "#ff0000",
                  borderColor: "#800000",
                  borderWidth: "2px",
                  borderStyle: "solid"
                }}
                className="flex-1 sm:flex-none hover:bg-red-700 text-white font-bold py-2 px-3.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95 shadow-lg shadow-red-100"
              >
                Finish Study
              </button>
            </div>
          </div>

          {/* Reference Image Green Border Banner Header */}
          <div className="border-2 border-emerald-600 dark:border-emerald-500 bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm text-center my-2 space-y-2">
            <h2 className="text-emerald-800 dark:text-emerald-400 font-black text-xl sm:text-2xl md:text-3xl tracking-tight">
              {selectedSubject?.name || "Subject"} ({availableTopics.find(t => t.id === selectedTopicId)?.name || "Topic"})
            </h2>
            <h3 className="text-red-600 dark:text-red-400 font-black text-2xl sm:text-3xl md:text-4xl tracking-tight">
              {generatedNotes.length} वन-लाइनर प्रश्न
            </h3>
            <div className="inline-block bg-emerald-100/90 dark:bg-emerald-950/90 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 font-black text-xs sm:text-sm px-4 py-1.5 rounded-full shadow-2xs">
              महत्वपूर्ण प्रश्नोत्तर संग्रह (बड़े अक्षरों में)
            </div>
            {examName && (
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest pt-1">
                {examName} हेतु विशेष अध्ययन सामग्री
              </p>
            )}
          </div>

          {/* List of 1-Line Notes matching image format */}
          <div className="space-y-3.5">
            {generatedNotes.map((note, idx) => {
              const parsed = parseNoteToQA(note, idx, quizLanguage);
              return (
                <div
                  key={idx}
                  className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-l-[5px] border-l-emerald-600 dark:border-l-emerald-500 p-4 sm:p-5 rounded-r-2xl rounded-l-md flex items-start justify-between gap-3 shadow-2xs hover:shadow-md transition-all duration-200"
                >
                  <div className="flex-1 space-y-2">
                    {/* Line 1: Question */}
                    <div className="text-slate-900 dark:text-slate-100 font-bold text-xs sm:text-sm md:text-base leading-snug">
                      <span className="font-extrabold text-slate-900 dark:text-slate-100 mr-2">{parsed.qLabel}</span>
                      <span>{parsed.question}</span>
                    </div>

                    {/* Line 2: Answer in RED */}
                    <div className="text-red-600 dark:text-red-400 font-extrabold text-xs sm:text-sm md:text-base leading-snug pt-0.5">
                      <span className="font-black text-red-700 dark:text-red-400 mr-2">{parsed.aLabel}</span>
                      <span className="font-bold text-red-600 dark:text-red-400">{parsed.answer}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(`${parsed.qLabel} ${parsed.question}\n${parsed.aLabel} ${parsed.answer}`);
                      alert("Copied 1-liner Q&A to clipboard!");
                    }}
                    className="opacity-0 group-hover:opacity-100 p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 rounded-lg transition-all cursor-pointer shrink-0 self-start mt-0.5"
                    title="Copy 1-liner note"
                  >
                    <CheckSquare className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>

            {/* Bottom Download Banner */}
            <div className="bg-amber-50 border border-amber-200/50 rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-center gap-4 mt-6">
              <div className="text-center sm:text-left">
                <h4 className="text-amber-900 font-black text-xs uppercase tracking-wider">Study Notes Prepared!</h4>
                <p className="text-[11px] text-amber-700 font-semibold mt-0.5">
                  Download this offline-friendly summary cheat-sheet to study anytime, anywhere!
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const subName = selectedSubject?.name || "Subject";
                    const topName = availableTopics.find(t => t.id === selectedTopicId)?.name || "Topic";
                    downloadNotesAsPDF(subName, topName, generatedNotes);
                  }}
                  className="flex-1 sm:flex-none bg-rose-600 hover:bg-rose-500 text-white font-black py-2.5 px-5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-xs active:scale-95 cursor-pointer shrink-0"
                >
                  <FileText className="w-4 h-4" /> Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const subName = selectedSubject?.name || "Subject";
                    const topName = availableTopics.find(t => t.id === selectedTopicId)?.name || "Topic";
                    downloadNotesAsFile(subName, topName, generatedNotes);
                  }}
                  className="flex-1 sm:flex-none bg-amber-600 hover:bg-amber-500 text-white font-black py-2.5 px-5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-xs active:scale-95 cursor-pointer shrink-0"
                >
                  <Globe className="w-4 h-4" /> Download TXT
                </button>
              </div>
            </div>
        </div>
      )}

      {/* 3. QUIZ COMPLETED / SUMMARY SCREEN */}
      {quizFinished && (
        <div className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 text-center max-w-2xl mx-auto space-y-6">
          <div className="w-14 h-14 bg-indigo-50 dark:bg-indigo-950/50 rounded-2xl flex items-center justify-center text-indigo-600 dark:text-indigo-400 mx-auto border border-indigo-100 dark:border-indigo-800 shadow-xs">
            <Trophy className="w-7 h-7" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-black dark:text-white font-black text-base md:text-lg uppercase tracking-wider">Session Accomplished!</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-bold">
              Excellent preparation. Here is your scorecard summary:
            </p>
          </div>

          {/* MCQ score stats */}
          {studyMode === "quiz" ? (
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-4 inline-block mx-auto min-w-[220px]">
              <p className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-black tracking-wider mb-1">Mock Exam Score</p>
              <h4 className="text-black dark:text-white text-2xl font-black">
                {calculateScore()} <span className="text-slate-400 dark:text-slate-500 text-sm">/ {questions.length}</span>
              </h4>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden mt-3 max-w-[160px] mx-auto">
                <div
                  className="h-full bg-emerald-500 rounded-full"
                  style={{ width: `${(calculateScore() / questions.length) * 100}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-4 inline-block mx-auto min-w-[220px]">
              <p className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-black tracking-wider mb-1">Study Campaign</p>
              <h4 className="text-emerald-700 dark:text-emerald-400 text-sm font-black uppercase">
                100% Cards Reviewed
              </h4>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold mt-1">Ready for an evaluation test?</p>
            </div>
          )}

          {/* Solved Question Reviews listing */}
          <div className="text-left space-y-4 max-h-[500px] overflow-y-auto bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
            <h5 className="text-black dark:text-white font-black text-xs uppercase tracking-wide border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center gap-2 sticky top-0 bg-slate-50 dark:bg-slate-900 z-10">
              <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" /> Topic Review (Detailed Answers)
            </h5>
            {questions.map((q, idx) => {
              const uAns = userAnswers[idx];
              const isCorrect = uAns === q.correctIndex;

              return (
                <div key={`rev-${idx}`} className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-2xs">
                  <div className="flex justify-between items-start gap-2.5">
                    <h5 className="text-black dark:text-white font-black text-xs md:text-sm leading-relaxed flex-1">
                      <span className="text-indigo-600 dark:text-indigo-400 font-extrabold mr-1">Q{idx + 1}.</span> {q.questionText}
                    </h5>
                    {studyMode === "quiz" && (
                      <span className={`text-[10px] uppercase font-black px-2.5 py-1 rounded-lg border shrink-0 ${
                        isCorrect 
                          ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800" 
                          : uAns === -1 
                            ? "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700"
                            : "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                      }`}>
                        {isCorrect ? "✓ Correct" : uAns === -1 ? "⏱ Timeout" : "✗ Incorrect"}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((option, oIdx) => {
                      const isUserChoice = uAns === oIdx;
                      const isCorrectChoice = q.correctIndex === oIdx;

                      let optionClass = "bg-slate-50/50 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-300";
                      let badgeBg = "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400";
                      
                      if (studyMode === "quiz") {
                        if (isCorrectChoice) {
                          optionClass = "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-950 dark:text-emerald-200 font-bold";
                          badgeBg = "bg-emerald-600 text-white";
                        } else if (isUserChoice) {
                          optionClass = "bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-700 text-rose-950 dark:text-rose-200 font-bold";
                          badgeBg = "bg-rose-600 text-white";
                        }
                      } else {
                        // For flashcards just highlight correct
                        if (isCorrectChoice) {
                          optionClass = "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-950 dark:text-emerald-200 font-bold";
                          badgeBg = "bg-emerald-600 text-white";
                        } else if (isUserChoice) {
                          optionClass = "bg-slate-100 dark:bg-slate-800 border-slate-400 dark:border-slate-600 text-slate-900 dark:text-slate-100 font-bold";
                          badgeBg = "bg-slate-500 text-white";
                        }
                      }

                      return (
                        <div
                          key={oIdx}
                          className={`py-2 px-3 rounded-xl border text-xs flex items-center gap-2 ${optionClass}`}
                        >
                          <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${badgeBg}`}>
                            {String.fromCharCode(65 + oIdx)}
                          </span>
                          <span className="flex-1 leading-tight">{option}</span>
                        </div>
                      );
                    })}
                  </div>

                  {q.explanation && (
                    <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3 rounded-xl space-y-0.5">
                      <span className="text-indigo-600 dark:text-indigo-400 text-[9px] uppercase font-black tracking-wider block">
                        Concept Explanation:
                      </span>
                      <p className="text-slate-700 dark:text-slate-300 font-bold text-xs leading-relaxed">
                        {q.explanation}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <button
            onClick={() => {
              setIsPlaying(false);
              setQuizFinished(false);
              setQuestions([]);
            }}
            style={{
              backgroundColor: "#ff0000",
              borderColor: "#800000",
              borderWidth: "2px",
              borderStyle: "solid"
            }}
            className="w-full hover:bg-red-700 text-white py-3.5 px-5 rounded-xl font-black text-xs uppercase tracking-wide transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-red-100"
          >
            <RotateCcw className="w-4 h-4" /> Back to Configurator
          </button>
        </div>
      )}

      {/* 4. SOLVED HISTORY PANEL */}
      {!isPlaying && (
        <div className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-black dark:text-white text-xs font-black uppercase tracking-wider flex items-center gap-2">
              <History className="text-slate-500 dark:text-slate-400 w-4.5 h-4.5" /> Study Performance History
            </h3>
            {solvedSessions.length > 0 && (
              <button
                onClick={handleClearHistory}
                className="text-rose-600 dark:text-rose-400 hover:text-rose-700 bg-rose-50 dark:bg-rose-950/40 border border-rose-200/50 dark:border-rose-800/50 py-1.5 px-3 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer transition-all"
              >
                Clear History
              </button>
            )}
          </div>

          {solvedSessions.length === 0 ? (
            <div className="text-center py-10 text-slate-400 dark:text-slate-500 text-xs font-bold space-y-2">
              <Calendar className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
              <p>No solved mock sessions on record yet. Run tests to evaluate!</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[360px] overflow-y-auto">
              {solvedSessions.map((session) => {
                const isNotesSession = session.notes && session.notes.length > 0;
                
                if (isNotesSession) {
                  const notesCount = session.notes?.length || 0;
                  return (
                    <div
                      key={session.id}
                      onClick={() => setViewingHistorySession(session)}
                      className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-all cursor-pointer group"
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-black py-1 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" /> {session.date}
                          </span>
                          <span className="bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 text-[10px] font-black py-1 px-2.5 rounded-lg border border-amber-200 dark:border-amber-800 uppercase">
                            1-Line Notes
                          </span>
                          <span className="bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[10px] font-black py-1 px-2.5 rounded-lg border border-indigo-100 dark:border-indigo-800">
                            {session.examName}
                          </span>
                        </div>
                        <h4 className="text-black dark:text-white font-black text-xs leading-snug truncate mt-1 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                          {session.subject} &rsaquo; {session.topic}
                        </h4>
                      </div>

                      <div className="flex items-center gap-4 self-stretch md:self-auto justify-between border-t border-slate-200 dark:border-slate-800 md:border-0 pt-2 md:pt-0 shrink-0">
                        <div className="text-right">
                          <p className="text-[9px] text-slate-500 dark:text-slate-400 font-black uppercase tracking-wider">Total Notes</p>
                          <h4 className="text-amber-700 dark:text-amber-400 text-xs font-black">
                            {notesCount} Notes
                          </h4>
                        </div>
                        <div className="bg-white dark:bg-slate-800 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-center shrink-0 min-w-[60px]">
                          <span className="text-xs font-black text-amber-600 dark:text-amber-400">
                            Saved
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteSession(session.id, e)}
                          className="text-slate-400 hover:text-rose-600 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700 hover:border-rose-200 p-2 rounded-xl transition-all cursor-pointer shrink-0 animate-none"
                          title="Delete study session"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                }

                const totalQ = session.questions.length;
                const correctCount = session.questions.filter((q) => q.userAnswerIndex === q.correctIndex).length;
                const scorePercent = totalQ > 0 ? Math.round((correctCount / totalQ) * 100) : 0;

                return (
                  <div
                    key={session.id}
                    onClick={() => setViewingHistorySession(session)}
                    className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-all cursor-pointer group"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-black py-1 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" /> {session.date}
                        </span>
                        <span className="bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-black py-1 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700">
                          {session.language}
                        </span>
                        <span className={`text-[10px] font-black py-1 px-2.5 rounded-lg border uppercase ${
                          session.mode === "flashcard" 
                            ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800" 
                            : "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-100 dark:border-indigo-800"
                        }`}>
                          {session.mode === "flashcard" ? "Flip Card" : "MCQ Test"}
                        </span>
                        <span className="bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[10px] font-black py-1 px-2.5 rounded-lg border border-indigo-100/40 dark:border-indigo-800/40">
                          {session.examName}
                        </span>
                      </div>
                      <h4 className="text-black dark:text-white font-black text-xs leading-snug truncate mt-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                        {session.subject} &rsaquo; {session.topic}
                      </h4>
                    </div>

                    <div className="flex items-center gap-4 self-stretch md:self-auto justify-between border-t border-slate-200 dark:border-slate-800 md:border-0 pt-2 md:pt-0 shrink-0">
                      <div className="text-right">
                        <p className="text-[9px] text-slate-500 dark:text-slate-400 font-black uppercase tracking-wider">Score</p>
                        <h4 className="text-black dark:text-white text-xs font-black">
                          {correctCount} <span className="text-slate-400 dark:text-slate-500">/ {totalQ}</span>
                        </h4>
                      </div>
                      <div className="bg-white dark:bg-slate-800 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-center shrink-0 min-w-[60px]">
                        <span className={`text-xs font-black ${scorePercent >= 70 ? "text-emerald-700 dark:text-emerald-400" : scorePercent >= 40 ? "text-amber-700 dark:text-amber-400" : "text-rose-700 dark:text-rose-400"}`}>
                          {scorePercent}%
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteSession(session.id, e)}
                        className="text-slate-400 hover:text-rose-600 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700 hover:border-rose-200 p-2 rounded-xl transition-all cursor-pointer shrink-0"
                        title="Delete study session"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Beautiful Custom Study History Details Modal (Iframe-Safe) */}
      <AnimatePresence>
        {viewingHistorySession && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-[9999] flex items-center justify-center p-4"
            onClick={() => setViewingHistorySession(null)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              transition={{ type: "spring", duration: 0.35 }}
              className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="border-b border-slate-100 dark:border-slate-800 p-5 flex justify-between items-center bg-white dark:bg-[#161B22] shrink-0">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className={`text-[10px] font-black py-0.5 px-2 rounded-md border ${
                      viewingHistorySession.notes && viewingHistorySession.notes.length > 0
                        ? "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                        : viewingHistorySession.mode === "flashcard"
                          ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                          : "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-100 dark:border-indigo-800"
                    }`}>
                      {viewingHistorySession.notes && viewingHistorySession.notes.length > 0
                        ? "1-Line Notes"
                        : viewingHistorySession.mode === "flashcard"
                          ? "Flip Card"
                          : "MCQ Test"}
                    </span>
                    <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-black py-0.5 px-2 rounded-md border border-slate-200 dark:border-slate-700">
                      {viewingHistorySession.language}
                    </span>
                    <span className="bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[10px] font-black py-0.5 px-2 rounded-md border border-indigo-100/30 dark:border-indigo-800/30">
                      {viewingHistorySession.examName}
                    </span>
                    <span className="text-slate-400 dark:text-slate-500 text-[10px] font-bold">
                      {viewingHistorySession.date}
                    </span>
                  </div>
                  <h3 className="text-black dark:text-white font-black text-sm md:text-base leading-tight truncate">
                    {viewingHistorySession.subject} &rsaquo; {viewingHistorySession.topic}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingHistorySession(null)}
                  className="p-2 text-slate-400 hover:text-black dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer transition-all shrink-0 ml-4"
                  title="Close Details"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Questions list or Notes list depending on session type */}
              <div className="overflow-y-auto p-5 space-y-4 flex-1 bg-slate-50 dark:bg-slate-900">
                {viewingHistorySession.notes && viewingHistorySession.notes.length > 0 ? (
                  /* RENDERING HISTORIC STUDY NOTES LIST */
                  <div className="space-y-3.5">
                    <div className="flex justify-between items-center bg-amber-50/50 dark:bg-amber-950/30 border border-amber-200/40 dark:border-amber-800/40 p-4 rounded-2xl mb-2">
                      <span className="text-[11px] text-amber-800 dark:text-amber-300 font-bold">
                        Study notes record containing {viewingHistorySession.notes.length} key points.
                      </span>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            downloadNotesAsPDF(
                              viewingHistorySession.subject,
                              viewingHistorySession.topic,
                              viewingHistorySession.notes || []
                            );
                          }}
                          className="bg-rose-600 hover:bg-rose-500 text-white font-bold py-1.5 px-3 rounded-lg text-[10px] flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95 shrink-0"
                        >
                          <FileText className="w-3.5 h-3.5" /> Download PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            downloadNotesAsFile(
                              viewingHistorySession.subject,
                              viewingHistorySession.topic,
                              viewingHistorySession.notes || []
                            );
                          }}
                          className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold py-1.5 px-3 rounded-lg text-[10px] flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95 shrink-0"
                        >
                          <Globe className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" /> Download TXT
                        </button>
                      </div>
                    </div>

                    {viewingHistorySession.notes.map((note, idx) => {
                      const parsed = parseNoteToQA(note, idx, viewingHistorySession.language);
                      return (
                        <div
                          key={idx}
                          className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 border-l-[5px] border-l-emerald-600 dark:border-l-emerald-500 p-4 rounded-r-2xl rounded-l-md flex items-start justify-between gap-3 shadow-2xs hover:shadow-xs transition-all duration-200"
                        >
                          <div className="flex-1 space-y-1.5">
                            {/* Line 1: Question */}
                            <div className="text-slate-900 dark:text-slate-100 font-bold text-xs md:text-sm leading-snug">
                              <span className="font-extrabold text-slate-900 dark:text-slate-100 mr-2">{parsed.qLabel}</span>
                              <span>{parsed.question}</span>
                            </div>

                            {/* Line 2: Answer in RED */}
                            <div className="text-red-600 dark:text-red-400 font-extrabold text-xs md:text-sm leading-snug pt-0.5">
                              <span className="font-black text-red-700 dark:text-red-400 mr-2">{parsed.aLabel}</span>
                              <span className="font-bold text-red-600 dark:text-red-400">{parsed.answer}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* RENDERING HISTORIC QUESTIONS LIST */
                  viewingHistorySession.questions.map((q, idx) => {
                    const uAns = q.userAnswerIndex;
                    const isCorrect = uAns === q.correctIndex;

                    return (
                      <div key={idx} className="bg-white dark:bg-[#161B22] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 md:p-5 space-y-4 shadow-2xs">
                        <div className="flex justify-between items-start gap-3">
                          <h5 className="text-black dark:text-white font-black text-xs md:text-sm leading-relaxed flex-1">
                            <span className="text-indigo-600 dark:text-indigo-400 font-extrabold mr-1.5">Q{idx + 1}.</span> {q.questionText}
                          </h5>
                          <span className={`text-[10px] uppercase font-black px-2.5 py-1 rounded-lg border shrink-0 ${
                            isCorrect 
                              ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800" 
                              : uAns === -1 
                                ? "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700"
                                : "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                          }`}>
                            {isCorrect ? "Correct" : uAns === -1 ? "Timeout" : "Incorrect"}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {q.options.map((option, oIdx) => {
                            const isUserChoice = uAns === oIdx;
                            const isCorrectChoice = q.correctIndex === oIdx;

                            let optionClass = "bg-slate-50/50 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-300";
                            if (isCorrectChoice) {
                              optionClass = "bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 font-bold";
                            } else if (isUserChoice) {
                              optionClass = "bg-rose-50/80 dark:bg-rose-950/50 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200 font-bold";
                            }

                            return (
                              <div
                                key={oIdx}
                                className={`py-2.5 px-3 rounded-xl border text-xs flex items-center gap-2.5 ${optionClass}`}
                              >
                                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                                  isCorrectChoice 
                                    ? "bg-emerald-600 text-white" 
                                    : isUserChoice 
                                      ? "bg-rose-600 text-white" 
                                      : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
                                }`}>
                                  {String.fromCharCode(65 + oIdx)}
                                </span>
                                <span className="flex-1 leading-normal">{option}</span>
                              </div>
                            );
                          })}
                        </div>

                        {q.explanation && (
                          <div className="bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3.5 rounded-xl space-y-1">
                            <span className="text-indigo-600 dark:text-indigo-400 text-[9px] uppercase font-black tracking-wider block">
                              Concept Explanation
                            </span>
                            <p className="text-slate-700 dark:text-slate-300 font-bold text-xs leading-relaxed">
                              {q.explanation}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer */}
              <div className="border-t border-slate-100 dark:border-slate-800 p-4 bg-white dark:bg-[#161B22] flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setViewingHistorySession(null)}
                  className="bg-black dark:bg-slate-800 hover:bg-slate-900 dark:hover:bg-slate-700 text-white py-2.5 px-6 rounded-xl font-bold text-xs uppercase tracking-wider transition-all active:scale-95 cursor-pointer shadow-sm"
                >
                  Close Details
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Generated History Calendar Modal */}
      {showGeneratedCalendar && (
        <GeneratedHistoryCalendar
          solvedSessions={solvedSessions}
          onClose={() => setShowGeneratedCalendar(false)}
        />
      )}
    </div>
  );
};
