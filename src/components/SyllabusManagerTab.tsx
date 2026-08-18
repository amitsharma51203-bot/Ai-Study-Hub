import React, { useState } from "react";
import { Subject, Topic, Subtopic } from "../types";
import { Plus, Edit2, Trash2, ChevronDown, ChevronUp, FolderPlus, FilePlus, Sparkles, CheckSquare, Square, Download, Loader2, Eye, EyeOff, Layers, ChevronRight } from "lucide-react";
import html2pdf from "html2pdf.js";
import { indianLanguages } from "../data";
import { CustomColorPicker } from "./CustomColorPicker";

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

function hexToRgba(hexColor?: string, opacity: number = 0.15) {
  if (!hexColor) return `rgba(99, 102, 241, ${opacity})`;
  const hex = hexColor.replace("#", "");
  if (hex.length === 6) {
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  }
  return `rgba(99, 102, 241, ${opacity})`;
}

const DUAL_COLOR_PRESETS = [
  { primary: "#6366f1", secondary: "#06b6d4", glow: "#38bdf8", name: "Electric Indigo & Cyan" },
  { primary: "#ec4899", secondary: "#8b5cf6", glow: "#d946ef", name: "Neon Rose & Violet" },
  { primary: "#10b981", secondary: "#3b82f6", glow: "#2dd4bf", name: "Emerald & Azure" },
  { primary: "#f59e0b", secondary: "#ef4444", glow: "#fb923c", name: "Amber & Crimson" },
  { primary: "#8b5cf6", secondary: "#f43f5e", glow: "#e879f9", name: "Purple & Coral" },
  { primary: "#06b6d4", secondary: "#10b981", glow: "#34d399", name: "Cyan & Mint" },
];

function getSubjectDualTheme(color?: string, index: number = 0) {
  const preset = DUAL_COLOR_PRESETS[index % DUAL_COLOR_PRESETS.length];
  const primary = color || preset.primary;
  const matched = DUAL_COLOR_PRESETS.find((p) => p.primary.toLowerCase() === primary.toLowerCase());
  const secondary = matched ? matched.secondary : preset.secondary;
  const glow = matched ? matched.glow : preset.glow;

  return {
    primary,
    secondary,
    glow,
    gradient: `linear-gradient(135deg, ${primary}, ${secondary})`,
    hGradient: `linear-gradient(90deg, ${primary}, ${secondary})`,
    headerBg: `linear-gradient(135deg, ${hexToRgba(primary, 0.16)} 0%, ${hexToRgba(secondary, 0.12)} 100%)`,
    cardBg: `radial-gradient(circle at 5% 10%, ${hexToRgba(primary, 0.16)} 0%, transparent 50%), radial-gradient(circle at 95% 90%, ${hexToRgba(secondary, 0.14)} 0%, transparent 50%)`,
    pillBg: `linear-gradient(135deg, ${hexToRgba(primary, 0.24)}, ${hexToRgba(secondary, 0.20)})`,
  };
}

interface SyllabusManagerTabProps {
  subjects: Subject[];
  setSubjects: React.Dispatch<React.SetStateAction<Subject[]>>;
}

