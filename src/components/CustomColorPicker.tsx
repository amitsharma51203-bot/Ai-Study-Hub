import React, { useState, useEffect } from "react";
import { Sliders, Grid, X, Check, Palette, Sparkles } from "lucide-react";

interface CustomColorPickerProps {
  color: string;
  onChange: (hex: string) => void;
  themeMode?: "light" | "dark";
}

// Helper to convert HEX to RGB
function hexToRgb(hex: string) {
  const sanitized = hex.replace(/^#/, "");
  if (sanitized.length === 3) {
    const r = parseInt(sanitized[0] + sanitized[0], 16);
    const g = parseInt(sanitized[1] + sanitized[1], 16);
    const b = parseInt(sanitized[2] + sanitized[2], 16);
    return { r: isNaN(r) ? 0 : r, g: isNaN(g) ? 0 : g, b: isNaN(b) ? 0 : b };
  }
  const r = parseInt(sanitized.slice(0, 2), 16);
  const g = parseInt(sanitized.slice(2, 4), 16);
  const b = parseInt(sanitized.slice(4, 6), 16);
  return {
    r: isNaN(r) ? 99 : r,
    g: isNaN(g) ? 102 : g,
    b: isNaN(b) ? 241 : b,
  };
}

// Helper to convert RGB to HEX
function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (val: number) => Math.max(0, Math.min(255, val));
  const hexPart = (val: number) => {
    const hex = clamp(val).toString(16);
    return hex.length === 1 ? "0" + hex : hex;
  };
  return `#${hexPart(r)}${hexPart(g)}${hexPart(b)}`.toUpperCase();
}

// Generate swatches matching the grid (12 columns, 12 rows from light to dark)
const generateSwatches = () => {
  const hues = [
    // Grey
    ["#ffffff", "#f8fafc", "#f1f5f9", "#e2e8f0", "#cbd5e1", "#94a3b8", "#64748b", "#475569", "#334155", "#0f172a", "#020617", "#000000"],
    // Red
    ["#fef2f2", "#fee2e2", "#fecaca", "#fca5a5", "#f87171", "#ef4444", "#dc2626", "#b91c1c", "#991b1b", "#7f1d1d", "#450a0a", "#2d0000"],
    // Orange
    ["#fff7ed", "#ffedd5", "#fed7aa", "#fdbb2d", "#fb923c", "#f97316", "#ea580c", "#c2410c", "#9a3412", "#7c2d12", "#431407", "#270500"],
    // Yellow
    ["#fefce8", "#fef9c3", "#fef08a", "#fde047", "#facc15", "#eab308", "#ca8a04", "#a16207", "#854d0e", "#713f12", "#422006", "#220f00"],
    // Lime / Light Green
    ["#f7fee7", "#ecfccb", "#d9f99d", "#bef264", "#a3e635", "#84cc16", "#65a30d", "#4d7c0f", "#3f6212", "#365314", "#1a2e05", "#0e1a00"],
    // Green
    ["#f0fdf4", "#dcfce7", "#bbf7d0", "#86efac", "#4ade80", "#22c55e", "#16a34a", "#15803d", "#166534", "#14532d", "#052e16", "#021700"],
    // Teal
    ["#f0fdfa", "#ccfbf1", "#99f6e4", "#5eead4", "#2dd4bf", "#14b8a6", "#0d9488", "#0f766e", "#115e59", "#134e4a", "#042f2e", "#011c10"],
    // Sky
    ["#f0f9ff", "#e0f2fe", "#bae6fd", "#7dd3fc", "#38bdf8", "#0ea5e9", "#0284c7", "#0369a1", "#075985", "#0c4a6e", "#082f49", "#011d30"],
    // Blue
    ["#eff6ff", "#dbeafe", "#bfdbfe", "#93c5fd", "#60a5fa", "#3b82f6", "#2563eb", "#1d4ed8", "#1e40af", "#1e3a8a", "#172554", "#0a1033"],
    // Indigo
    ["#f5f3ff", "#ede9fe", "#ddd6fe", "#c4b5fd", "#a78bfa", "#8b5cf6", "#7c3aed", "#6d28d9", "#5b21b6", "#4c1d95", "#2e1065", "#140035"],
    // Violet/Purple
    ["#faf5ff", "#f3e8ff", "#e9d5ff", "#d8b4fe", "#c084fc", "#a855f7", "#9333ea", "#7e22ce", "#6b21a8", "#581c87", "#3b0764", "#21003d"],
    // Pink
    ["#fdf2f8", "#fce7f3", "#fbcfe8", "#f472b6", "#ec4899", "#db2777", "#be185d", "#9d174d", "#831843", "#500724", "#2d0015", "#1a000d"]
  ];

  const grid: string[][] = [];
  const totalRows = 12;
  const totalCols = 12;

  for (let r = 0; r < totalRows; r++) {
    const rowColors: string[] = [];
    for (let c = 0; c < totalCols; c++) {
      rowColors.push(hues[c][r]);
    }
    grid.push(rowColors);
  }
  return grid;
};

