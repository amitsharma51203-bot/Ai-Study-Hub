import React, { useState, useRef, useEffect } from "react";
import { Sparkles, Send, Globe, Bot, User, Trash2, ArrowRight, FileText, Brain, HelpCircle, Check, ChevronLeft, ChevronRight, Download, RotateCcw, CheckCircle2, XCircle, Loader2, ListOrdered, Calendar, History, Trophy, X, Image } from "lucide-react";
import { indianLanguages } from "../data";
import { SolvedSession, AppConfig } from "../types";
import { parseNoteToQA } from "../utils/noteParser";
import { GeneratedHistoryCalendar } from "./GeneratedHistoryCalendar";
import Markdown from "react-markdown";
import { motion, AnimatePresence } from "motion/react";
// @ts-ignore
import html2pdf from "html2pdf.js";
import { downloadSessionAsPDF } from "../utils/pdfGenerator";

interface ChatMessage {
  role: "user" | "model";
  parts: { text: string }[];
}

interface MindMapNode {
  text: string;
  children: MindMapNode[];
}

// Helper to parse text outlines into a structured MindMap tree
const parseTextToMindMap = (text: string): MindMapNode | null => {
  const lines = text.split("\n");
  const root: MindMapNode = { text: "Topic Overview", children: [] };
  const stack: { node: MindMapNode; indent: number }[] = [{ node: root, indent: -1 }];
  
  // Try to find a header as root title
  let detectedTitle = "";
  for (const line of lines) {
    const headerMatch = line.match(/^#+\s+(.*)$/);
    if (headerMatch) {
      detectedTitle = headerMatch[1].trim().replace(/[*_~`]/g, "");
      break;
    }
  }
  if (detectedTitle) {
    root.text = detectedTitle;
  }

  let hasBullets = false;
  const listLineRegex = /^(\s*)([-*+]|\d+\.)\s+(.*)$/;

  for (const line of lines) {
    const match = line.match(listLineRegex);
    if (match) {
      hasBullets = true;
      const indentStr = match[1];
      const indent = indentStr.replace(/\t/g, "    ").length;
      let content = match[3].trim();
      
      // Clean up markdown syntax inside bullet text
      content = content.replace(/[*_~`]/g, "");
      if (content.length > 90) {
        content = content.substring(0, 90) + "...";
      }

      const node: MindMapNode = { text: content, children: [] };

      while (stack.length > 1 && stack[stack.length - 1].indent >= indent) {
        stack.pop();
      }

      const parent = stack[stack.length - 1].node;
      parent.children.push(node);
      stack.push({ node, indent });
    }
  }

  // If we have bullet hierarchy, return root
  return hasBullets && root.children.length > 0 ? root : null;
};

// Recursive helper to extract text content from react-markdown components
const getTextFromChildren = (children: React.ReactNode): string => {
  if (!children) return "";
  if (typeof children === "string") return children;
  if (typeof children === "number") return String(children);
  if (Array.isArray(children)) {
    return children.map(getTextFromChildren).join("");
  }
  if (typeof children === "object" && children !== null && "props" in children) {
    return getTextFromChildren((children as any).props?.children);
  }
  return "";
};

// Check if section name matches visual diagram or bento facts to break page before
const shouldPageBreakBefore = (text: string): boolean => {
  const lowercaseText = text.toLowerCase();
  if (
    lowercaseText.includes("visual diagram") ||
    lowercaseText.includes("flowchart") ||
    lowercaseText.includes("चित्र") ||
    lowercaseText.includes("फ्लोचार्ट") ||
    lowercaseText.includes("bento summary") ||
    lowercaseText.includes("bento facts") ||
    lowercaseText.includes("महत्वपूर्ण तथ्य") ||
    lowercaseText.includes("bento summary card") ||
    /^\s*3\s*[\.\:\-]/i.test(text) ||
    /^\s*5\s*[\.\:\-]/i.test(text)
  ) {
    return true;
  }
  return false;
};

interface ParsedTable {
  headers: string[];
  rows: string[][];
}

const parseMarkdownTable = (md: string): ParsedTable | null => {
  if (!md) return null;
  const lines = md.trim().split("\n").filter(line => line.includes("|"));
  const rows = lines.map(line => {
    let clean = line.trim();
    if (clean.startsWith("|")) clean = clean.substring(1);
    if (clean.endsWith("|")) clean = clean.substring(0, clean.length - 1);
    return clean.split("|").map(cell => cell.trim());
  }).filter(row => row.length > 0 && !row.every(cell => cell.match(/^[-: |]+$/)));

  if (rows.length < 2) return null;
  const headers = rows[0];
  const dataRows = rows.slice(1);
  return { headers, rows: dataRows };
};

interface ParsedNotes {
  title: string;
  overview: string;
  diagramSvg: string;
  tableMarkdown: string;
  bentoFacts: string;
  mnemonic: string;
  activeRecall: string;
  examBooster: string;
  rawText: string;
}

const parseNotesText = (text: string): ParsedNotes => {
  const result: ParsedNotes = {
    title: "",
    overview: "",
    diagramSvg: "",
    tableMarkdown: "",
    bentoFacts: "",
    mnemonic: "",
    activeRecall: "",
    examBooster: "",
    rawText: text
  };

  const lines = text.split("\n");
  let currentSection: keyof ParsedNotes | "title" | "" = "";
  let sectionContent: string[] = [];

  const saveCurrentSection = () => {
    if (!currentSection) return;
    const content = sectionContent.join("\n").trim();
    if (currentSection === "title") {
      result.title = content.replace(/[*#👑★]/g, "").trim();
    } else {
      result[currentSection] = content;
    }
    sectionContent = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const lower = trimmed.toLowerCase();

    if (lower.includes("grand title") || lower.includes("title banner") || trimmed.startsWith("# 👑") || (trimmed.startsWith("# ") && result.title === "")) {
      saveCurrentSection();
      currentSection = "title";
    } else if (lower.includes("core concept") || lower.includes("overview") || lower.includes("मूल अवधारणा") || lower.includes("ধারণা") || trimmed.includes("📚") || trimmed.startsWith("1. ") || trimmed.startsWith("2. ") || trimmed.startsWith("## 1.") || trimmed.startsWith("## 2.")) {
      saveCurrentSection();
      currentSection = "overview";
    } else if (lower.includes("visual diagram") || lower.includes("flowchart") || lower.includes("diagram") || lower.includes("फ्लोचार्ट") || lower.includes("চিত্র/মানচিত্র") || lower.includes("मानचित्र") || trimmed.includes("🎨") || trimmed.includes("🗺️") || trimmed.startsWith("3. ") || trimmed.startsWith("## 3.")) {
      saveCurrentSection();
      currentSection = "diagramSvg";
    } else if (lower.includes("key sites") || lower.includes("comparative table") || lower.includes("historical site") || lower.includes("तालिका") || lower.includes("তালিকা") || trimmed.includes("📊") || trimmed.startsWith("4. ") || trimmed.startsWith("## 4.")) {
      saveCurrentSection();
      currentSection = "tableMarkdown";
    } else if (lower.includes("bento summary") || lower.includes("bento summary card") || lower.includes("important facts") || lower.includes("परीक्षा उपयोगी संक्षेप") || lower.includes("महत्वपूर्ण तथ्य") || lower.includes("गुरुत्वपूर्ण तथ्य") || lower.includes("গুরুত্বপূর্ণ তথ্য") || trimmed.includes("📝") || trimmed.includes("🍱") || trimmed.startsWith("5. ") || trimmed.startsWith("## 5.")) {
      saveCurrentSection();
      currentSection = "bentoFacts";
    } else if (lower.includes("mnemonic") || lower.includes("memory hook") || lower.includes("याद रखने की ट्रिक") || lower.includes("মনে রাখার ট্রিক") || trimmed.includes("💡") || trimmed.startsWith("6. ") || trimmed.startsWith("## 6.")) {
      saveCurrentSection();
      currentSection = "mnemonic";
    } else if (lower.includes("active recall") || lower.includes("recall test") || lower.includes("सक्रिय स्मरण प्रश्न") || lower.includes("সক্রিয় স্মরণ প্রশ্ন") || trimmed.includes("❓") || trimmed.startsWith("7. ") || trimmed.startsWith("## 7.")) {
      saveCurrentSection();
      currentSection = "activeRecall";
    } else if (lower.includes("exam booster") || lower.includes("booster") || lower.includes("एग्जाम बूस्टर") || lower.includes("परीक्षा बूस्टर") || trimmed.includes("⭐") || trimmed.startsWith("7. ") || trimmed.startsWith("8. ") || trimmed.startsWith("## 7.") || trimmed.startsWith("## 8.")) {
      saveCurrentSection();
      currentSection = "examBooster";
    } else {
      sectionContent.push(line);
    }
  }
  saveCurrentSection();

  // Try to find SVG inside diagramSvg or overview if diagramSvg is empty
  let svgMatch = /<svg[\s\S]*?<\/svg>/.exec(result.diagramSvg);
  if (!svgMatch) {
    svgMatch = /<svg[\s\S]*?<\/svg>/.exec(text);
  }
  if (svgMatch) {
    result.diagramSvg = svgMatch[0];
  } else {
    result.diagramSvg = "";
  }

  // If tableMarkdown is empty, look for any table markdown in the whole text
  if (!result.tableMarkdown || !result.tableMarkdown.includes("|")) {
    const tableRegex = /(\|[^\n]+\|\r?\n\|[ :\-|]+\|\r?\n(?:\|[^\n]+\|\r?\n?)*)/;
    const match = tableRegex.exec(text);
    if (match) {
      result.tableMarkdown = match[0];
    }
  }

  // Clean overview by removing any table markdown so it doesn't render twice or squish
  if (result.overview && result.overview.includes("|")) {
    const tableRegex = /(\|[^\n]+\|\r?\n\|[ :\-|]+\|\r?\n(?:\|[^\n]+\|\r?\n?)*)/g;
    result.overview = result.overview.replace(tableRegex, "").trim();
  }

  // Clean title
  if (!result.title) {
    const titleLine = lines.find(l => l.trim().startsWith("# ") || l.trim().includes("👑") || l.trim().includes("★"));
    if (titleLine) {
      result.title = titleLine.replace(/[#*👑★]/g, "").trim();
    } else {
      result.title = "Study Notes";
    }
  }

  return result;
};

// Render mind map visually as connected beautiful vertical bento branches
const renderVisualMindMap = (node: MindMapNode, isPdf: boolean = false) => {
  const renderNode = (n: MindMapNode, depth: number = 0): React.ReactNode => {
    const hasChildren = n.children && n.children.length > 0;
    
    let colorClass = "";
    let inlineStyle: React.CSSProperties = {};

    if (isPdf) {
      if (depth === 0) {
        inlineStyle = {
          backgroundColor: "#4f46e5",
          color: "#ffffff",
          borderColor: "#4338ca",
          borderWidth: "1px",
          borderStyle: "solid",
          fontWeight: "900",
          fontSize: "13px",
          textTransform: "uppercase",
          letterSpacing: "0.05em",
          padding: "10px 16px",
          borderRadius: "12px",
          display: "flex",
          alignItems: "center",
          gap: "8px"
        };
      } else if (depth === 1) {
        inlineStyle = {
          backgroundColor: "#ecfdf5",
          color: "#065f46",
          borderColor: "#a7f3d0",
          borderWidth: "1px",
          borderStyle: "solid",
          fontWeight: "bold",
          fontSize: "12px",
          padding: "8px 14px",
          borderRadius: "10px",
          display: "flex",
          alignItems: "center",
          gap: "6px"
        };
      } else if (depth === 2) {
        inlineStyle = {
          backgroundColor: "#fffbeb",
          color: "#92400e",
          borderColor: "#fde68a",
          borderWidth: "1px",
          borderStyle: "solid",
          fontWeight: "bold",
          fontSize: "11px",
          padding: "6px 12px",
          borderRadius: "8px",
          display: "flex",
          alignItems: "center",
          gap: "6px"
        };
      } else {
        inlineStyle = {
          backgroundColor: "#f8fafc",
          color: "#1e293b",
          borderColor: "#e2e8f0",
          borderWidth: "1px",
          borderStyle: "solid",
          fontWeight: "600",
          fontSize: "10px",
          padding: "4px 10px",
          borderRadius: "6px"
        };
      }
    } else {
      if (depth === 0) {
        colorClass = "bg-indigo-600 text-white border-indigo-700 shadow-md font-black text-xs md:text-sm uppercase tracking-wider px-5 py-3 rounded-2xl";
      } else if (depth === 1) {
        colorClass = "bg-emerald-50 text-emerald-900 border-emerald-200 shadow-xs font-bold text-xs px-4 py-2.5 rounded-xl";
      } else if (depth === 2) {
        colorClass = "bg-amber-50 text-amber-900 border-amber-200 shadow-xs font-bold text-xs px-3.5 py-2 rounded-lg";
      } else {
        colorClass = "bg-slate-50 text-slate-800 border-slate-200 font-semibold text-[11px] px-3 py-1.5 rounded-md";
      }
    }

    return (
      <div className="flex flex-col items-start gap-2 w-full" key={n.text + "_" + depth}>
        {/* Node itself */}
        <div 
          className={isPdf ? "" : `border transition-all flex items-center gap-2 max-w-full break-words ${colorClass}`}
          style={isPdf ? inlineStyle : undefined}
        >
          {depth === 0 && <Brain className="w-4 h-4 shrink-0" style={{ color: isPdf ? "#ffffff" : undefined }} />}
          {depth === 1 && <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: isPdf ? "#059669" : undefined }} />}
          <span>{n.text}</span>
        </div>

        {/* Children branches */}
        {hasChildren && (
          <div 
            className={isPdf ? "" : "pl-5 border-l-2 border-indigo-100/50 flex flex-col gap-2.5 ml-3 w-full"}
            style={isPdf ? {
              paddingLeft: "20px",
              borderLeft: "2px solid rgba(79, 70, 229, 0.2)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              marginLeft: "12px",
              width: "100%"
            } : undefined}
          >
            {n.children.map((child) => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div 
      className={isPdf ? "" : `flex flex-col items-start gap-4 p-5 bg-white border border-slate-100 rounded-2xl w-full`}
      style={isPdf ? {
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: "16px",
        padding: "20px",
        backgroundColor: "#ffffff",
        border: "1px solid #f1f5f9",
        borderRadius: "16px",
        width: "100%",
        margin: "8px 0"
      } : undefined}
    >
      {renderNode(node)}
    </div>
  );
};

interface AIAssistantTabProps {
  solvedSessions: SolvedSession[];
  setSolvedSessions: React.Dispatch<React.SetStateAction<SolvedSession[]>>;
  config?: AppConfig;
}

export const AIAssistantTab: React.FC<AIAssistantTabProps> = ({
  solvedSessions,
  setSolvedSessions,
  config
}) => {
  const isDark = config?.themeMode === "dark";
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "model",
      parts: [
        {
          text: "Hello! I am your AI Study Assistant. Choose a study mode below and ask me any questions about your syllabus topics, history, math, or coding. I am here to explain concepts clearly in your preferred language!"
        }
      ]
    }
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [viewingHistorySession, setViewingHistorySession] = useState<SolvedSession | null>(null);
  const [showGeneratedCalendar, setShowGeneratedCalendar] = useState(false);
  const [language, setLanguage] = useState("Indian English");
  const [isLoading, setIsLoading] = useState(false);
  const [assistantMode, setAssistantMode] = useState<"chat" | "notes" | "image_generator" | "recall" | "mind_map" | "mcq">("chat");
  const [uploadedStyleImage, setUploadedStyleImage] = useState<string | null>(null);
  const [uploadedStyleImageName, setUploadedStyleImageName] = useState<string | null>(null);
  const [expandedMindMaps, setExpandedMindMaps] = useState<Record<number, boolean>>({});
  const [pdfData, setPdfData] = useState<{
    title: string;
    language: string;
    mode: string;
    text: string;
    date: string;
    fontStyle?: "standard" | "handwriting";
  } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const pdfContainerRef = useRef<HTMLDivElement>(null);

  // MCQ Generator states
  interface MCQQuestion {
    questionText: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }

  const [mcqSubject, setMcqSubject] = useState("");
  const [mcqTopic, setMcqTopic] = useState("");
  const [mcqExam, setMcqExam] = useState("");
  const [mcqLanguage, setMcqLanguage] = useState("Indian English");
  const [mcqCount, setMcqCount] = useState(10);
  const [isGeneratingMcq, setIsGeneratingMcq] = useState(false);
  const [mcqs, setMcqs] = useState<MCQQuestion[]>([]);
  const [currentMcqIdx, setCurrentMcqIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({}); // question index -> option index
  const [showFullAnswerKey, setShowFullAnswerKey] = useState(false);

  const handleGenerateMCQs = async () => {
    if (!mcqSubject.trim() || !mcqTopic.trim()) return;
    setIsGeneratingMcq(true);
    try {
      const res = await fetch("/api/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: mcqSubject,
          topic: mcqTopic,
          examName: mcqExam,
          language: mcqLanguage,
          count: mcqCount
        })
      });
      const data = await res.json();
      if (data && data.questions) {
        setMcqs(data.questions);
        setCurrentMcqIdx(0);
        setSelectedAnswers({});
        setShowFullAnswerKey(false);

        // Record to solvedSessions
        const record: SolvedSession = {
          id: `session-${Date.now()}`,
          date: new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
          subject: mcqSubject || "AI Assistant Subject",
          topic: mcqTopic || "AI Assistant Topic",
          examName: mcqExam || "AI Assistant Exam",
          language: mcqLanguage,
          mode: "quiz",
          questions: data.questions.map((q: any) => ({
            questionText: q.questionText,
            options: q.options,
            userAnswerIndex: -1,
            correctIndex: q.correctIndex,
            explanation: q.explanation
          }))
        };
        setSolvedSessions([record, ...solvedSessions]);
      }
    } catch (err) {
      console.error("Failed to generate MCQs", err);
    } finally {
      setIsGeneratingMcq(false);
    }
  };

  const handleDownloadMcqPDF = () => {
    if (mcqs.length === 0) return;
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
        p, li, h1, h2, h3, h4, h5, h6, tr, td, pre, code {
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }
      </style>
      <div style="border-bottom: 3px solid #4f46e5; padding-bottom: 12px; margin-bottom: 25px;">
        <h1 style="font-size: 24px; color: #4f46e5; text-transform: uppercase; margin: 0 0 5px 0; font-weight: 800; letter-spacing: 0.5px;">${mcqSubject || "Syllabus Question Bank"}</h1>
        <p style="font-size: 13px; color: #64748b; margin: 0; font-weight: 500;">Exam Prep: ${mcqExam || "General Assessment"} &bull; Topic: ${mcqTopic} &bull; Language: ${mcqLanguage}</p>
      </div>
      <div style="margin-bottom: 20px;">
        <h2 style="font-size: 18px; color: #1e293b; margin-bottom: 15px; font-weight: 700;">Multiple Choice Questions (${mcqs.length})</h2>
        ${mcqs.map((q, idx) => `
          <div style="margin-bottom: 25px; border-bottom: 1px solid #e2e8f0; padding-bottom: 15px; page-break-inside: avoid; break-inside: avoid;">
            <p style="font-size: 14px; font-weight: 700; color: #0f172a; margin-bottom: 10px;">Q${idx + 1}. ${q.questionText}</p>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px; padding-left: 10px;">
              ${q.options.map((opt, oIdx) => `
                <div style="font-size: 12px; padding: 6px 12px; border: 1px solid #cbd5e1; border-radius: 6px; background-color: #f8fafc; font-weight: 500;">
                  <strong>${String.fromCharCode(65 + oIdx)}.</strong> ${opt}
                </div>
              `).join("")}
            </div>
            <div style="background-color: #ecfdf5; border-left: 4px solid #10b981; padding: 8px 12px; border-radius: 4px; font-size: 12px; color: #065f46; font-weight: 600; margin-top: 5px;">
              <strong>Correct Answer:</strong> Option ${String.fromCharCode(65 + q.correctIndex)} &mdash; ${q.options[q.correctIndex]}
            </div>
            <p style="font-size: 12px; color: #475569; margin: 5px 0 0 0; padding-left: 12px; font-style: italic;">
              <strong>Explanation:</strong> ${q.explanation}
            </p>
          </div>
        `).join("")}
      </div>
      <footer style="margin-top: 30px; border-top: 1px solid #e2e8f0; padding-top: 10px; font-size: 10px; color: #94a3b8; text-align: center;">
        Generated via AI MCQ Assistant &bull; Offline Study Material
      </footer>
    `;
    const opt: any = {
      margin: 0.5,
      filename: `${mcqSubject.replace(/\s+/g, "_")}_MCQs.pdf`,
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

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // PDF Generation Hook
  useEffect(() => {
    if (pdfData && pdfContainerRef.current) {
      const element = pdfContainerRef.current;
      const safeTitle = pdfData.title
        .trim()
        .replace(/[^a-zA-Z0-9\u0900-\u097F]+/g, "_")
        .substring(0, 50);
        
      const opt = {
        margin: [10, 10, 10, 10] as [number, number, number, number],
        filename: `AI_Study_${safeTitle || "Notes"}.pdf`,
        image: { type: "jpeg" as const, quality: 0.98 },
        html2canvas: { 
          scale: 2, 
          useCORS: true, 
          logging: false,
          letterRendering: true,
          width: 794,
          windowWidth: 794
        },
        jsPDF: { unit: "mm" as const, format: "a4" as const, orientation: "portrait" as const },
        pagebreak: { 
          mode: ["css", "legacy"],
          avoid: ["svg", "table", "blockquote", "pre", "tr", "td", "img", ".avoid-break", "h1", "h2", "h3"]
        }
      };

      html2pdf()
        .set(opt)
        .from(element)
        .save()
        .then(() => {
          setPdfData(null);
        })
        .catch((err: any) => {
          console.error("PDF generation failed:", err);
          setPdfData(null);
        });
    }
  }, [pdfData]);

  const handleDownloadTextNote = (text: string) => {
    let title = "Super_Note";
    const lines = text.split("\n");
    for (const line of lines) {
      const clean = line.trim();
      if (clean.startsWith("#")) {
        title = clean.replace(/^#+\s+/, "");
        break;
      }
    }
    const safeTitle = title.replace(/[^a-zA-Z0-9\u0900-\u097F]+/g, "_").substring(0, 40) || "Super_Note";
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeTitle}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadMessagePDF = (text: string, fontStyle: "standard" | "handwriting" = "standard") => {
    const dateStr = new Date().toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
    
    let title = "AI Study Notes";
    // Look for the first header or fallback to the first 40 chars
    const lines = text.split("\n");
    for (const line of lines) {
      const clean = line.trim();
      if (clean.startsWith("#")) {
        title = clean.replace(/^#+\s+/, "");
        break;
      }
    }
    
    if (title === "AI Study Notes" && lines.length > 0) {
      const fallback = lines.find(l => l.trim().length > 0);
      if (fallback) {
        title = fallback.trim().replace(/[*_~`]/g, "").substring(0, 50);
      }
    }

    const modeLabels: Record<string, string> = {
      chat: "General Chat",
      notes: "Super Notes (सुपर नोट्स)",
      image_generator: "AI Image Generator",
      recall: "Active Recall Practice",
      mind_map: "Mind Map (माइंड मैप)"
    };

    setPdfData({
      title,
      language,
      mode: modeLabels[assistantMode] || "Study Notes",
      text,
      date: dateStr,
      fontStyle
    });
  };

  // Send query to Express proxy
  const handleSendMessage = async (customText?: string) => {
    const textToSend = customText || inputMessage;
    if (!textToSend.trim() || isLoading) return;

    if (!customText) setInputMessage("");

    // Update state with user message
    const updatedMessages = [...messages, { role: "user", parts: [{ text: textToSend }] } as ChatMessage];
    setMessages(updatedMessages);
    setIsLoading(true);

    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: textToSend,
          language: language,
          history: updatedMessages.slice(0, -1), // pass previous messages for chat history context
          mode: assistantMode,
          styleImage: uploadedStyleImage
        })
      });

      if (!response.ok) {
        let errMsg = "Failed to receive response from AI study assistant.";
        try {
          const errData = await response.json();
          if (errData && errData.error) {
            errMsg = errData.error;
            if (errData.isQuotaError && errData.solution) {
              errMsg = `⚠️ **API Quota Exceeded**\n\n${errData.error}\n\n💡 **Solution:** ${errData.solution}`;
            } else if (errData.isUnavailableError && errData.solution) {
              errMsg = `⚡ **AI Model High Demand (503)**\n\n${errData.error}\n\n💡 **Solution:** ${errData.solution}`;
            }
          }
        } catch (_) {}
        throw new Error(errMsg);
      }

      const data = await response.json();
      if (data.text) {
        setMessages([...updatedMessages, { role: "model", parts: [{ text: data.text }] }]);

        // Record AI chat response/reaction to solvedSessions
        const record: SolvedSession = {
          id: `session-${Date.now()}`,
          date: new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
          subject: "AI Assistant",
          topic: textToSend.substring(0, 40) + (textToSend.length > 40 ? "..." : ""),
          examName: "AI Chat Interaction",
          language: language,
          mode: "notes",
          notes: [data.text],
          questions: []
        };
        setSolvedSessions([record, ...solvedSessions]);
      } else {
        throw new Error("Received empty response from the AI model.");
      }
    } catch (error: any) {
      console.error(error);
      setMessages([
        ...updatedMessages,
        {
          role: "model",
          parts: [{ text: `Sorry, I encountered an error: ${error.message || "Failed to fetch response."}` }]
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearChat = () => {
    if (confirm("Are you sure you want to clear your conversation?")) {
      setMessages([
        {
          role: "model",
          parts: [
            {
              text: "Conversation cleared. Ask me a new query to start studying!"
            }
          ]
        }
      ]);
    }
  };

  return (
    <div className={`rounded-3xl p-6 shadow-sm flex flex-col justify-between gap-5 max-w-4xl mx-auto min-h-[640px] border transition-all duration-300 ${isDark ? "bg-[#161B22] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-800"}`}>
      {/* Header section with branding and language selector */}
      <div className={`border-b pb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 ${isDark ? "border-slate-800" : "border-slate-100"}`}>
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${isDark ? "bg-indigo-950/40 border-indigo-900 text-indigo-400" : "bg-indigo-50 border-indigo-100 text-indigo-600"}`}>
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h3 className={`font-black text-sm uppercase tracking-wider flex items-center gap-2 ${isDark ? "text-slate-100" : "text-black"}`}>
              AI Study Assistant
              <span className={`px-2 py-0.5 text-[9px] rounded-full uppercase font-black tracking-wide border ${isDark ? "bg-indigo-950/60 text-indigo-300 border-indigo-900" : "bg-indigo-50 text-indigo-700 border-indigo-100"}`}>
                Active Proxy
              </span>
              <button
                type="button"
                onClick={() => setShowGeneratedCalendar(true)}
                className={`p-1.5 rounded-xl flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider cursor-pointer transition-all active:scale-95 border ${isDark ? "bg-indigo-950/40 hover:bg-indigo-950/80 text-indigo-300 border-indigo-900" : "bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200"}`}
                title="Open Study Record Calendar"
              >
                <Calendar className="w-3.5 h-3.5" /> Calendar
              </button>
            </h3>
            <p className={`text-xs font-bold ${isDark ? "text-slate-400" : "text-slate-500"}`}>Ask anything in English or regional Indian languages</p>
          </div>
        </div>

        {/* Language selector dropdown */}
        <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border self-start sm:self-auto shrink-0 transition-colors ${isDark ? "bg-slate-900 border-slate-800 text-slate-200" : "bg-slate-50 border-slate-200 text-black"}`}>
          <Globe className="w-4 h-4 text-slate-500" />
          <select
            className={`bg-transparent text-xs font-black outline-none cursor-pointer focus:ring-0 border-none ${isDark ? "text-white" : "text-black"}`}
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {indianLanguages.map((lang) => (
              <option key={`lang-${lang}`} value={lang} className={`font-semibold ${isDark ? "text-white bg-slate-900" : "text-black bg-white"}`}>
                {lang}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Mode selection tabs */}
      <div className={`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 p-1 rounded-2xl border ${isDark ? "bg-slate-900 border-slate-800" : "bg-slate-100 border-slate-200/50"}`}>
        <button
          onClick={() => setAssistantMode("chat")}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
            assistantMode === "chat"
              ? (isDark ? "bg-[#161B22] text-white shadow-sm border border-slate-800" : "bg-white text-black shadow-sm")
              : (isDark ? "text-slate-400 hover:text-slate-200" : "text-slate-500 hover:text-black")
          }`}
        >
          <Bot className="w-3.5 h-3.5 text-indigo-600" />
          <span>General Chat</span>
        </button>

        <button
          onClick={() => setAssistantMode("notes")}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
            assistantMode === "notes"
              ? (isDark ? "bg-[#161B22] text-white shadow-sm border border-slate-800" : "bg-white text-black shadow-sm")
              : (isDark ? "text-slate-400 hover:text-slate-200" : "text-slate-500 hover:text-black")
          }`}
        >
          <FileText className="w-3.5 h-3.5 text-emerald-600" />
          <span>Super Notes</span>
        </button>

        <button
          onClick={() => setAssistantMode("mind_map")}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
            assistantMode === "mind_map"
              ? (isDark ? "bg-[#161B22] text-white shadow-sm border border-slate-800" : "bg-white text-black shadow-sm")
              : (isDark ? "text-slate-400 hover:text-slate-200" : "text-slate-500 hover:text-black")
          }`}
        >
          <Brain className="w-3.5 h-3.5 text-purple-600 animate-pulse" />
          <span>Mind Map</span>
        </button>

        <button
          onClick={() => setAssistantMode("image_generator")}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
            assistantMode === "image_generator"
              ? (isDark ? "bg-[#161B22] text-white shadow-sm border border-slate-800" : "bg-white text-black shadow-sm")
              : (isDark ? "text-slate-400 hover:text-slate-200" : "text-slate-500 hover:text-black")
          }`}
        >
          <Image className="w-3.5 h-3.5 text-amber-500" />
          <span>Image Generator</span>
        </button>

        <button
          onClick={() => setAssistantMode("recall")}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
            assistantMode === "recall"
              ? (isDark ? "bg-[#161B22] text-white shadow-sm border border-slate-800" : "bg-white text-black shadow-sm")
              : (isDark ? "text-slate-400 hover:text-slate-200" : "text-slate-500 hover:text-black")
          }`}
        >
          <Brain className="w-3.5 h-3.5 text-rose-500" />
          <span>Active Recall</span>
        </button>

        <button
          type="button"
          onClick={() => setAssistantMode("mcq")}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
            assistantMode === "mcq"
              ? (isDark ? "bg-[#161B22] text-white shadow-sm border border-slate-800" : "bg-white text-black shadow-sm")
              : (isDark ? "text-slate-400 hover:text-slate-200" : "text-slate-500 hover:text-black")
          }`}
        >
          <HelpCircle className="w-3.5 h-3.5 text-indigo-600" />
          <span>MCQ Generator</span>
        </button>
      </div>

      {/* Messages rendering frame */}
      {assistantMode !== "mcq" ? (
        <>
          <div className={`flex-1 overflow-y-auto space-y-4 pr-1 p-4 rounded-2xl border min-h-[320px] max-h-[440px] transition-colors ${isDark ? "bg-[#0d1117] border-slate-800" : "bg-slate-50 border-slate-100"}`}>
            {messages.map((msg, idx) => {
              const isAi = msg.role === "model";
              return (
                <div
                  key={`msg-${idx}`}
                  className={`flex gap-3 max-w-[85%] ${isAi ? "mr-auto" : "ml-auto flex-row-reverse"}`}
                >
                  <div
                    className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center border text-xs ${
                      isAi
                        ? (isDark ? "bg-[#161B22] border-slate-800 text-indigo-400" : "bg-white border-slate-200 text-slate-700 shadow-sm")
                        : "bg-indigo-600 border-indigo-600 text-white"
                    }`}
                  >
                    {isAi ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
                  </div>

                  <div
                    className={`p-4 rounded-2xl shadow-xs leading-relaxed text-xs md:text-sm ${
                      isAi
                        ? (isDark ? "bg-[#161B22] text-slate-100 border border-slate-800 rounded-tl-none w-full" : "bg-white text-slate-800 border border-slate-200/80 rounded-tl-none w-full")
                        : "bg-indigo-600 text-white rounded-tr-none font-semibold"
                    }`}
                  >
                    {isAi ? (
                      <div className="flex flex-col gap-2 w-full">
                        {/* Tabs for switching between raw notes and visual mind map */}
                        {(() => {
                          const tree = parseTextToMindMap(msg.parts[0].text);
                          const hasMindMap = !!tree;
                          const showMindMap = !!expandedMindMaps[idx];
                          return (
                            <>
                              {hasMindMap && (
                                <div className={`flex gap-1 p-0.5 rounded-lg border mb-1 w-fit ${isDark ? "bg-slate-900 border-slate-800" : "bg-slate-100 border-slate-200/50"}`}>
                                  <button
                                    type="button"
                                    onClick={() => setExpandedMindMaps(prev => ({ ...prev, [idx]: false }))}
                                    className={`px-2.5 py-1 rounded-md text-[10px] font-black transition-all flex items-center gap-1 cursor-pointer ${
                                      !showMindMap
                                        ? (isDark ? "bg-[#161B22] text-indigo-400 shadow-xs border border-slate-800" : "bg-white text-indigo-700 shadow-xs")
                                        : (isDark ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-black")
                                    }`}
                                  >
                                    <FileText className="w-3 h-3" />
                                    <span>Notes Text</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setExpandedMindMaps(prev => ({ ...prev, [idx]: true }))}
                                    className={`px-2.5 py-1 rounded-md text-[10px] font-black transition-all flex items-center gap-1 cursor-pointer ${
                                      showMindMap
                                        ? (isDark ? "bg-[#161B22] text-indigo-400 shadow-xs border border-slate-800" : "bg-white text-indigo-700 shadow-xs")
                                        : (isDark ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-black")
                                    }`}
                                  >
                                    <Brain className="w-3 h-3 text-indigo-600" />
                                    <span>Visual Mind Map</span>
                                  </button>
                                </div>
                              )}

                              {showMindMap && tree ? (
                                <div className="w-full overflow-hidden">
                                  {renderVisualMindMap(tree)}
                                </div>
                              ) : (
                                <div className={`markdown-body space-y-2 ${isDark ? "text-slate-200" : "text-slate-800"}`}>
                                  <Markdown
                                    components={{
                                      h1: ({node, ...props}) => <h1 className={`text-sm font-black mt-4 mb-2 uppercase tracking-wide border-b pb-1 ${isDark ? "text-white border-slate-800" : "text-black border-slate-100"}`} {...props} />,
                                      h2: ({node, ...props}) => <h2 className={`text-xs font-extrabold mt-3 mb-1 ${isDark ? "text-indigo-400" : "text-indigo-700"}`} {...props} />,
                                      h3: ({node, ...props}) => <h3 className={`text-[11px] font-extrabold mt-2 mb-0.5 ${isDark ? "text-slate-200" : "text-slate-700"}`} {...props} />,
                                      p: ({node, ...props}) => <p className={`mb-2 leading-relaxed text-xs font-bold ${isDark ? "text-slate-300" : "text-slate-800"}`} {...props} />,
                                      ul: ({node, ...props}) => <ul className={`list-disc pl-4 mb-2 space-y-1 text-xs font-bold ${isDark ? "text-slate-300" : "text-slate-800"}`} {...props} />,
                                      ol: ({node, ...props}) => <ol className={`list-decimal pl-4 mb-2 space-y-1 text-xs font-bold ${isDark ? "text-slate-300" : "text-slate-800"}`} {...props} />,
                                      li: ({node, ...props}) => <li className={`text-xs leading-relaxed ${isDark ? "text-slate-300" : "text-slate-800"}`} {...props} />,
                                      strong: ({node, ...props}) => <strong className={`font-extrabold ${isDark ? "text-indigo-400" : "text-indigo-800"}`} {...props} />,
                                      blockquote: ({node, ...props}) => (
                                        <div className={`border-l-4 p-4 rounded-r-2xl my-3 text-xs font-bold leading-relaxed shadow-3xs ${isDark ? "border-amber-600 bg-amber-950/20 text-amber-200" : "border-amber-500 bg-amber-50/50 text-amber-900"}`}>
                                          {props.children}
                                        </div>
                                      ),
                                      table: ({node, ...props}) => (
                                        <div className={`overflow-x-auto my-4 rounded-2xl border shadow-3xs ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                                          <table className={`min-w-full divide-y border-collapse ${isDark ? "divide-slate-800" : "divide-slate-200"}`} {...props} />
                                        </div>
                                      ),
                                      thead: ({node, ...props}) => <thead className={`font-black text-[11px] ${isDark ? "bg-slate-900 text-white" : "bg-slate-50 text-black"}`} {...props} />,
                                      tbody: ({node, ...props}) => <tbody className={`divide-y ${isDark ? "divide-slate-800 bg-[#0d1117]" : "divide-slate-100 bg-white"}`} {...props} />,
                                      tr: ({node, ...props}) => <tr className={`hover:bg-slate-50/50 transition-colors ${isDark ? "hover:bg-slate-800/20" : ""}`} {...props} />,
                                      th: ({node, ...props}) => <th className={`px-3.5 py-2.5 text-left font-extrabold uppercase tracking-wider ${isDark ? "text-slate-300" : "text-slate-700"}`} {...props} />,
                                      td: ({node, ...props}) => <td className={`px-3.5 py-2 text-xs font-medium ${isDark ? "text-slate-400" : "text-slate-600"}`} {...props} />,
                                      code: ({node, inline, className, children, ...props}: any) => {
                                        const match = /language-(\w+)/.exec(className || '');
                                        const codeContent = String(children).replace(/\n$/, '');
                                        if (!inline && match && match[1] === 'svg') {
                                          return (
                                            <div 
                                              className={`my-4 p-4 border rounded-3xl flex justify-center shadow-xs overflow-x-auto ${isDark ? "bg-[#0d1117] border-slate-800" : "bg-white border-slate-200"}`}
                                              dangerouslySetInnerHTML={{ __html: codeContent }}
                                            />
                                          );
                                        }
                                        return inline
                                          ? <code className={`px-1 py-0.5 rounded font-mono text-[11px] ${isDark ? "bg-slate-800 text-indigo-400" : "bg-slate-100 text-indigo-600"}`} {...props} />
                                          : <pre className="bg-slate-900 p-3 rounded-xl overflow-x-auto text-slate-200 font-mono text-[10px] my-2 border border-slate-800 w-full"><code {...props} /></pre>;
                                      }
                                    }}
                                  >
                                    {msg.parts[0].text}
                                  </Markdown>
                                </div>
                              )}
                            </>
                          );
                        })()}

                        {/* Action panel with Direct Download buttons */}
                        <div className={`flex flex-wrap justify-between items-center gap-2 mt-3 pt-2 border-t shrink-0 ${isDark ? "border-slate-800" : "border-slate-100/80"}`}>
                          <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider">
                            Direct Download
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDownloadTextNote(msg.parts[0].text)}
                              title="Download text file directly to storage"
                              className={`font-black py-1 px-2.5 rounded-lg text-[10px] flex items-center gap-1 transition-all cursor-pointer active:scale-95 border ${isDark ? "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700" : "bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200"}`}
                            >
                              <FileText className="w-3.5 h-3.5 text-emerald-500" />
                              <span>Text Note (.txt)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadMessagePDF(msg.parts[0].text, "handwriting")}
                              title="Download PDF in authentic handwriting font"
                              className={`font-black py-1 px-2.5 rounded-lg text-[10px] flex items-center gap-1 transition-all cursor-pointer active:scale-95 border ${isDark ? "bg-amber-950/50 hover:bg-amber-900/60 text-amber-300 border-amber-900" : "bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200"}`}
                            >
                              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                              <span>Handwriting PDF</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadMessagePDF(msg.parts[0].text, "standard")}
                              title="Download formatted standard PDF note"
                              className={`font-black py-1 px-2.5 rounded-lg text-[10px] flex items-center gap-1 transition-all cursor-pointer active:scale-95 border ${isDark ? "bg-indigo-950/40 hover:bg-indigo-950/80 text-indigo-300 border-indigo-900" : "bg-indigo-50 hover:bg-indigo-100 text-indigo-750 border-indigo-100"}`}
                            >
                              <Download className="w-3.5 h-3.5 text-indigo-500" />
                              <span>Standard PDF</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <span className="whitespace-pre-line text-xs font-black">{msg.parts[0].text}</span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Dynamic empty helper context */}
            {messages.length === 1 && (
              <div className="flex flex-col gap-4 py-8 px-4 text-center max-w-lg mx-auto">
                <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center mx-auto text-indigo-600 shadow-sm ${isDark ? "bg-[#161B22] border-slate-800" : "bg-white border-slate-200"}`}>
                  {assistantMode === "chat" && <Bot className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />}
                  {assistantMode === "notes" && <FileText className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />}
                  {assistantMode === "mind_map" && <Brain className="w-6 h-6 text-purple-600 dark:text-purple-400 animate-pulse" />}
                  {assistantMode === "image_generator" && <Image className="w-6 h-6 text-amber-500 dark:text-amber-400" />}
                  {assistantMode === "recall" && <Brain className="w-6 h-6 text-rose-500 dark:text-rose-400" />}
                </div>

                <div className="space-y-1">
                  <h4 className={`font-black text-sm uppercase tracking-wide ${isDark ? "text-white" : "text-black"}`}>
                    {assistantMode === "chat" && "Advanced Study Chatbot"}
                    {assistantMode === "notes" && "Super Note Maker (सुपर नोट्स)"}
                    {assistantMode === "mind_map" && "Visual Mind Map Maker (माइंड मैप)"}
                    {assistantMode === "image_generator" && "AI Image & Mind Map Generator"}
                    {assistantMode === "recall" && "Active Recall Simulator"}
                  </h4>
                  <p className={`text-xs font-bold leading-relaxed ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    {assistantMode === "chat" && "Clear your study doubts instantly. Request step-by-step math solutions, definitions, or code syntax."}
                    {assistantMode === "notes" && "Generates beautifully structured study notes comprising definitions, formulas, memory mnemonics, and test questions."}
                    {assistantMode === "mind_map" && "Generates a highly structured visual Mind Map outline of concepts, subtopics, and key connections."}
                    {assistantMode === "image_generator" && "Type any academic topic to generate study notes, custom-styled 16:9 images, diagrams, and visual mind maps instantly!"}
                    {assistantMode === "recall" && "Generates demanding questions based on your topic. Use active self-testing to lock concepts into long-term memory."}
                  </p>
                </div>

                <div className="space-y-2 mt-2">
                  <p className="text-[10px] text-slate-400 font-black tracking-wider uppercase text-left">Suggested Queries (Click to paste):</p>
                  <div className="grid grid-cols-1 gap-2 text-left">
                    {assistantMode === "chat" && [
                      "Explain photosynthesis with its chemical reaction formula",
                      "Why was the Battle of Haldighati significant in medieval history?",
                      "Write a clear explanation of Newton's third law of motion with examples"
                    ].map((sug) => (
                      <button
                        key={sug}
                        onClick={() => handleSendMessage(sug)}
                        className="p-3 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-all text-left text-slate-800 text-xs font-bold flex justify-between items-center group cursor-pointer"
                      >
                        <span className="truncate pr-4">{sug}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-black transition-colors shrink-0" />
                      </button>
                    ))}

                    {assistantMode === "notes" && [
                      "Detailed super notes on Indian Constitution Article 21",
                      "Create notes on French Revolution key timelines & outcomes",
                      "Advanced notes on React Hooks: useEffect and dependency arrays"
                    ].map((sug) => (
                      <button
                        key={sug}
                        onClick={() => handleSendMessage(sug)}
                        className="p-3 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-all text-left text-emerald-800 text-xs font-bold flex justify-between items-center group cursor-pointer"
                      >
                        <span className="truncate pr-4">{sug}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 transition-colors shrink-0" />
                      </button>
                    ))}

                    {assistantMode === "mind_map" && [
                      "Generate a visual mind map of Cellular Respiration steps",
                      "Create a detailed mind map outline for World War 1 causes",
                      "Mind map of Computer Networks OSI Model layers"
                    ].map((sug) => (
                      <button
                        key={sug}
                        onClick={() => handleSendMessage(sug)}
                        className="p-3 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-all text-left text-purple-800 text-xs font-bold flex justify-between items-center group cursor-pointer"
                      >
                        <span className="truncate pr-4">{sug}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-purple-600 transition-colors shrink-0" />
                      </button>
                    ))}

                    {assistantMode === "image_generator" && [
                      "Generate an educational image of a plant cell structure with detailed labels",
                      "Draw a highly detailed historical diagram of Lothal dockyard with a mind map",
                      "Create a 16:9 diagram showing the rock cycle process in nature with a mind map"
                    ].map((sug) => (
                      <button
                        key={sug}
                        onClick={() => handleSendMessage(sug)}
                        className="p-3 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-all text-left text-amber-800 text-xs font-bold flex justify-between items-center group cursor-pointer"
                      >
                        <span className="truncate pr-4">{sug}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-500 transition-colors shrink-0" />
                      </button>
                    ))}

                    {assistantMode === "recall" && [
                      "Test me with 3 active recall questions on cell division mitosis",
                      "Active recall drill on Indus Valley Civilisation towns",
                      "Challenging recall questions on JavaScript closure and scope"
                    ].map((sug) => (
                      <button
                        key={sug}
                        onClick={() => handleSendMessage(sug)}
                        className="p-3 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-all text-left text-rose-800 text-xs font-bold flex justify-between items-center group cursor-pointer"
                      >
                        <span className="truncate pr-4">{sug}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-rose-500 transition-colors shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Beautiful study assistant loader */}
            {isLoading && (
              <div className="flex gap-3 max-w-[85%] mr-auto">
                <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 text-indigo-600 shrink-0 flex items-center justify-center shadow-xs">
                  <Bot className="w-4 h-4 animate-spin" />
                </div>
                <div className="bg-white border border-slate-200 p-4 rounded-2xl rounded-tl-none flex items-center gap-3 shadow-xs">
                  <div className="flex gap-1.5 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-bounce" style={{ animationDelay: "0ms" }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-bounce" style={{ animationDelay: "150ms" }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                  <span className="text-black text-xs font-black">AI study engine compiling your request...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Style reference thumbnail display when present */}
          {uploadedStyleImage && assistantMode === "image_generator" && (
            <div className="flex items-center gap-2 p-2 bg-amber-50 border border-amber-100 rounded-xl max-w-xs mb-2">
              <img src={uploadedStyleImage} alt="Style reference" className="w-10 h-10 object-cover rounded-md border border-amber-200" />
              <div className="flex-1 min-w-0">
                <p className="text-[10px] text-amber-800 font-black truncate">{uploadedStyleImageName || "Style Reference"}</p>
                <span className="text-[8px] text-amber-600 block font-bold">Matching visual style</span>
              </div>
              <button 
                onClick={() => {
                  setUploadedStyleImage(null);
                  setUploadedStyleImageName(null);
                }}
                className="text-amber-700 hover:text-black p-1 bg-white/60 rounded-full animate-pulse"
                title="Remove Reference"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* Input box form */}
          <div className="flex gap-3 items-center">
            <button
              onClick={handleClearChat}
              className="p-3 bg-slate-100 border border-slate-200 hover:bg-slate-200 rounded-2xl text-slate-600 hover:text-black transition-colors cursor-pointer shrink-0"
              title="Clear Conversation History"
            >
              <Trash2 className="w-4.5 h-4.5" />
            </button>

            {assistantMode === "image_generator" && (
              <div>
                <input
                  type="file"
                  accept="image/*"
                  id="style-img-file-picker"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setUploadedStyleImageName(file.name);
                      const reader = new FileReader();
                      reader.onloadend = () => {
                        setUploadedStyleImage(reader.result as string);
                      };
                      reader.readAsDataURL(file);
                    }
                  }}
                />
                <label
                  htmlFor="style-img-file-picker"
                  className="p-3 bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-700 rounded-2xl transition-colors cursor-pointer shrink-0 flex items-center justify-center"
                  title="Upload reference style image"
                >
                  <Image className="w-4.5 h-4.5" />
                </label>
              </div>
            )}

            <div className="flex-1 flex gap-2 bg-slate-50 border border-slate-200 rounded-2xl p-2 items-center">
              <input
                type="text"
                placeholder={
                  assistantMode === "chat"
                    ? `Ask anything in ${language}...`
                    : assistantMode === "notes"
                      ? `Enter a topic for Super Notes in ${language}...`
                      : assistantMode === "mind_map"
                        ? `Enter a topic for Visual Mind Map in ${language}...`
                        : assistantMode === "image_generator"
                          ? `Enter a topic to generate 16:9 image & mind map...`
                          : `Enter a topic for Active Recall practice in ${language}...`
                }
                className="flex-1 bg-transparent text-black text-xs md:text-sm font-bold outline-none px-3 placeholder:text-slate-400"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSendMessage();
                }}
              />
              <button
                onClick={() => handleSendMessage()}
                disabled={!inputMessage.trim() || isLoading}
                className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-200 disabled:text-slate-400 px-4 py-2.5 rounded-xl text-white font-black text-xs transition-all active:scale-95 shrink-0 flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className={`flex-1 overflow-y-auto pr-1 p-4 rounded-2xl border min-h-[320px] max-h-[440px] flex flex-col justify-between transition-colors ${isDark ? "bg-[#0d1117] border-slate-800" : "bg-slate-50 border-slate-100"}`}>
          {mcqs.length === 0 ? (
            <div className="space-y-4 my-auto max-w-md mx-auto w-full">
              <div className="text-center space-y-2">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto shadow-sm border ${isDark ? "bg-indigo-950/40 border-indigo-900 text-indigo-400" : "bg-indigo-50 border-indigo-100 text-indigo-600"}`}>
                  <Sparkles className="w-6 h-6 animate-pulse" />
                </div>
                <h4 className={`font-extrabold text-sm uppercase tracking-wider ${isDark ? "text-white" : "text-black"}`}>AI MCQ Question Generator</h4>
                <p className={`text-xs font-bold ${isDark ? "text-slate-400" : "text-slate-500"}`}>Generate customized questions with instant answers &amp; explanations</p>
              </div>

              <div className={`rounded-2xl p-4 space-y-3 shadow-xs border ${isDark ? "bg-[#161B22] border-slate-800" : "bg-white border-slate-200/80"}`}>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400 uppercase font-black">Subject Name</label>
                    <input
                      type="text"
                      placeholder="e.g. History, Coding"
                      className={`w-full border rounded-xl py-2 px-3 text-xs font-semibold outline-none focus:border-indigo-500 ${isDark ? "bg-slate-900 border-slate-800 text-white placeholder:text-slate-500" : "bg-slate-50 border-slate-200 text-black placeholder:text-slate-400"}`}
                      value={mcqSubject}
                      onChange={(e) => setMcqSubject(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400 uppercase font-black">Topic Name</label>
                    <input
                      type="text"
                      placeholder="e.g. World War 2, Functions"
                      className={`w-full border rounded-xl py-2 px-3 text-xs font-semibold outline-none focus:border-indigo-500 ${isDark ? "bg-slate-900 border-slate-800 text-white placeholder:text-slate-500" : "bg-slate-50 border-slate-200 text-black placeholder:text-slate-400"}`}
                      value={mcqTopic}
                      onChange={(e) => setMcqTopic(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400 uppercase font-black">Exam Target Name</label>
                    <input
                      type="text"
                      placeholder="e.g. CBSE Class 12, JEE"
                      className={`w-full border rounded-xl py-2 px-3 text-xs font-semibold outline-none focus:border-indigo-500 ${isDark ? "bg-slate-900 border-slate-800 text-white placeholder:text-slate-500" : "bg-slate-50 border-slate-200 text-black placeholder:text-slate-400"}`}
                      value={mcqExam}
                      onChange={(e) => setMcqExam(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400 uppercase font-black">Language (भाषा)</label>
                    <select
                      className={`w-full border rounded-xl py-2 px-3 text-xs font-semibold outline-none focus:border-indigo-500 ${isDark ? "bg-slate-900 border-slate-800 text-white" : "bg-slate-50 border-slate-200 text-black"}`}
                      value={mcqLanguage}
                      onChange={(e) => setMcqLanguage(e.target.value)}
                    >
                      {indianLanguages.map((lang) => (
                        <option key={lang} value={lang} className={isDark ? "bg-slate-900 text-white" : "bg-white text-black"}>
                          {lang}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 uppercase font-black">Number of MCQs (प्रश्नों की संख्या)</label>
                  <div className="flex gap-2">
                    {[10, 20, 30, 50].map((num) => (
                      <button
                        key={num}
                        onClick={() => setMcqCount(num)}
                        className={`flex-1 py-1.5 rounded-xl border text-xs font-black transition-all cursor-pointer ${
                          mcqCount === num
                            ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                            : (isDark ? "bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800" : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100")
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={handleGenerateMCQs}
                  disabled={isGeneratingMcq || !mcqSubject.trim() || !mcqTopic.trim()}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-200 disabled:text-slate-400 text-white py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  {isGeneratingMcq ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-200" /> Generating MCQs with AI...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-yellow-300" /> Generate Questions
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Score Indicator & Toolbar */}
              <div className={`flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border p-4 rounded-2xl ${isDark ? "bg-indigo-950/20 border-indigo-900" : "bg-indigo-50/50 border-indigo-100"}`}>
                <div>
                  <h4 className={`font-black text-xs uppercase tracking-widest ${isDark ? "text-slate-100" : "text-black"}`}>MCQ Question Deck</h4>
                  <p className={`text-[10px] font-semibold mt-0.5 ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    Click options to check your knowledge instantly. Your progress is auto-saved.
                  </p>
                </div>
                <span className={`px-3 py-1 rounded-xl text-xs font-black shadow-xs shrink-0 border ${isDark ? "bg-emerald-950 text-emerald-300 border-emerald-900" : "bg-emerald-500 text-white border-emerald-600"}`}>
                  Total Score: {Object.entries(selectedAnswers).filter(([idx, ansIdx]) => mcqs[parseInt(idx)].correctIndex === ansIdx).length} / {mcqs.length} answered ({Object.keys(selectedAnswers).length} completed)
                </span>
              </div>

              {/* 1. SARE MCQ PAHLE SERIALWISE WITH OPTION RAHE */}
              <div className={`border rounded-3xl p-5 md:p-6 shadow-xs space-y-6 transition-all ${isDark ? "bg-[#161B22] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-800"}`}>
                <h3 className={`text-xs font-black uppercase tracking-wider flex items-center gap-1.5 border-b pb-3 ${isDark ? "text-slate-200 border-slate-800" : "text-slate-800 border-slate-100"}`}>
                  <ListOrdered className="w-4.5 h-4.5 text-indigo-600" /> Multiple Choice Questions (बहुविकल्पीय प्रश्न)
                </h3>
                <div className={`space-y-6 divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
                  {mcqs.map((q, idx) => {
                    const isAnswered = selectedAnswers[idx] !== undefined;
                    const selectedOptionIdx = selectedAnswers[idx];
                    return (
                      <div key={`mcq-item-${idx}`} className={`${idx > 0 ? "pt-5" : ""} space-y-3`}>
                        <p className={`font-extrabold text-sm md:text-base leading-snug ${isDark ? "text-white" : "text-black"}`}>
                          Q{idx + 1}. {q.questionText}
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {q.options.map((option, oIdx) => {
                            const isSelected = selectedOptionIdx === oIdx;
                            const isCorrect = q.correctIndex === oIdx;
                            
                            let btnStyle = isDark 
                              ? "bg-slate-900/60 border-slate-800 text-slate-300 hover:bg-slate-800 cursor-pointer" 
                              : "bg-slate-50 border-slate-200 text-black hover:bg-slate-100 cursor-pointer";
                            if (isAnswered) {
                              if (isSelected) {
                                btnStyle = isCorrect 
                                  ? (isDark ? "bg-emerald-950/60 border-emerald-500 text-emerald-300 font-bold shadow-xs" : "bg-emerald-50 border-emerald-500 text-emerald-900 font-bold shadow-xs") 
                                  : (isDark ? "bg-rose-950/60 border-rose-500 text-rose-300 font-bold shadow-xs" : "bg-rose-50 border-rose-500 text-rose-900 font-bold shadow-xs");
                              } else if (isCorrect) {
                                btnStyle = isDark 
                                  ? "bg-emerald-950/40 border-emerald-500 text-emerald-300 font-bold" 
                                  : "bg-emerald-50/70 border-emerald-500 text-emerald-900 font-bold";
                              } else {
                                btnStyle = isDark 
                                  ? "bg-slate-900/20 border-slate-800 text-slate-600 cursor-not-allowed" 
                                  : "bg-slate-50/30 border-slate-100 text-slate-400 cursor-not-allowed";
                              }
                            }

                            return (
                              <button
                                key={`option-${idx}-${oIdx}`}
                                disabled={isAnswered}
                                onClick={() => {
                                  setSelectedAnswers({ ...selectedAnswers, [idx]: oIdx });
                                }}
                                className={`p-3 border rounded-xl text-left text-xs md:text-sm font-semibold transition-all flex items-center gap-2.5 ${btnStyle}`}
                              >
                                <span className={`w-5.5 h-5.5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 shadow-3xs border ${isDark ? "bg-slate-950 border-slate-800 text-white" : "bg-white border-slate-200 text-black"}`}>
                                  {String.fromCharCode(65 + oIdx)}
                                </span>
                                <span className="flex-1 leading-snug">{option}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 2. ANSWER KEY (1.A 2.B) FORMAT ME */}
              <div className={`border rounded-3xl p-5 shadow-xs space-y-3 ${isDark ? "bg-[#161B22] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-800"}`}>
                <h3 className={`text-xs font-black uppercase tracking-wider flex items-center gap-1.5 border-b pb-2 ${isDark ? "text-slate-200 border-slate-800" : "text-slate-800 border-slate-100"}`}>
                  <CheckCircle2 className="w-4.5 h-4.5 text-indigo-600" /> Answer Key (उत्तर कुंजी)
                </h3>
                <div className={`flex flex-wrap gap-x-6 gap-y-3.5 font-mono text-xs font-bold p-4 rounded-2xl border ${isDark ? "text-indigo-300 bg-indigo-950/20 border-indigo-900/50" : "text-indigo-700 bg-indigo-50/30 border-indigo-100/50"}`}>
                  {mcqs.map((q, idx) => (
                    <span key={`ans-key-${idx}`} className={`flex items-center gap-1.5 border px-2.5 py-1 rounded-xl shadow-3xs ${isDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                      <span className="text-slate-500">{idx + 1}.</span>
                      <span className={`font-black text-sm ${isDark ? "text-indigo-400" : "text-indigo-600"}`}>
                        {String.fromCharCode(65 + q.correctIndex)}
                      </span>
                    </span>
                  ))}
                </div>
              </div>

              {/* 3. EXPLORE DETAILS WITH CORRECT ANSWERS & EXPLANATIONS */}
              <div className={`border rounded-3xl p-5 md:p-6 shadow-xs space-y-4 ${isDark ? "bg-[#161B22] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-800"}`}>
                <h3 className={`text-xs font-black uppercase tracking-wider flex items-center gap-1.5 border-b pb-2 ${isDark ? "text-slate-200 border-slate-800" : "text-slate-800 border-slate-100"}`}>
                  <Sparkles className="w-4.5 h-4.5 text-indigo-600" /> Explore & Explanations (सटीक व्याख्या सहित)
                </h3>
                <div className="space-y-4 max-h-[450px] overflow-y-auto pr-2">
                  {mcqs.map((q, idx) => (
                    <div key={`explore-${idx}`} className={`p-4 rounded-2xl space-y-2.5 transition-colors border ${isDark ? "bg-slate-900/60 border-slate-800 hover:bg-slate-800 text-slate-100" : "bg-slate-50/50 border-slate-200/80 hover:bg-slate-50 text-slate-800"}`}>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <h4 className={`font-extrabold text-xs leading-normal flex-1 ${isDark ? "text-slate-200" : "text-slate-800"}`}>
                          Q{idx + 1}. {q.questionText}
                        </h4>
                        <span className={`border px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wider shrink-0 uppercase self-start sm:self-center ${isDark ? "bg-emerald-950 text-emerald-300 border-emerald-900" : "bg-emerald-50 text-emerald-800 border border-emerald-200"}`}>
                          Answer: {String.fromCharCode(65 + q.correctIndex)}
                        </span>
                      </div>
                      <div className={`border-t pt-2 text-xs leading-relaxed font-semibold ${isDark ? "border-slate-800 text-slate-400" : "border-slate-200/60 text-slate-600"}`}>
                        <p className={`font-black text-[10px] uppercase tracking-wider mb-1 ${isDark ? "text-indigo-400" : "text-indigo-700"}`}>Explanation / व्याख्या:</p>
                        {q.explanation}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  onClick={() => {
                    if (confirm("Reset current MCQ progress? This will clear all answered questions but keep the deck.")) {
                      setSelectedAnswers({});
                    }
                  }}
                  className={`flex-1 border py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-3xs ${isDark ? "border-slate-800 bg-[#161B22] hover:bg-slate-800 text-slate-300" : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"}`}
                >
                  <RotateCcw className="w-4 h-4" /> Reset Progress
                </button>

                <button
                  onClick={handleDownloadMcqPDF}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs"
                >
                  <Download className="w-4 h-4" /> Download MCQ PDF
                </button>

                <button
                  onClick={() => {
                    if (confirm("Clear current questions and generate a new deck?")) {
                      setMcqs([]);
                      setSelectedAnswers({});
                    }
                  }}
                  className={`flex-1 border py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-3xs ${isDark ? "border-rose-900/60 bg-rose-950/20 hover:bg-rose-950/40 text-rose-300" : "border-rose-200 bg-rose-50/50 hover:bg-rose-50 text-rose-700"}`}
                >
                  <Trash2 className="w-4 h-4" /> Clear & Start New
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Hidden element designed for high-fidelity PDF rendering with zero clipping */}
      {pdfData && (
        <div style={{ position: "absolute", left: "-9999px", top: "-9999px" }}>
          <div 
            ref={pdfContainerRef} 
            style={{
              padding: "24px 28px",
              backgroundColor: "#ffffff",
              color: "#1e293b",
              width: "794px",
              fontFamily: "system-ui, -apple-system, sans-serif",
              lineHeight: "1.65",
              boxSizing: "border-box"
            }}
          >
            {(() => {
              const tree = parseTextToMindMap(pdfData.text);
              return (
                <div style={{ width: "100%", boxSizing: "border-box" }}>
                  <style>{`
                    @import url('https://fonts.googleapis.com/css2?family=Kalam:wght@400;700&display=swap');
                    h1, h2, h3, h4, h5, h6, table, blockquote, pre, svg, tr, td, img, .avoid-break {
                      page-break-inside: avoid !important;
                      break-inside: avoid !important;
                    }
                    p, li {
                      page-break-inside: auto !important;
                      break-inside: auto !important;
                    }
                    * {
                      word-break: break-word !important;
                      word-wrap: break-word !important;
                      overflow-wrap: break-word !important;
                    }
                    .pdf-handwriting-container {
                      font-family: 'Kalam', cursive, sans-serif !important;
                    }
                  `}</style>

                  {/* Header Banner */}
                  <div style={{ 
                    border: "3px double #dc2626", 
                    padding: "14px 18px", 
                    borderRadius: "14px", 
                    position: "relative", 
                    marginBottom: "16px", 
                    display: "flex", 
                    justifyContent: "space-between", 
                    alignItems: "center",
                    backgroundColor: "#fffdfa"
                  }}>
                    <span style={{ color: "#dc2626", fontSize: "22px", fontWeight: "900", fontFamily: "serif" }}>★</span>
                    <h1 style={{ 
                      fontSize: "20px", 
                      fontWeight: "900", 
                      color: "#1e3a8a", 
                      textTransform: "uppercase", 
                      textAlign: "center", 
                      margin: 0, 
                      flex: 1, 
                      letterSpacing: "0.5px",
                      fontFamily: "system-ui, sans-serif"
                    }}>
                      {pdfData.title}
                    </h1>
                    <span style={{ color: "#dc2626", fontSize: "20px", fontWeight: "900", fontFamily: "serif" }}>★</span>
                  </div>

                  {/* Metadata Information Strip */}
                  <div style={{ display: "flex", gap: "10px", marginBottom: "20px", fontSize: "11px", fontWeight: "bold", color: "#475569" }}>
                    <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", padding: "6px 12px", borderRadius: "8px" }}>
                      <span style={{ color: "#94a3b8", textTransform: "uppercase", marginRight: "4px" }}>LANGUAGE:</span> {pdfData.language}
                    </div>
                    <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", padding: "6px 12px", borderRadius: "8px" }}>
                      <span style={{ color: "#94a3b8", textTransform: "uppercase", marginRight: "4px" }}>MODE:</span> {pdfData.mode}
                    </div>
                    <div style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", padding: "6px 12px", borderRadius: "8px" }}>
                      <span style={{ color: "#94a3b8", textTransform: "uppercase", marginRight: "4px" }}>DATE:</span> {pdfData.date}
                    </div>
                  </div>

                  {/* Visual Mind Map Card if bullet list outline detected */}
                  {tree && (
                    <div className="avoid-break" style={{ backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", padding: "20px", borderRadius: "14px", marginBottom: "20px", pageBreakInside: "avoid" }}>
                      <h3 style={{ fontSize: "12px", fontWeight: "900", color: "#1e3a8a", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: "12px", display: "flex", alignItems: "center", gap: "6px" }}>
                        <Brain className="w-4 h-4" style={{ color: "#dc2626" }} /> Study Mind Map (विजुअल माइंड मैप)
                      </h3>
                      {renderVisualMindMap(tree, true)}
                    </div>
                  )}

                  {/* Complete Generated Notes Markdown Content (100% full content rendered without cutoffs) */}
                  <div 
                    className={pdfData?.fontStyle === "handwriting" ? "pdf-handwriting-container" : ""}
                    style={{ color: "#1e293b", fontSize: "13px", display: "flex", flexDirection: "column", gap: "14px" }}
                  >
                    <Markdown
                      components={{
                        h1: ({node, children, ...props}) => {
                          return <h1 style={{ fontSize: "18px", fontWeight: "900", color: "#1e3a8a", marginTop: "20px", marginBottom: "10px", textTransform: "uppercase", borderBottom: "2px solid #e2e8f0", paddingBottom: "6px", pageBreakInside: "avoid" }} {...props}>{children}</h1>;
                        },
                        h2: ({node, children, ...props}) => {
                          return <h2 style={{ fontSize: "14px", fontWeight: "900", color: "#1e3a8a", marginTop: "16px", marginBottom: "8px", borderLeft: "5px solid #dc2626", paddingLeft: "10px", pageBreakInside: "avoid" }} {...props}>{children}</h2>;
                        },
                        h3: ({node, children, ...props}) => {
                          return <h3 style={{ fontSize: "12px", fontWeight: "800", color: "#1e293b", marginTop: "12px", marginBottom: "6px", borderLeft: "3px solid #3b82f6", paddingLeft: "8px", pageBreakInside: "avoid" }} {...props}>{children}</h3>;
                        },
                        p: ({node, ...props}) => <p style={{ fontSize: "12.5px", lineHeight: "1.7", color: "#1e293b", marginBottom: "10px", fontWeight: "500", wordBreak: "break-word", overflowWrap: "break-word", wordWrap: "break-word" }} {...props} />,
                        ul: ({node, ...props}) => <ul style={{ listStyleType: "disc", paddingLeft: "24px", marginBottom: "10px", display: "flex", flexDirection: "column", gap: "6px" }} {...props} />,
                        ol: ({node, ...props}) => <ol style={{ listStyleType: "decimal", paddingLeft: "24px", marginBottom: "10px", display: "flex", flexDirection: "column", gap: "6px" }} {...props} />,
                        li: ({node, ...props}) => <li style={{ fontSize: "12px", lineHeight: "1.6", color: "#1e293b", fontWeight: "500" }} {...props} />,
                        strong: ({node, ...props}) => <strong style={{ color: "#000000", fontWeight: "900", backgroundColor: "#fffbeb", paddingLeft: "2px", paddingRight: "2px", borderRadius: "2px" }} {...props} />,
                        blockquote: ({node, ...props}) => (
                          <div style={{
                            borderLeft: "5px solid #dc2626",
                            backgroundColor: "#fff1f2",
                            padding: "14px 16px",
                            borderRadius: "0 12px 12px 0",
                            margin: "12px 0",
                            fontSize: "12.5px",
                            fontWeight: "700",
                            color: "#991b1b",
                            lineHeight: "1.6",
                            pageBreakInside: "avoid"
                          }}>
                            {props.children}
                          </div>
                        ),
                        table: ({node, ...props}) => (
                          <div style={{ overflowX: "auto", margin: "16px 0", borderRadius: "12px", border: "1px solid #e2e8f0", pageBreakInside: "avoid" }}>
                            <table style={{ width: "100%", borderCollapse: "collapse" }} {...props} />
                          </div>
                        ),
                        thead: ({node, ...props}) => <thead style={{ backgroundColor: "#fff1f2" }} {...props} />,
                        tbody: ({node, ...props}) => <tbody style={{ backgroundColor: "#ffffff" }} {...props} />,
                        tr: ({node, ...props}) => <tr style={{ borderBottom: "1px solid #f1f5f9" }} {...props} />,
                        th: ({node, ...props}) => <th style={{ padding: "10px 14px", textAlign: "left", fontSize: "11px", fontWeight: "900", textTransform: "uppercase", color: "#1e3a8a", backgroundColor: "#fff1f2", borderBottom: "2px solid #fda4af" }} {...props} />,
                        td: ({node, ...props}) => <td style={{ padding: "10px 14px", fontSize: "11.5px", fontWeight: "600", color: "#334155" }} {...props} />,
                        code: ({node, inline, className, children, ...props}: any) => {
                          const match = /language-(\w+)/.exec(className || '');
                          const codeContent = String(children).replace(/\n$/, '');
                          if (!inline && match && match[1] === 'svg') {
                            return (
                              <div 
                                className="avoid-break"
                                style={{
                                  margin: "16px 0",
                                  padding: "16px",
                                  backgroundColor: "#ffffff",
                                  border: "2px dashed #fca5a5",
                                  borderRadius: "16px",
                                  display: "flex",
                                  justifyContent: "center",
                                  overflowX: "auto",
                                  pageBreakInside: "avoid",
                                  breakInside: "avoid"
                                }}
                                dangerouslySetInnerHTML={{ __html: codeContent }}
                              />
                            );
                          }
                          return inline
                            ? <code style={{ backgroundColor: "#f1f5f9", paddingLeft: "4px", paddingRight: "4px", paddingTop: "2px", paddingBottom: "2px", borderRadius: "4px", color: "#e11d48", fontFamily: "monospace", fontSize: "11px", fontWeight: "700" }} {...props} />
                            : <pre style={{ backgroundColor: "#0f172a", padding: "12px", borderRadius: "12px", color: "#e2e8f0", fontFamily: "monospace", fontSize: "11px", marginTop: "8px", marginBottom: "8px", border: "1px solid #1e293b", whiteSpace: "pre-wrap", wordBreak: "break-all", width: "100%", pageBreakInside: "avoid" }}><code {...props} /></pre>;
                        }
                      }}
                    >
                      {pdfData.text}
                    </Markdown>
                  </div>

                  {/* Footer */}
                  <div style={{ borderTop: "1px solid #e2e8f0", paddingTop: "20px", marginTop: "40px", textAlign: "center", fontSize: "10px", color: "#94a3b8", fontWeight: "900", letterSpacing: "0.1em" }}>
                    STUDY SMART WITH SECTOGRAPH STUDY PLANNER • EXPORTED FROM YOUR AI WORKSPACE
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Today's Generated Activity Logs (recorded below chat option as requested) */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-4 max-w-4xl mx-auto mt-6">
        <div className="flex justify-between items-center pb-2 border-b border-slate-100">
          <h3 className="text-black text-xs font-black uppercase tracking-wider flex items-center gap-2">
            <History className="text-slate-500 w-4.5 h-4.5" /> Today's Generated Activity Logs (Daily Reset)
          </h3>
          <span className="text-slate-400 text-[9px] uppercase font-bold">Auto-Recorded on Workspace</span>
        </div>

        {(() => {
          const todayStr = new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
          const todaysSessions = solvedSessions.filter(
            (s) => s.date === todayStr || s.date.replace(/\s+/g, "") === todayStr.replace(/\s+/g, "")
          );

          if (todaysSessions.length === 0) {
            return (
              <div className="text-center py-6 text-slate-400 text-xs font-bold">
                <p>No questions or chats generated today. Start study command to log!</p>
              </div>
            );
          }

          return (
            <div className="space-y-2.5 max-h-[240px] overflow-y-auto">
              {todaysSessions.map((session) => (
                <div
                  key={session.id}
                  onClick={() => setViewingHistorySession(session)}
                  className="bg-slate-50 border border-slate-200 p-3 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 hover:border-slate-300 transition-all cursor-pointer group"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-[8px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded border ${
                        session.notes && session.notes.length > 0
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : "bg-indigo-50 text-indigo-700 border-indigo-150"
                      }`}>
                        {session.notes && session.notes.length > 0 ? "AI Chat Response" : "MCQ Test"}
                      </span>
                      <span className="bg-white text-slate-600 text-[8px] font-black py-0.5 px-2 rounded border border-slate-200">
                        {session.language}
                      </span>
                    </div>
                    <h4 className="text-black font-black text-xs truncate mt-0.5">
                      {session.subject} &rsaquo; {session.topic}
                    </h4>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[10px] font-extrabold text-indigo-600 group-hover:underline">View details</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSolvedSessions((prev) => prev.filter((s) => s.id !== session.id));
                      }}
                      className="text-slate-400 hover:text-rose-600 bg-white border border-slate-200 p-1.5 rounded-lg transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          );
        })()}
      </div>

      {/* Custom Detail Viewer Modal */}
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
              className="bg-white border border-slate-200 rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="border-b border-slate-100 p-5 flex justify-between items-center bg-white shrink-0">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className={`text-[10px] font-black py-0.5 px-2 rounded-md border ${
                      viewingHistorySession.notes && viewingHistorySession.notes.length > 0
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : "bg-indigo-50 text-indigo-700 border-indigo-100"
                    }`}>
                      {viewingHistorySession.notes && viewingHistorySession.notes.length > 0
                        ? "AI Response / Notes"
                        : "MCQ Test"}
                    </span>
                    <span className="bg-indigo-50 text-indigo-700 text-[10px] font-black py-0.5 px-2 rounded-md border border-indigo-100/30">
                      {viewingHistorySession.examName}
                    </span>
                    <span className="text-slate-400 text-[10px] font-bold">
                      {viewingHistorySession.date}
                    </span>
                  </div>
                  <h3 className="text-black font-black text-sm md:text-base leading-tight truncate">
                    {viewingHistorySession.subject} &rsaquo; {viewingHistorySession.topic}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingHistorySession(null)}
                  className="p-2 text-slate-400 hover:text-black hover:bg-slate-100 rounded-xl cursor-pointer transition-all shrink-0 ml-4"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Questions or Notes */}
              <div className="overflow-y-auto p-5 space-y-4 flex-1 bg-slate-50">
                {viewingHistorySession.notes && viewingHistorySession.notes.length > 0 ? (
                  <div className="space-y-3">
                    {viewingHistorySession.notes.map((note, idx) => {
                      const parsed = parseNoteToQA(note, idx, viewingHistorySession.language);
                      return (
                        <div
                          key={idx}
                          className="bg-white border border-slate-200 border-l-[4px] border-l-emerald-600 p-3.5 rounded-r-xl rounded-l-xs flex flex-col space-y-1.5 shadow-2xs"
                        >
                          {/* Line 1: Question */}
                          <div className="text-slate-900 font-bold text-xs md:text-sm leading-snug">
                            <span className="font-extrabold text-slate-900 mr-2">{parsed.qLabel}</span>
                            <span>{parsed.question}</span>
                          </div>

                          {/* Line 2: Answer in RED */}
                          <div className="text-red-600 font-extrabold text-xs md:text-sm leading-snug pt-0.5">
                            <span className="font-black text-red-700 mr-2">{parsed.aLabel}</span>
                            <span className="font-bold text-red-600">{parsed.answer}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  viewingHistorySession.questions.map((q, idx) => {
                    const uAns = q.userAnswerIndex;
                    const isCorrect = uAns === q.correctIndex;

                    return (
                      <div key={idx} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4 shadow-2xs">
                        <div className="flex justify-between items-start gap-3">
                          <h5 className="text-black font-black text-xs md:text-sm leading-relaxed flex-1">
                            <span className="text-indigo-600 font-extrabold mr-1.5">Q{idx + 1}.</span> {q.questionText}
                          </h5>
                          {uAns !== -1 && (
                            <span className={`text-[10px] uppercase font-black px-2.5 py-1 rounded-lg border shrink-0 ${
                              isCorrect 
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                                : "bg-rose-50 text-rose-700 border-rose-200"
                            }`}>
                              {isCorrect ? "Correct" : "Incorrect"}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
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
                                className={`py-2.5 px-3 rounded-xl border text-xs flex items-center gap-2.5 ${optionClass}`}
                              >
                                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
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
                          <div className="bg-slate-50/80 border border-slate-200 p-3.5 rounded-xl space-y-1">
                            <span className="text-indigo-600 text-[9px] uppercase font-black tracking-wider block">
                              Concept Explanation
                            </span>
                            <p className="text-slate-700 font-bold text-xs leading-relaxed">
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
              <div className="border-t border-slate-100 p-4 bg-white flex justify-between items-center shrink-0 gap-3">
                <button
                  type="button"
                  onClick={() => downloadSessionAsPDF(viewingHistorySession)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-4 rounded-xl font-bold text-xs uppercase tracking-wider transition-all active:scale-95 cursor-pointer shadow-sm flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" /> Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => setViewingHistorySession(null)}
                  className="bg-black hover:bg-slate-900 text-white py-2.5 px-6 rounded-xl font-bold text-xs uppercase tracking-wider transition-all active:scale-95 cursor-pointer shadow-sm"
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
          config={config}
        />
      )}
    </div>
  );
};
