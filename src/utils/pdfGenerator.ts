import html2pdf from "html2pdf.js";
import { parseNoteToQA } from "./noteParser";

/**
 * Generates a beautiful PDF document from an AI Study Session (MCQ or Notes) and triggers a direct browser download.
 * Handles styling, custom options layouts, correct choices, user marks, and full multilingual unicode characters.
 */
export function downloadSessionAsPDF(session: {
  id: string;
  date: string;
  subject: string;
  topic: string;
  examName: string;
  language: string;
  notes?: string[];
  questions?: {
    questionText: string;
    options: string[];
    userAnswerIndex: number;
    correctIndex: number;
    explanation: string;
  }[];
}) {
  // Create an off-screen container styled beautifully
  const container = document.createElement("div");
  container.id = `pdf-export-${session.id}`;
  container.style.padding = "28px";
  container.style.backgroundColor = "#ffffff";
  container.style.color = "#0f172a";
  container.style.fontFamily = "system-ui, -apple-system, sans-serif";
  container.style.lineHeight = "1.6";
  container.style.maxWidth = "760px";
  
  // Create PDF Header
  let htmlContent = `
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
    <div style="border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 24px;">
      <h1 style="font-size: 22px; font-weight: 800; color: #1e1b4b; margin: 0 0 6px 0; text-transform: uppercase; letter-spacing: -0.01em;">AI Study Companion - Study Record</h1>
      <p style="font-size: 11px; color: #64748b; margin: 0 0 16px 0; text-transform: uppercase; font-weight: bold; letter-spacing: 0.05em;">Personalized practice resource document</p>
      
      <table style="width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px;">
        <tr>
          <td style="padding: 4px 0; font-weight: 800; color: #4f46e5; width: 100px;">Subject:</td>
          <td style="padding: 4px 0; color: #1e293b; font-weight: 700;">${session.subject}</td>
          <td style="padding: 4px 0; font-weight: 800; color: #4f46e5; width: 80px;">Date:</td>
          <td style="padding: 4px 0; color: #1e293b; font-weight: 600;">${session.date}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; font-weight: 800; color: #4f46e5;">Topic:</td>
          <td style="padding: 4px 0; color: #1e293b; font-weight: 700;">${session.topic}</td>
          <td style="padding: 4px 0; font-weight: 800; color: #4f46e5;">Language:</td>
          <td style="padding: 4px 0; color: #1e293b; font-weight: 600; text-transform: uppercase;">${session.language}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; font-weight: 800; color: #4f46e5;">Target Exam:</td>
          <td style="padding: 4px 0; color: #1e293b; font-weight: 700;" colspan="3">${session.examName || "Target Examination"}</td>
        </tr>
      </table>
    </div>
  `;

  // Render Notes/Highlights if available
  if (session.notes && session.notes.length > 0) {
    htmlContent += `
      <div style="margin-bottom: 24px;">
        <h2 style="font-size: 15px; font-weight: 800; color: #1e1b4b; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 16px;">
          Comprehensive Study Notes & Key Points
        </h2>
        <div style="display: flex; flex-direction: column; gap: 12px;">
    `;
    
    session.notes.forEach((note: string, idx: number) => {
      const parsed = parseNoteToQA(note, idx, session.language);
      htmlContent += `
        <div style="background-color: #ffffff; border: 1px solid #e2e8f0; border-left: 5px solid #059669; border-radius: 8px; padding: 12px 16px; margin-bottom: 10px; page-break-inside: avoid;">
          <div style="font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 4px; line-height: 1.45;">
            <span style="font-weight: 900; color: #0f172a; margin-right: 6px;">${parsed.qLabel}</span>
            <span>${parsed.question}</span>
          </div>
          <div style="font-size: 13px; font-weight: 800; color: #dc2626; line-height: 1.45;">
            <span style="font-weight: 900; color: #b91c1c; margin-right: 6px;">${parsed.aLabel}</span>
            <span>${parsed.answer}</span>
          </div>
        </div>
      `;
    });
    
    htmlContent += `
        </div>
      </div>
    `;
  } 
  // Render MCQ questions if available
  else if (session.questions && session.questions.length > 0) {
    htmlContent += `
      <div style="margin-bottom: 24px;">
        <h2 style="font-size: 15px; font-weight: 800; color: #1e1b4b; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 16px;">
          Practice Quiz (MCQs)
        </h2>
    `;
    
    session.questions.forEach((q: any, idx: number) => {
      const uAns = q.userAnswerIndex;
      const isAnswered = uAns !== undefined && uAns !== -1;
      const isCorrect = uAns === q.correctIndex;
      
      htmlContent += `
        <div style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; margin-bottom: 14px; page-break-inside: avoid;">
          <div style="display: flex; justify-content: space-between; align-items: start; gap: 12px; margin-bottom: 12px;">
            <h4 style="font-size: 12.5px; font-weight: 800; color: #0f172a; margin: 0; line-height: 1.5;">
              <span style="color: #4f46e5; font-weight: 900; margin-right: 4px;">Q${idx + 1}.</span> ${q.questionText}
            </h4>
            ${isAnswered ? `
              <span style="font-size: 8.5px; font-weight: 900; text-transform: uppercase; padding: 2px 6px; border-radius: 4px; display: inline-block; white-space: nowrap; ${
                isCorrect 
                  ? "background-color: #ecfdf5; color: #047857; border: 1px solid #a7f3d0;" 
                  : "background-color: #fff1f2; color: #be123c; border: 1px solid #fecdd3;"
              }">
                ${isCorrect ? "Correct" : "Incorrect"}
              </span>
            ` : ""}
          </div>
          
          <div style="display: grid; grid-template-columns: 1fr; gap: 6px; margin-bottom: 10px;">
      `;
      
      q.options.forEach((opt: string, oIdx: number) => {
        const optionLetter = String.fromCharCode(65 + oIdx);
        const isUserChoice = uAns === oIdx;
        const isCorrectChoice = q.correctIndex === oIdx;
        
        let optBg = "#f8fafc";
        let optColor = "#475569";
        let optBorder = "1px solid #e2e8f0";
        let badgeBg = "#ffffff";
        let badgeColor = "#64748b";
        let badgeBorder = "1px solid #cbd5e1";
        
        if (isCorrectChoice) {
          optBg = "#ecfdf5";
          optColor = "#065f46";
          optBorder = "1px solid #6ee7b7";
          badgeBg = "#059669";
          badgeColor = "#ffffff";
          badgeBorder = "none";
        } else if (isUserChoice) {
          optBg = "#fff1f2";
          optColor = "#9f1239";
          optBorder = "1px solid #fca5a5";
          badgeBg = "#e11d48";
          badgeColor = "#ffffff";
          badgeBorder = "none";
        }
        
        htmlContent += `
          <div style="background-color: ${optBg}; color: ${optColor}; border: ${optBorder}; border-radius: 8px; padding: 7px 11px; display: flex; align-items: center; gap: 8px; font-size: 11.5px;">
            <span style="background-color: ${badgeBg}; color: ${badgeColor}; border: ${badgeBorder}; border-radius: 50%; width: 18px; height: 18px; display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: 900; flex-shrink: 0;">
              ${optionLetter}
            </span>
            <span style="font-weight: 600;">${opt}</span>
          </div>
        `;
      });
      
      htmlContent += `
          </div>
          
          ${q.explanation ? `
            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; margin-top: 8px;">
              <span style="color: #4f46e5; font-size: 8.5px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.05em; display: block; margin-bottom: 2px;">Concept Explanation</span>
              <p style="font-size: 10.5px; font-weight: 500; color: #475569; margin: 0; line-height: 1.5;">${q.explanation}</p>
            </div>
          ` : ""}
        </div>
      `;
    });
    
    htmlContent += `
      </div>
    `;
  }
  
  // Footer mark
  htmlContent += `
    <div style="border-top: 1px solid #e2e8f0; padding-top: 12px; margin-top: 36px; text-align: center; font-size: 9px; color: #94a3b8; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em;">
      Generated via AI Study Companion - Prepare Smarter!
    </div>
  `;
  
  container.innerHTML = htmlContent;
  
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
  container.style.position = "relative";
  container.style.width = "760px";
  container.style.opacity = "1";
  container.style.backgroundColor = "#ffffff";
  wrapper.appendChild(container);
  
  // Set export options
  const sanitizedSubject = session.subject.replace(/[^a-zA-Z0-9]/g, "_").toLowerCase();
  const sanitizedTopic = session.topic.replace(/[^a-zA-Z0-9]/g, "_").toLowerCase();
  const filename = `${sanitizedSubject}_${sanitizedTopic}_study_notes.pdf`;
  
  const opt = {
    margin: [0.4, 0.4, 0.4, 0.4] as [number, number, number, number],
    filename: filename,
    image: { type: "jpeg" as "jpeg", quality: 0.98 },
    html2canvas: { 
      scale: 2, 
      useCORS: true,
      logging: false,
      width: 760,
      windowWidth: 760
    },
    jsPDF: { unit: "in", format: "letter", orientation: "portrait" as "portrait" },
    pagebreak: { mode: ["avoid-all", "css", "legacy"] }
  };
  
  // Execute conversion
  try {
    // @ts-ignore
    html2pdf()
      .set(opt)
      .from(container)
      .save()
      .then(() => {
        document.body.removeChild(wrapper);
      })
      .catch((err: any) => {
        console.error("PDF download failed", err);
        document.body.removeChild(wrapper);
      });
  } catch (err) {
    console.error("html2pdf processing crashed", err);
    document.body.removeChild(wrapper);
  }
}