export const SyllabusManagerTab: React.FC<SyllabusManagerTabProps> = ({ subjects, setSubjects }) => {
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectColor, setNewSubjectColor] = useState("#6366f1");
  const [expandedSubjectId, setExpandedSubjectId] = useState<string | null>("sub-1");

  // Track collapsed subtopics for topics (key = topic.id, true = collapsed/hidden, false = shown)
  const [collapsedTopics, setCollapsedTopics] = useState<Record<string, boolean>>({});

  // AI Syllabus State
  const [activeAddMode, setActiveAddMode] = useState<"manual" | "ai">("manual");
  const [aiSubjectName, setAiSubjectName] = useState("");
  const [aiExamName, setAiExamName] = useState("");
  const [aiLanguage, setAiLanguage] = useState("Indian English");
  const [isGeneratingSyllabus, setIsGeneratingSyllabus] = useState(false);

  // Delete confirmation states
  const [deletingSubjectId, setDeletingSubjectId] = useState<string | null>(null);
  const [deletingTopicId, setDeletingTopicId] = useState<{ subId: string; topId: string } | null>(null);
  const [deletingSubtopicId, setDeletingSubtopicId] = useState<{ subId: string; topId: string; subtopId: string } | null>(null);

  // State for add modals / inline fields
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editSubjectName, setEditSubjectName] = useState("");
  const [editSubjectColor, setEditSubjectColor] = useState("");

  const [activeTopicInputId, setActiveTopicInputId] = useState<string | null>(null);
  const [newTopicName, setNewTopicName] = useState("");

  const [editingTopicId, setEditingTopicId] = useState<{ subId: string; topId: string } | null>(null);
  const [editTopicName, setEditTopicName] = useState("");

  const [activeSubtopicInputId, setActiveSubtopicInputId] = useState<{ subId: string; topId: string } | null>(null);
  const [newSubtopicName, setNewSubtopicName] = useState("");

  const [editingSubtopicId, setEditingSubtopicId] = useState<{ subId: string; topId: string; subtopId: string } | null>(null);
  const [editSubtopicName, setEditSubtopicName] = useState("");

  const colorsList = ["#6366f1", "#ec4899", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#14b8a6", "#84cc16", "#f43f5e", "#06b6d4"];

  // Subject Actions
  const handleAddSubject = () => {
    if (!newSubjectName.trim()) return;
    const newSub: Subject = {
      id: `sub-${Date.now()}`,
      name: newSubjectName,
      color: newSubjectColor,
      topics: []
    };
    setSubjects([...subjects, newSub]);
    setNewSubjectName("");
    setExpandedSubjectId(newSub.id);
  };

  const handleUpdateSubject = (id: string) => {
    if (!editSubjectName.trim()) return;
    setSubjects(
      subjects.map((s) => (s.id === id ? { ...s, name: editSubjectName, color: editSubjectColor } : s))
    );
    setEditingSubjectId(null);
  };

  const handleDeleteSubject = (id: string) => {
    setSubjects(subjects.filter((s) => s.id !== id));
  };

  // Topic Actions
  const handleAddTopic = (subId: string) => {
    if (!newTopicName.trim()) return;
    setSubjects(
      subjects.map((s) => {
        if (s.id !== subId) return s;
        return {
          ...s,
          topics: [
            ...s.topics,
            { id: `top-${Date.now()}`, name: newTopicName, completed: false, subtopics: [] }
          ]
        };
      })
    );
    setNewTopicName("");
    setActiveTopicInputId(null);
  };

  const handleUpdateTopic = (subId: string, topId: string) => {
    if (!editTopicName.trim()) return;
    setSubjects(
      subjects.map((s) => {
        if (s.id !== subId) return s;
        return {
          ...s,
          topics: s.topics.map((t) => (t.id === topId ? { ...t, name: editTopicName } : t))
        };
      })
    );
    setEditingTopicId(null);
  };

  const handleDeleteTopic = (subId: string, topId: string) => {
    setSubjects(
      subjects.map((s) => {
        if (s.id !== subId) return s;
        return {
          ...s,
          topics: s.topics.filter((t) => t.id !== topId)
        };
      })
    );
  };

  const handleToggleTopic = (subId: string, topId: string) => {
    setSubjects(
      subjects.map((s) => {
        if (s.id !== subId) return s;
        return {
          ...s,
          topics: s.topics.map((t) => {
            if (t.id !== topId) return t;
            const newCompleted = !t.completed;
            // Also mark all subtopics completed/incomplete based on topic status
            const updatedSubtopics = t.subtopics.map((st) => ({ ...st, completed: newCompleted }));
            return { ...t, completed: newCompleted, subtopics: updatedSubtopics };
          })
        };
      })
    );
  };

  // Subtopic Actions
  const handleAddSubtopic = (subId: string, topId: string) => {
    if (!newSubtopicName.trim()) return;
    setSubjects(
      subjects.map((s) => {
        if (s.id !== subId) return s;
        return {
          ...s,
          topics: s.topics.map((t) => {
            if (t.id !== topId) return t;
            return {
              ...t,
              subtopics: [
                ...t.subtopics,
                { id: `subtop-${Date.now()}`, name: newSubtopicName, completed: false }
              ]
            };
          })
        };
      })
    );
    setNewSubtopicName("");
    setActiveSubtopicInputId(null);
  };

  const handleUpdateSubtopic = (subId: string, topId: string, subtopId: string) => {
    if (!editSubtopicName.trim()) return;
    setSubjects(
      subjects.map((s) => {
        if (s.id !== subId) return s;
        return {
          ...s,
          topics: s.topics.map((t) => {
            if (t.id !== topId) return t;
            return {
              ...t,
              subtopics: t.subtopics.map((st) => (st.id === subtopId ? { ...st, name: editSubtopicName } : st))
            };
          })
        };
      })
    );
    setEditingSubtopicId(null);
  };

  const handleDeleteSubtopic = (subId: string, topId: string, subtopId: string) => {
    setSubjects(
      subjects.map((s) => {
        if (s.id !== subId) return s;
        return {
          ...s,
          topics: s.topics.map((t) => {
            if (t.id !== topId) return t;
            return {
              ...t,
              subtopics: t.subtopics.filter((st) => st.id !== subtopId)
            };
          })
        };
      })
    );
  };

  const handleToggleSubtopic = (subId: string, topId: string, subtopId: string) => {
    setSubjects(
      subjects.map((s) => {
        if (s.id !== subId) return s;
        return {
          ...s,
          topics: s.topics.map((t) => {
            if (t.id !== topId) return t;
            const updatedSubtopics = t.subtopics.map((st) =>
              st.id === subtopId ? { ...st, completed: !st.completed } : st
            );
            // Auto-calculate topic completion status based on subtopics
            const allSubtopicsDone = updatedSubtopics.every((st) => st.completed);
            const anySubtopicDone = updatedSubtopics.some((st) => st.completed);
            return {
              ...t,
              completed: updatedSubtopics.length > 0 ? allSubtopicsDone : t.completed,
              subtopics: updatedSubtopics
            };
          })
        };
      })
    );
  };

  // Helper stats
  const getSubjectProgress = (subject: Subject) => {
    if (subject.topics.length === 0) return { total: 0, completed: 0, percentage: 0 };
    const total = subject.topics.length;
    const completed = subject.topics.filter((t) => t.completed).length;
    const percentage = Math.round((completed / total) * 100);
    return { total, completed, percentage };
  };

  // Subtopics Hide / Show Toggles
  const toggleTopicSubtopics = (topicId: string) => {
    setCollapsedTopics((prev) => ({
      ...prev,
      [topicId]: !prev[topicId]
    }));
  };

  const handleExpandAllSubtopics = (subject: Subject) => {
    const updated = { ...collapsedTopics };
    subject.topics.forEach((t) => {
      updated[t.id] = false;
    });
    setCollapsedTopics(updated);
  };

  const handleCollapseAllSubtopics = (subject: Subject) => {
    const updated = { ...collapsedTopics };
    subject.topics.forEach((t) => {
      updated[t.id] = true;
    });
    setCollapsedTopics(updated);
  };

  // AI Syllabus Generation
  const handleGenerateAISyllabus = async () => {
    if (!aiSubjectName.trim()) return;
    setIsGeneratingSyllabus(true);
    try {
      const res = await fetch("/api/generate-syllabus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: aiSubjectName,
          examName: aiExamName,
          language: aiLanguage
        })
      });
      const data = await res.json();
      
      if (data && data.topics) {
        const newSub: Subject = {
          id: `sub-${Date.now()}`,
          name: data.name || aiSubjectName,
          color: colorsList[Math.floor(Math.random() * colorsList.length)],
          topics: data.topics.map((t: any, tIdx: number) => ({
            id: `top-${Date.now()}-${tIdx}`,
            name: t.name,
            completed: false,
            subtopics: (t.subtopics || []).map((stName: string, stIdx: number) => ({
              id: `subtop-${Date.now()}-${tIdx}-${stIdx}`,
              name: stName,
              completed: false
            }))
          }))
        };
        setSubjects([...subjects, newSub]);
        setAiSubjectName("");
        setAiExamName("");
        setExpandedSubjectId(newSub.id);
        setActiveAddMode("manual");
      }
    } catch (err) {
      console.error("AI Syllabus Generation failed", err);
    } finally {
      setIsGeneratingSyllabus(false);
    }
  };

  // Syllabus PDF Downloader helper
  const handleDownloadSyllabus = async (subject: Subject) => {
    const element = document.createElement("div");
    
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
    element.style.padding = "30px";
    element.style.color = "#0f172a";
    element.style.backgroundColor = "#ffffff";
    element.style.fontFamily = "sans-serif";
    wrapper.appendChild(element);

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
      <div style="border-bottom: 3px solid ${subject.color}; padding-bottom: 12px; margin-bottom: 25px;">
        <h1 style="font-size: 26px; color: ${subject.color}; text-transform: uppercase; margin: 0 0 5px 0; font-weight: 800; letter-spacing: 0.5px;">${subject.name}</h1>
        <p style="font-size: 13px; color: #64748b; margin: 0; font-weight: 500;">Academic Syllabus Roadmap &amp; Checklist</p>
      </div>
      ${subject.topics.map((t, idx) => `
        <div style="margin-bottom: 20px; border: 1px solid #e2e8f0; border-radius: 12px; padding: 15px; background-color: #f8fafc; page-break-inside: avoid; break-inside: avoid;">
          <h2 style="font-size: 16px; color: #1e293b; margin: 0 0 10px 0; font-weight: 700; display: flex; align-items: center; justify-content: space-between;">
            <span>${idx + 1}. ${t.name}</span>
            <span style="font-size: 12px; font-weight: bold; color: ${t.completed ? "#16a34a" : "#64748b"};">
              ${t.completed ? "✓ Completed" : "○ In Progress"}
            </span>
          </h2>
          ${t.subtopics.length > 0 ? `
            <div style="margin-top: 8px; border-t: 1px solid #cbd5e1; padding-top: 8px;">
              ${t.subtopics.map(st => `
                <div style="display: flex; align-items: center; margin-bottom: 6px; font-size: 13px; color: #475569;">
                  <span style="color: ${st.completed ? "#16a34a" : "#cbd5e1"}; margin-right: 8px; font-weight: bold;">
                    ${st.completed ? "■" : "□"}
                  </span>
                  <span style="${st.completed ? "text-decoration: line-through; color: #94a3b8;" : ""}">${st.name}</span>
                </div>
              `).join("")}
            </div>
          ` : `<p style="font-size: 12px; color: #94a3b8; font-style: italic; margin: 5px 0 0 0;">No subtopics added</p>`}
        </div>
      `).join("")}
      <footer style="margin-top: 30px; border-top: 1px solid #e2e8f0; padding-top: 10px; font-size: 10px; color: #94a3b8; text-align: center;">
        Generated via AI Study Hub Syllabus Assistant &bull; Offline Secure Storage
      </footer>
    `;
    const opt: any = {
      margin: 0.5,
      filename: `${subject.name.replace(/\s+/g, "_")}_Syllabus.pdf`,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, logging: false, width: 750, windowWidth: 750 },
      jsPDF: { unit: "in", format: "letter", orientation: "portrait" },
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
        console.error("PDF download failed", err);
        document.body.removeChild(wrapper);
      });
  };

  return (
    <div className="space-y-6">
      {/* Manual / AI Add Subject Tabs */}
      <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex justify-between items-center border-b border-slate-800 pb-3">
          <h3 className="text-white text-xs font-bold uppercase tracking-widest flex items-center gap-2">
            <FolderPlus className="text-indigo-400 w-5 h-5" /> Subject Manager
          </h3>
          <div className="flex gap-1 bg-[#0A0C10] p-1 rounded-xl border border-slate-800 shrink-0">
            <button
              onClick={() => setActiveAddMode("manual")}
              className={`text-[10px] uppercase font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeAddMode === "manual" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Manual Add
            </button>
            <button
              onClick={() => setActiveAddMode("ai")}
              className={`text-[10px] uppercase font-bold px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                activeAddMode === "ai" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" /> Generate with AI
            </button>
          </div>
        </div>

        {activeAddMode === "manual" ? (
          <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center">
            <div className="flex-1">
              <input
                type="text"
                placeholder="e.g., Mathematics, Quantum Physics, History..."
                className="w-full bg-[#0A0C10] text-white rounded-xl py-3 px-4 outline-none border border-slate-800 focus:border-indigo-500 placeholder:text-slate-500 font-medium text-sm transition-all"
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAddSubject();
                }}
              />
            </div>
            
            {/* Color Picker Grid */}
            <div className="flex items-center gap-2 bg-[#0A0C10] p-2 rounded-xl border border-slate-800">
              <span className="text-[10px] text-slate-500 px-2 uppercase font-bold tracking-wider">Color:</span>
              <CustomColorPicker color={newSubjectColor} onChange={setNewSubjectColor} />
            </div>

            <button
              onClick={handleAddSubject}
              className="bg-indigo-600 hover:bg-indigo-500 text-white py-3 px-6 rounded-xl font-bold text-sm transition-all shadow-md active:scale-98 flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Subject
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Subject Name</label>
                <input
                  type="text"
                  placeholder="e.g., Quantum Computing, Organic Chemistry..."
                  className="w-full bg-[#0A0C10] text-white rounded-xl py-3 px-4 outline-none border border-slate-800 focus:border-indigo-500 placeholder:text-slate-500 font-medium text-sm transition-all"
                  value={aiSubjectName}
                  onChange={(e) => setAiSubjectName(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Exam Name (Target)</label>
                <input
                  type="text"
                  placeholder="e.g., JEE Advanced, UPSC Civil Services, NEET..."
                  className="w-full bg-[#0A0C10] text-white rounded-xl py-3 px-4 outline-none border border-slate-800 focus:border-indigo-500 placeholder:text-slate-500 font-medium text-sm transition-all"
                  value={aiExamName}
                  onChange={(e) => setAiExamName(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Language (भाषा)</label>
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
                  const langColor = getLangColor(aiLanguage);
                  return (
                    <select
                      style={{
                        borderColor: langColor,
                        boxShadow: `0 0 10px ${langColor}15`,
                        color: langColor,
                        fontWeight: "bold"
                      }}
                      className="w-full bg-[#0A0C10] rounded-xl py-3 px-4 outline-none border font-medium text-sm transition-all cursor-pointer"
                      value={aiLanguage}
                      onChange={(e) => setAiLanguage(e.target.value)}
                    >
                      {indianLanguages.map((lang) => (
                        <option key={lang} value={lang} style={{ color: getLangColor(lang) }} className="bg-[#0A0C10] font-bold">
                          {lang}
                        </option>
                      ))}
                    </select>
                  );
                })()}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={handleGenerateAISyllabus}
                disabled={isGeneratingSyllabus || !aiSubjectName.trim()}
                className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 text-white py-3 px-6 rounded-xl font-bold text-sm transition-all shadow-md active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
              >
                {isGeneratingSyllabus ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-200" /> Generating Syllabus...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-yellow-300" /> Generate &amp; Add Syllabus Roadmap
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Subject List */}
      <div className="space-y-4">
        {subjects.map((subject, subjectIdx) => {
          const isExpanded = expandedSubjectId === subject.id;
          const { total, completed, percentage } = getSubjectProgress(subject);
          const theme = getSubjectDualTheme(subject.color, subjectIdx);

          return (
            <div
              key={subject.id}
              className="relative rounded-3xl overflow-hidden shadow-lg transition-all duration-300 animate-fadeIn border"
              style={{
                background: `#0d1117`,
                backgroundImage: `${theme.cardBg}, linear-gradient(180deg, #161b22 0%, #0d1117 100%)`,
                borderColor: `${theme.primary}45`,
                boxShadow: `0 10px 30px -10px ${hexToRgba(theme.primary, 0.35)}, 0 4px 18px -4px ${hexToRgba(theme.secondary, 0.25)}`
              }}
            >
              {/* Dynamic Left Gradient Accent Bar */}
              <div
                className="absolute left-0 top-0 bottom-0 w-1.5 z-10"
                style={{
                  background: theme.gradient,
                  boxShadow: `0 0 12px ${theme.glow}`
                }}
              />

              {/* Subject Header with Dual-Color Gradient Backdrop */}
              <div
                className="p-5 pl-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 cursor-pointer transition-all duration-200"
                style={{
                  background: theme.headerBg,
                  borderBottom: isExpanded ? `1px solid ${theme.primary}30` : "none"
                }}
                onClick={() => setExpandedSubjectId(isExpanded ? null : subject.id)}
              >
                {/* Info Block */}
                <div className="flex-1 space-y-2.5 w-full">
                  <div className="flex items-center gap-3">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0 shadow-md ring-2 ring-white/20 animate-pulse"
                      style={{
                        background: theme.gradient,
                        boxShadow: `0 0 10px ${theme.glow}`
                      }}
                    />
                    
                    {editingSubjectId === subject.id ? (
                      <div className="flex items-center gap-2 w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          className="bg-[#0A0C10] text-white rounded-xl py-1.5 px-3 border border-slate-700 font-medium text-xs w-full outline-none focus:border-indigo-500"
                          value={editSubjectName}
                          onChange={(e) => setEditSubjectName(e.target.value)}
                        />
                        {/* Inline color picker for Subject Color Edit */}
                        <CustomColorPicker color={editSubjectColor} onChange={setEditSubjectColor} />
                        <button
                          className="bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold py-1 px-2.5 rounded-xl transition-colors shrink-0 cursor-pointer shadow-xs"
                          onClick={() => handleUpdateSubject(subject.id)}
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h4
                          className="font-bold text-sm sm:text-base uppercase tracking-wider leading-tight px-3.5 py-1.5 rounded-xl transition-all flex items-center gap-2 border"
                          style={{
                            background: theme.pillBg,
                            borderColor: theme.primary,
                            boxShadow: `0 0 16px ${hexToRgba(theme.primary, 0.35)}, 0 0 8px ${hexToRgba(theme.secondary, 0.25)}`
                          }}
                        >
                          <span
                            className="font-black"
                            style={{
                              backgroundImage: `linear-gradient(135deg, #ffffff 60%, ${theme.secondary} 100%)`,
                              WebkitBackgroundClip: "text",
                              WebkitTextFillColor: "transparent"
                            }}
                          >
                            {subject.name}
                          </span>
                        </h4>
                        <span
                          className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-lg border text-slate-300"
                          style={{
                            backgroundColor: "#0A0C10",
                            borderColor: `${theme.secondary}40`
                          }}
                        >
                          {subject.topics.length} topics
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Dynamic Dual-Color Progress Indicator */}
                  <div className="flex items-center gap-3 w-full">
                    <div className="flex-1 bg-[#0A0C10] rounded-full h-2.5 overflow-hidden border border-slate-800 shadow-inner">
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-out"
                        style={{
                          width: `${percentage}%`,
                          background: theme.hGradient,
                          boxShadow: `0 0 12px ${theme.glow}`
                        }}
                      />
                    </div>
                    <span
                      className="text-[10px] font-black shrink-0 px-2.5 py-0.5 rounded-lg shadow-sm border border-white/10"
                      style={{
                        background: theme.gradient,
                        color: "#ffffff",
                        boxShadow: `0 0 8px ${hexToRgba(theme.primary, 0.3)}`
                      }}
                    >
                      {completed}/{total} completed ({percentage}%)
                    </span>
                  </div>
                </div>

                {/* Header Action Buttons */}
                <div className="flex items-center gap-2 self-stretch sm:self-auto justify-end border-t border-slate-800 sm:border-0 pt-3 sm:pt-0 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => {
                      setEditingSubjectId(subject.id);
                      setEditSubjectName(subject.name);
                      setEditSubjectColor(subject.color);
                    }}
                    className="p-2 rounded-xl transition-all cursor-pointer shadow-sm hover:scale-105 active:scale-95 text-white border border-white/10"
                    style={{
                      background: theme.gradient,
                      boxShadow: `0 0 8px ${hexToRgba(theme.primary, 0.3)}`
                    }}
                    title="Edit Subject"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  {deletingSubjectId === subject.id ? (
                    <div className="flex items-center gap-1.5 bg-rose-950/80 p-1 rounded-xl border border-rose-600 animate-fadeIn">
                      <span className="text-[10px] font-bold text-rose-300 px-1">Delete?</span>
                      <button
                        onClick={() => {
                          handleDeleteSubject(subject.id);
                          setDeletingSubjectId(null);
                        }}
                        className="bg-rose-600 hover:bg-rose-500 text-white font-black text-[10px] py-1 px-2.5 rounded-lg cursor-pointer shadow-xs"
                      >
                        Delete
                      </button>
                      <button
                        onClick={() => setDeletingSubjectId(null)}
                        className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[10px] py-1 px-2.5 rounded-lg cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setDeletingSubjectId(subject.id)}
                      className="p-2 rounded-xl transition-all cursor-pointer shadow-sm hover:scale-105 active:scale-95 text-white bg-rose-600/80 hover:bg-rose-600 border border-rose-500/50"
                      title="Delete Subject"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => setExpandedSubjectId(isExpanded ? null : subject.id)}
                    className="p-2 rounded-xl transition-all cursor-pointer shadow-sm hover:scale-105 active:scale-95 text-white border border-white/15"
                    style={{
                      background: `linear-gradient(135deg, #1e293b, #0f172a)`,
                      borderColor: theme.secondary
                    }}
                  >
                    {isExpanded ? <ChevronUp className="w-4 h-4 text-cyan-300" /> : <ChevronDown className="w-4 h-4 text-cyan-300" />}
                  </button>
                </div>
              </div>

              {/* Subject Expandable Body (Topics and Subtopics) */}
              {isExpanded && (
                <div className="border-t border-slate-200 dark:border-slate-800 p-5 space-y-4 bg-slate-50/50 dark:bg-slate-900/80">
                  {/* Subject Add Topic Trigger & Subtopics Bulk Controls */}
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                        Syllabus Roadmap:
                      </span>
                      {subject.topics.some((t) => t.subtopics.length > 0) && (() => {
                        const allCollapsed = subject.topics
                          .filter((t) => t.subtopics.length > 0)
                          .every((t) => collapsedTopics[t.id] !== false);

                        return (
                          <button
                            onClick={() => {
                              if (allCollapsed) {
                                handleExpandAllSubtopics(subject);
                              } else {
                                handleCollapseAllSubtopics(subject);
                              }
                            }}
                            className="text-[10px] font-bold flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-all border cursor-pointer shadow-2xs ml-1"
                            style={{
                              backgroundColor: "#8bbe2b",
                              color: "#000000"
                            }}
                            title="Single toggle option to Hide or Show Subtopics"
                          >
                            {allCollapsed ? (
                              <>
                                <Eye className="w-3.5 h-3.5" /> Show Subtopics
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3.5 h-3.5" /> Hide Subtopics
                              </>
                            )}
                          </button>
                        );
                      })()}
                    </div>

                    <div className="flex gap-2 self-end sm:self-auto flex-wrap">
                      <button
                        onClick={() => handleDownloadSyllabus(subject)}
                        className="text-[10px] text-emerald-800 font-bold flex items-center gap-1 bg-emerald-100 hover:bg-emerald-200 px-2.5 py-1.5 rounded-lg transition-all border border-emerald-300 cursor-pointer shadow-2xs"
                      >
                        <Download className="w-3.5 h-3.5" /> Download PDF
                      </button>
                      
                      <button
                        onClick={() => {
                          setActiveTopicInputId(subject.id);
                          setNewTopicName("");
                        }}
                        className="text-[10px] font-black flex items-center gap-1 px-3 py-1.5 rounded-lg transition-all border cursor-pointer shadow-xs"
                        style={{ backgroundColor: "#8abd39", color: "#000000", borderColor: "#7ba732" }}
                      >
                        <Plus className="w-3.5 h-3.5" /> Add New Topic
                      </button>
                    </div>
                  </div>

                  {/* Add Topic Input Field */}
                  {activeTopicInputId === subject.id && (
                    <div className="flex gap-2 bg-black p-3 rounded-2xl border border-slate-700 shadow-xs">
                      <input
                        type="text"
                        placeholder="Enter topic name..."
                        className="flex-1 bg-black text-white rounded-xl py-2 px-3 border border-slate-700 outline-none text-xs focus:border-indigo-500 placeholder:text-slate-400 font-medium"
                        value={newTopicName}
                        onChange={(e) => setNewTopicName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleAddTopic(subject.id);
                        }}
                      />
                      <button
                        onClick={() => handleAddTopic(subject.id)}
                        className="text-white py-2 px-4 rounded-xl font-bold text-xs cursor-pointer shadow-2xs"
                        style={{ backgroundColor: subject.color }}
                      >
                        Add
                      </button>
                      <button
                        onClick={() => setActiveTopicInputId(null)}
                        className="text-slate-300 hover:text-white px-2 text-xs font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}

                  {/* Topics List */}
                  {subject.topics.length === 0 ? (
                    <div className="text-center py-6 text-slate-600 dark:text-slate-300 text-xs font-semibold">
                      No topics added yet. Click &quot;Add New Topic&quot; to begin syllabus mapping.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {subject.topics.map((topic, topicIdx) => {
                        const hasSubtopics = topic.subtopics.length > 0;
                        const totalSubtopicsCount = topic.subtopics.length;
                        const completedSubtopicsCount = topic.subtopics.filter((st) => st.completed).length;
                        const isSubtopicCollapsed = collapsedTopics[topic.id] !== false;
                        const isSubtopicActive = activeSubtopicInputId?.subId === subject.id && activeSubtopicInputId?.topId === topic.id;

                        const topicBg = subject.color;

                        return (
                          <div
                            key={topic.id}
                            className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 space-y-3 transition-colors shadow-xs"
                            style={{
                              border: `2px solid ${subject.color}`,
                            }}
                          >
                            <div className="flex items-start justify-between gap-3 flex-wrap sm:flex-nowrap">
                              {/* Left Checkbox + Topic Name & Hide/Show button underneath */}
                              <div className="flex items-start gap-2.5 flex-1 min-w-0">
                                <button
                                  onClick={() => handleToggleTopic(subject.id, topic.id)}
                                  className="shrink-0 transition-transform active:scale-90 cursor-pointer mt-0.5"
                                  style={{ color: subject.color }}
                                >
                                  {topic.completed ? (
                                    <CheckSquare className="w-5 h-5 text-emerald-600" />
                                  ) : (
                                    <Square className="w-5 h-5" style={{ color: subject.color }} />
                                  )}
                                </button>

                                <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                                  {editingTopicId?.topId === topic.id ? (
                                    <div className="flex items-center gap-2 w-full max-w-md">
                                      <input
                                        type="text"
                                        className="bg-black text-white rounded-lg py-1 px-3 border border-slate-700 text-xs w-full outline-none focus:border-indigo-500 font-medium"
                                        value={editTopicName}
                                        onChange={(e) => setEditTopicName(e.target.value)}
                                      />
                                      <button
                                        className="bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold py-1 px-2.5 rounded-lg cursor-pointer shrink-0"
                                        onClick={() => handleUpdateTopic(subject.id, topic.id)}
                                      >
                                        Save
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-2 flex-wrap min-w-0 bg-black px-3.5 py-1.5 rounded-xl border border-slate-800 shadow-2xs w-fit">
                                      <span
                                        className={`text-sm sm:text-base font-black uppercase tracking-wider truncate ${
                                          topic.completed ? "text-slate-400 line-through opacity-75" : "text-white"
                                        }`}
                                        style={{ color: topic.completed ? "#94a3b8" : "#ffffff" }}
                                      >
                                        {topic.name}
                                      </span>
                                    </div>
                                  )}

                                  {/* Hide/Show subtopics button & Add Subtopic button directly underneath topic name */}
                                  <div className="flex items-center gap-2 pt-0.5 flex-wrap">
                                    {hasSubtopics && (
                                      <button
                                        onClick={() => toggleTopicSubtopics(topic.id)}
                                        className="inline-flex items-center gap-1 text-[10px] font-extrabold py-1 px-2.5 rounded-lg transition-all cursor-pointer bg-black text-white border border-slate-700 hover:bg-slate-900 shadow-2xs"
                                        title={isSubtopicCollapsed ? "Click to Show Subtopics" : "Click to Hide Subtopics"}
                                      >
                                        {isSubtopicCollapsed ? (
                                          <>
                                            <Eye className="w-3 h-3 text-indigo-400" /> Show Sub-topics ({completedSubtopicsCount}/{totalSubtopicsCount})
                                          </>
                                        ) : (
                                          <>
                                            <EyeOff className="w-3 h-3 text-indigo-400" /> Hide Sub-topics ({completedSubtopicsCount}/{totalSubtopicsCount})
                                          </>
                                        )}
                                      </button>
                                    )}

                                    {/* Add Subtopic option directly to the right of Hide/Show subtopics */}
                                    <button
                                      onClick={() => {
                                        setActiveSubtopicInputId({ subId: subject.id, topId: topic.id });
                                        setNewSubtopicName("");
                                        if (isSubtopicCollapsed) {
                                          toggleTopicSubtopics(topic.id);
                                        }
                                      }}
                                      className="inline-flex items-center gap-1 text-[10px] font-extrabold py-1 px-2.5 rounded-lg transition-all border border-slate-700 cursor-pointer bg-black text-white hover:bg-slate-900 shadow-2xs"
                                      title="Add Sub-topic"
                                    >
                                      <Plus className="w-3 h-3 text-emerald-400" /> Add Sub-topic
                                    </button>
                                  </div>
                                </div>
                              </div>

                              {/* Topic Actions (Edit, Delete with confirm) */}
                              <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                                <button
                                  onClick={() => {
                                    setEditingTopicId({ subId: subject.id, topId: topic.id });
                                    setEditTopicName(topic.name);
                                  }}
                                  className="p-1.5 text-white rounded-lg transition-colors cursor-pointer shadow-xs hover:opacity-90"
                                  style={{ backgroundColor: "#0004ff" }}
                                  title="Edit Topic"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                {deletingTopicId?.topId === topic.id ? (
                                  <div className="flex items-center gap-1 bg-rose-50 p-1 rounded-xl border border-rose-200 animate-fadeIn">
                                    <span className="text-[10px] font-bold text-rose-600 px-1">Delete?</span>
                                    <button
                                      onClick={() => {
                                        handleDeleteTopic(subject.id, topic.id);
                                        setDeletingTopicId(null);
                                      }}
                                      className="bg-rose-600 hover:bg-rose-500 text-white font-black text-[10px] py-0.5 px-2 rounded-lg cursor-pointer shadow-xs"
                                    >
                                      Delete
                                    </button>
                                    <button
                                      onClick={() => setDeletingTopicId(null)}
                                      className="bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-[10px] py-0.5 px-2 rounded-lg cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => setDeletingTopicId({ subId: subject.id, topId: topic.id })}
                                    className="p-1.5 text-white rounded-lg transition-colors cursor-pointer shadow-xs hover:opacity-90"
                                    style={{ backgroundColor: "#ff0000" }}
                                    title="Delete Topic"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Subtopic add form */}
                            {isSubtopicActive && (
                              <div className="flex gap-2 pl-6 bg-black p-2.5 rounded-xl border border-slate-700 shadow-2xs">
                                <input
                                  type="text"
                                  placeholder="Sub-topic name..."
                                  className="flex-1 bg-black text-white rounded-lg py-1 px-2.5 border border-slate-700 outline-none text-xs focus:border-indigo-500 placeholder:text-slate-400 font-medium"
                                  value={newSubtopicName}
                                  onChange={(e) => setNewSubtopicName(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") handleAddSubtopic(subject.id, topic.id);
                                  }}
                                />
                                <button
                                  onClick={() => handleAddSubtopic(subject.id, topic.id)}
                                  className="text-white py-1 px-3 rounded-xl font-bold text-xs cursor-pointer shadow-2xs"
                                  style={{ backgroundColor: subject.color }}
                                >
                                  Add
                                </button>
                                <button
                                  onClick={() => setActiveSubtopicInputId(null)}
                                  className="text-slate-300 hover:text-white px-1 text-xs font-bold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            )}

                            {/* Collapsed indicator notice */}
                            {hasSubtopics && isSubtopicCollapsed && (
                              <div
                                onClick={() => toggleTopicSubtopics(topic.id)}
                                className="pl-6 text-[11px] font-bold py-1.5 px-3 rounded-xl cursor-pointer hover:underline flex items-center justify-between border border-dashed transition-colors"
                                style={{
                                  backgroundColor: `${subject.color}08`,
                                  color: subject.color,
                                  borderColor: `${subject.color}25`
                                }}
                              >
                                <span className="flex items-center gap-1.5">
                                  <Layers className="w-3.5 h-3.5" />
                                  {totalSubtopicsCount} Sub-topics hidden ({completedSubtopicsCount} completed)
                                </span>
                                <span className="text-[10px] uppercase tracking-wider font-extrabold flex items-center gap-0.5">
                                  Click to show <ChevronRight className="w-3 h-3" />
                                </span>
                              </div>
                            )}

                            {/* Subtopics Listing (Rendered when expanded) */}
                            {hasSubtopics && !isSubtopicCollapsed && (
                              <div
                                className="pl-6 space-y-1.5 ml-2 mt-2 transition-all"
                                style={{ borderLeft: `2.5px solid ${subject.color}40` }}
                              >
                                {topic.subtopics.map((subtop) => (
                                  <div
                                    key={subtop.id}
                                    className="flex items-center justify-between gap-2 p-2 rounded-xl border border-slate-800 shadow-2xs"
                                    style={{ backgroundColor: "#000000", color: "#ffffff" }}
                                  >
                                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                                      <button
                                        onClick={() => handleToggleSubtopic(subject.id, topic.id, subtop.id)}
                                        className="transition-transform active:scale-90 cursor-pointer shrink-0"
                                        title={subtop.completed ? "Mark as Incomplete" : "Mark as Complete"}
                                      >
                                        {subtop.completed ? (
                                          <CheckSquare className="w-4 h-4 text-emerald-400" />
                                        ) : (
                                          <Square className="w-4 h-4 text-white" />
                                        )}
                                      </button>

                                      {editingSubtopicId?.subtopId === subtop.id ? (
                                        <div className="flex items-center gap-1.5 w-full">
                                          <input
                                            type="text"
                                            className="bg-black text-white rounded-md py-0.5 px-2 border border-slate-700 text-xs w-full outline-none focus:border-indigo-500 font-medium"
                                            value={editSubtopicName}
                                            onChange={(e) => setEditSubtopicName(e.target.value)}
                                          />
                                          <button
                                            className="bg-emerald-600 hover:bg-emerald-500 text-white text-[9px] font-bold py-0.5 px-2 rounded cursor-pointer shrink-0"
                                            onClick={() => handleUpdateSubtopic(subject.id, topic.id, subtop.id)}
                                          >
                                            Save
                                          </button>
                                        </div>
                                      ) : (
                                        <span
                                          className={`text-xs font-bold truncate ${
                                            subtop.completed ? "text-slate-400 line-through" : "text-white"
                                          }`}
                                          style={{ color: subtop.completed ? "#94a3b8" : "#ffffff" }}
                                        >
                                          {subtop.name}
                                        </span>
                                      )}
                                    </div>

                                    {/* Subtopic actions */}
                                    <div className="flex items-center gap-1">
                                      <button
                                        onClick={() => {
                                          setEditingSubtopicId({ subId: subject.id, topId: topic.id, subtopId: subtop.id });
                                          setEditSubtopicName(subtop.name);
                                        }}
                                        className="p-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
                                      >
                                        <Edit2 className="w-3 h-3" />
                                      </button>
                                      {deletingSubtopicId?.subtopId === subtop.id ? (
                                        <div className="flex items-center gap-1 bg-rose-950/80 p-0.5 rounded-lg border border-rose-900/80 animate-fadeIn">
                                          <button
                                            onClick={() => {
                                              handleDeleteSubtopic(subject.id, topic.id, subtop.id);
                                              setDeletingSubtopicId(null);
                                            }}
                                            className="bg-rose-600 hover:bg-rose-500 text-white font-black text-[9px] py-0.5 px-1.5 rounded cursor-pointer"
                                          >
                                            Delete
                                          </button>
                                          <button
                                            onClick={() => setDeletingSubtopicId(null)}
                                            className="bg-slate-700 text-slate-200 font-bold text-[9px] py-0.5 px-1.5 rounded cursor-pointer"
                                          >
                                            Cancel
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          onClick={() => setDeletingSubtopicId({ subId: subject.id, topId: topic.id, subtopId: subtop.id })}
                                          className="p-1 text-rose-400 hover:text-rose-300 hover:bg-rose-950/30 rounded-lg cursor-pointer"
                                          title="Delete Subtopic"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