const swatchesGrid = generateSwatches();

export const CustomColorPicker: React.FC<CustomColorPickerProps> = ({
  color,
  onChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"swatches" | "spectrum">("swatches");

  // Hex, R, G, B controlled state
  const [hexInput, setHexInput] = useState(color);
  const { r, g, b } = hexToRgb(color);
  const [redInput, setRedInput] = useState(r);
  const [greenInput, setGreenInput] = useState(g);
  const [blueInput, setBlueInput] = useState(b);

  // Keep internal states in sync with external color prop
  useEffect(() => {
    setHexInput(color);
    const { r: newR, g: newG, b: newB } = hexToRgb(color);
    setRedInput(newR);
    setGreenInput(newG);
    setBlueInput(newB);
  }, [color]);

  const handleHexChange = (val: string) => {
    setHexInput(val);
    if (/^#[0-9A-Fa-f]{6}$/.test(val) || /^#[0-9A-Fa-f]{3}$/.test(val)) {
      onChange(val);
    }
  };

  const handleRgbChange = (channel: "r" | "g" | "b", val: number) => {
    const clamped = Math.max(0, Math.min(255, isNaN(val) ? 0 : val));
    let nextR = redInput;
    let nextG = greenInput;
    let nextB = blueInput;

    if (channel === "r") {
      setRedInput(clamped);
      nextR = clamped;
    } else if (channel === "g") {
      setGreenInput(clamped);
      nextG = clamped;
    } else if (channel === "b") {
      setBlueInput(clamped);
      nextB = clamped;
    }

    const nextHex = rgbToHex(nextR, nextG, nextB);
    setHexInput(nextHex);
    onChange(nextHex);
  };

  return (
    <div className="relative inline-block">
      {/* Trigger Color Button */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0A0C10] hover:bg-[#161B22] border border-slate-800 hover:border-slate-600 transition-all cursor-pointer text-xs group shadow-sm active:scale-95"
      >
        <span
          className="w-4 h-4 rounded-md border border-white/20 shadow-xs shrink-0 transition-transform group-hover:scale-110"
          style={{ backgroundColor: color }}
        />
        <span className="font-mono text-slate-200 font-black uppercase text-[11px]">{color}</span>
        <Palette className="w-3.5 h-3.5 text-indigo-400 opacity-70 group-hover:opacity-100 transition-opacity" />
      </button>

      {/* Center-of-Page Modal Color Picker Dialog */}
      {isOpen && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-sm animate-fadeIn">
          {/* Backdrop Click Dismiss */}
          <div
            className="absolute inset-0"
            onClick={() => setIsOpen(false)}
          />

          {/* Centered Modal Container */}
          <div
            className="relative z-10 w-full max-w-[390px] bg-[#1A1C23] border border-slate-700/80 rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col space-y-4 font-sans select-none text-white max-h-[92vh] overflow-y-auto"
            style={{
              boxShadow: "0 25px 60px -15px rgba(0, 0, 0, 0.7), 0 0 30px rgba(99, 102, 241, 0.15)"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header with Title & Close button */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div
                  className="w-7 h-7 rounded-xl flex items-center justify-center shadow-md border border-white/20 shrink-0"
                  style={{ backgroundColor: color }}
                >
                  <Sparkles className="w-3.5 h-3.5 text-white" />
                </div>
                <div>
                  <h3 className="text-sm font-black tracking-wide text-white flex items-center gap-1.5">
                    Custom Spectrum &amp; Hex Picker
                  </h3>
                  <p className="text-[10px] text-slate-400 font-medium">
                    Pick any custom shade or enter Hex / RGB values
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="w-8 h-8 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Swatches / Spectrum Navigation Tabs */}
            <div className="bg-[#101216] p-1 rounded-2xl flex border border-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab("swatches")}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === "swatches"
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Grid className="w-3.5 h-3.5" /> 144 Swatches Grid
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("spectrum")}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === "spectrum"
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Sliders className="w-3.5 h-3.5" /> Spectrum Mixers
              </button>
            </div>

            {/* Viewport 1: Swatches Mode Color Grid */}
            {activeTab === "swatches" && (
              <div className="bg-[#0D0E12] p-3 rounded-2xl border border-slate-800/90 shadow-inner">
                <div className="grid grid-cols-12 gap-1 justify-items-center">
                  {swatchesGrid.map((row, rIdx) =>
                    row.map((cellColor, cIdx) => (
                      <button
                        key={`swatch-${rIdx}-${cIdx}`}
                        type="button"
                        onClick={() => {
                          onChange(cellColor);
                          setHexInput(cellColor);
                          const { r: rV, g: gV, b: bV } = hexToRgb(cellColor);
                          setRedInput(rV);
                          setGreenInput(gV);
                          setBlueInput(bV);
                        }}
                        className={`w-5 h-5 rounded-[4px] border transition-transform hover:scale-125 focus:scale-125 hover:z-10 cursor-pointer ${
                          color.toLowerCase() === cellColor.toLowerCase()
                            ? "ring-2 ring-white scale-115 border-white shadow-md"
                            : "border-black/20"
                        }`}
                        style={{ backgroundColor: cellColor }}
                        title={cellColor}
                      />
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Viewport 2: Spectrum Mode Smooth Gradients */}
            {activeTab === "spectrum" && (
              <div className="flex flex-col gap-3">
                {/* Visual spectrum channel sliders */}
                <div className="space-y-2.5 p-3.5 bg-[#101216] border border-slate-800 rounded-2xl">
                  <span className="text-[9.5px] uppercase font-black text-slate-400 tracking-wider flex items-center justify-between">
                    <span>RGB Precision Channels</span>
                    <span className="font-mono text-indigo-400">{rgbToHex(redInput, greenInput, blueInput)}</span>
                  </span>
                  <div className="space-y-2 pt-1">
                    {/* Red channel slider */}
                    <div className="flex items-center gap-2.5">
                      <span className="text-[10px] font-black font-mono text-red-400 w-4">R</span>
                      <input
                        type="range"
                        min="0"
                        max="255"
                        value={redInput}
                        onChange={(e) => handleRgbChange("r", parseInt(e.target.value))}
                        className="flex-1 h-2 rounded-lg bg-slate-900 accent-red-500 cursor-pointer"
                      />
                      <span className="text-[10px] font-mono text-slate-300 w-7 text-right">{redInput}</span>
                    </div>
                    {/* Green channel slider */}
                    <div className="flex items-center gap-2.5">
                      <span className="text-[10px] font-black font-mono text-emerald-400 w-4">G</span>
                      <input
                        type="range"
                        min="0"
                        max="255"
                        value={greenInput}
                        onChange={(e) => handleRgbChange("g", parseInt(e.target.value))}
                        className="flex-1 h-2 rounded-lg bg-slate-900 accent-emerald-500 cursor-pointer"
                      />
                      <span className="text-[10px] font-mono text-slate-300 w-7 text-right">{greenInput}</span>
                    </div>
                    {/* Blue channel slider */}
                    <div className="flex items-center gap-2.5">
                      <span className="text-[10px] font-black font-mono text-blue-400 w-4">B</span>
                      <input
                        type="range"
                        min="0"
                        max="255"
                        value={blueInput}
                        onChange={(e) => handleRgbChange("b", parseInt(e.target.value))}
                        className="flex-1 h-2 rounded-lg bg-slate-900 accent-blue-500 cursor-pointer"
                      />
                      <span className="text-[10px] font-mono text-slate-300 w-7 text-right">{blueInput}</span>
                    </div>
                  </div>
                </div>

                {/* Quick Spectrum Presets */}
                <div className="p-3 bg-[#101216] border border-slate-800 rounded-2xl">
                  <span className="text-[9px] uppercase font-black text-slate-400 tracking-wider block mb-2">
                    Quick Spectrum Highlights
                  </span>
                  <div className="grid grid-cols-6 gap-1.5 justify-items-center">
                    {["#EF4444", "#F97316", "#F59E0B", "#10B981", "#14B8A6", "#06B6D4", "#3B82F6", "#6366F1", "#8B5CF6", "#A855F7", "#EC4899", "#64748B"].map((spec) => (
                      <button
                        key={spec}
                        type="button"
                        onClick={() => {
                          onChange(spec);
                          setHexInput(spec);
                          const { r: rV, g: gV, b: bV } = hexToRgb(spec);
                          setRedInput(rV);
                          setGreenInput(gV);
                          setBlueInput(bV);
                        }}
                        className={`w-7 h-7 rounded-lg transition-all active:scale-90 border cursor-pointer ${
                          color.toLowerCase() === spec.toLowerCase()
                            ? "border-white ring-2 ring-indigo-500 scale-110 shadow-md"
                            : "border-transparent hover:scale-105"
                        }`}
                        style={{ backgroundColor: spec }}
                        title={spec}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Live Color Preview + Manual Hex / RGB Inputs */}
            <div className="p-3 bg-[#101216] border border-slate-800 rounded-2xl flex items-center justify-between gap-3">
              {/* Color preview swatch block */}
              <div className="flex items-center gap-2 shrink-0">
                <div
                  className="w-10 h-10 rounded-xl border border-white/20 shadow-md shrink-0"
                  style={{ backgroundColor: color }}
                />
                <div className="text-left">
                  <span className="text-[8.5px] uppercase font-black text-slate-500 block">Active Color</span>
                  <span className="text-xs font-mono font-black text-white">{color}</span>
                </div>
              </div>

              {/* Dynamic RGB / Hex Inputs */}
              <div className="flex items-center gap-1.5 text-center">
                {/* Hex entry */}
                <div className="flex flex-col items-center">
                  <span className="text-[8.5px] text-slate-500 font-black uppercase tracking-wider mb-0.5">Hex</span>
                  <input
                    type="text"
                    value={hexInput}
                    onChange={(e) => handleHexChange(e.target.value)}
                    className="w-18 bg-[#1A1C23] border border-slate-700 rounded-lg text-center text-[10.5px] font-mono py-1 px-1 text-white font-black outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Red entry */}
                <div className="flex flex-col items-center">
                  <span className="text-[8.5px] text-red-400/80 font-black uppercase tracking-wider mb-0.5">R</span>
                  <input
                    type="number"
                    min="0"
                    max="255"
                    value={redInput}
                    onChange={(e) => handleRgbChange("r", parseInt(e.target.value))}
                    className="w-10 bg-[#1A1C23] border border-slate-700 rounded-lg text-center text-[10.5px] font-mono py-1 px-0.5 text-white font-black outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Green entry */}
                <div className="flex flex-col items-center">
                  <span className="text-[8.5px] text-emerald-400/80 font-black uppercase tracking-wider mb-0.5">G</span>
                  <input
                    type="number"
                    min="0"
                    max="255"
                    value={greenInput}
                    onChange={(e) => handleRgbChange("g", parseInt(e.target.value))}
                    className="w-10 bg-[#1A1C23] border border-slate-700 rounded-lg text-center text-[10.5px] font-mono py-1 px-0.5 text-white font-black outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Blue entry */}
                <div className="flex flex-col items-center">
                  <span className="text-[8.5px] text-blue-400/80 font-black uppercase tracking-wider mb-0.5">B</span>
                  <input
                    type="number"
                    min="0"
                    max="255"
                    value={blueInput}
                    onChange={(e) => handleRgbChange("b", parseInt(e.target.value))}
                    className="w-10 bg-[#1A1C23] border border-slate-700 rounded-lg text-center text-[10.5px] font-mono py-1 px-0.5 text-white font-black outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            </div>

            {/* Bottom Action Button to Apply/Close */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 transition-all cursor-pointer active:scale-98"
              >
                <Check className="w-4 h-4 font-black" /> Apply Selected Color ({color})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
