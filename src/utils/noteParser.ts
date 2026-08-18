export interface ParsedNoteQA {
  qLabel: string;
  question: string;
  aLabel: string;
  answer: string;
}

export function parseNoteToQA(noteStr: string, index: number, language?: string): ParsedNoteQA {
  const isHindi = Boolean(
    (language && (
      language.toLowerCase().includes("hin") || 
      language.includes("हिंदी") || 
      language.includes("Hindi")
    )) || /[\u0900-\u097F]/.test(noteStr)
  );

  const qLabel = isHindi ? `प्रश्न ${index + 1}:` : `Q${index + 1}:`;
  const aLabel = isHindi ? `उत्तर:` : `Ans:`;

  if (!noteStr) {
    return { qLabel, question: "", aLabel, answer: "" };
  }

  let cleanStr = noteStr.trim();

  // Strip leading numbering or "Q1:" / "प्रश्न 1:" if present at start
  cleanStr = cleanStr.replace(/^(?:प्रश्न\s*\d+\s*[:\.-]?|Q\s*\d+\s*[:\.-]?|\d+\s*[\.\)-])\s*/i, "");

  // 1. Check for Pipe delimiter '|'
  if (cleanStr.includes("|")) {
    const parts = cleanStr.split("|");
    const qPart = parts[0].trim().replace(/^(?:Q\s*[:\.-]|प्रश्न\s*[:\.-])\s*/i, "");
    const aPart = parts.slice(1).join("|").trim().replace(/^(?:Ans\s*[:\.-]|Answer\s*[:\.-]|उत्तर\s*[:\.-]|A\s*[:\.-])\s*/i, "");
    return {
      qLabel,
      question: qPart,
      aLabel,
      answer: aPart || qPart
    };
  }

  // 2. Check for explicit "उत्तर:" or "Ans:" or "Answer:" inside string
  const ansRegex = /(?:\bAns\b|\bAnswer\b|\bउत्तर\b|\bA\b)\s*[:\.-]\s*/i;
  const match = cleanStr.match(ansRegex);
  if (match && match.index !== undefined && match.index > 0) {
    const qPart = cleanStr.substring(0, match.index).trim().replace(/^(?:Q\s*[:\.-]|प्रश्न\s*[:\.-])\s*/i, "");
    const aPart = cleanStr.substring(match.index + match[0].length).trim();
    return {
      qLabel,
      question: qPart,
      aLabel,
      answer: aPart || qPart
    };
  }

  // 3. Check for Question Mark '?'
  if (cleanStr.includes("?")) {
    const qIdx = cleanStr.indexOf("?");
    const qPart = cleanStr.substring(0, qIdx + 1).trim();
    const aPart = cleanStr.substring(qIdx + 1).trim();
    if (aPart.length > 0) {
      return {
        qLabel,
        question: qPart,
        aLabel,
        answer: aPart
      };
    }
  }

  // 4. Check for dash ' - ' or colon ' : '
  const sepMatch = cleanStr.match(/\s+[-–—:]\s+/);
  if (sepMatch && sepMatch.index !== undefined && sepMatch.index > 0) {
    const qPart = cleanStr.substring(0, sepMatch.index).trim();
    const aPart = cleanStr.substring(sepMatch.index + sepMatch[0].length).trim();
    if (qPart.length > 0 && aPart.length > 0) {
      return {
        qLabel,
        question: qPart,
        aLabel,
        answer: aPart
      };
    }
  }

  // 5. Fallback for single sentence note
  return {
    qLabel,
    question: cleanStr,
    aLabel,
    answer: cleanStr
  };
}
