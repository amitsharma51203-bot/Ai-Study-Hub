import React, { useState } from "react";
import { AppConfig } from "../types";
import { Sliders, Palette, Globe, Clock, RefreshCw, Sparkles, ShieldAlert, Sun, Moon } from "lucide-react";
import { indianLanguages } from "../data";

interface ColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
}

const CustomThemeColorPicker: React.FC<ColorPickerProps> = ({ value, onChange }) => {
  const [activeTab, setActiveTab] = useState<"swatches" | "spectrum">("swatches");
  
  const hexToRgb = (hex: string) => {
    const cleanHex = hex.replace(/^#/, "");
    if (cleanHex.length === 3) {
      const r = parseInt(cleanHex[0] + cleanHex[0], 16);
      const g = parseInt(cleanHex[1] + cleanHex[1], 16);
      const b = parseInt(cleanHex[2] + cleanHex[2], 16);
      return { r, g, b };
    }
    if (cleanHex.length === 6) {
      const r = parseInt(cleanHex.substring(0, 2), 16);
      const g = parseInt(cleanHex.substring(2, 4), 16);
      const b = parseInt(cleanHex.substring(4, 6), 16);
      return { r, g, b };
    }
    return { r: 201, g: 0, b: 0 };
  };

  const rgbToHex = (r: number, g: number, b: number): string => {
    const clamp = (val: number) => Math.max(0, Math.min(255, isNaN(val) ? 0 : val));
    const rHex = clamp(r).toString(16).padStart(2, "0");
    const gHex = clamp(g).toString(16).padStart(2, "0");
    const bHex = clamp(b).toString(16).padStart(2, "0");
    return `#${rHex}${gHex}${bHex}`.toUpperCase();
  };

  const rgbToHsl = (r: number, g: number, b: number) => {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    let l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
  };

  const hslToHex = (h: number, s: number, l: number): string => {
    l /= 100;
    const a = (s * Math.min(l, 1 - l)) / 100;
    const f = (n: number) => {
      const k = (n + h / 30) % 12;
      const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      const computed = Math.round(255 * color);
      return Math.max(0, Math.min(255, computed)).toString(16).padStart(2, "0");
    };
    return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
  };

  const rgb = hexToRgb(value);
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

  const [hexInput, setHexInput] = useState(value);
  const [rgbInput, setRgbInput] = useState({ r: String(rgb.r), g: String(rgb.g), b: String(rgb.b) });

  // Sync inputs with value prop changes
  React.useEffect(() => {
    setHexInput(value);
    const updatedRgb = hexToRgb(value);
    setRgbInput({ r: String(updatedRgb.r), g: String(updatedRgb.g), b: String(updatedRgb.b) });
  }, [value]);

  const handleHexChange = (val: string) => {
    setHexInput(val);
    const clean = val.replace(/^#/, "");
    if (clean.length === 6 || clean.length === 3) {
      const parsedRgb = hexToRgb(val);
      onChange(val.toUpperCase());
      setRgbInput({ r: String(parsedRgb.r), g: String(parsedRgb.g), b: String(parsedRgb.b) });
    }
  };

  const handleRgbChange = (key: "r" | "g" | "b", val: string) => {
    const updated = { ...rgbInput, [key]: val };
    setRgbInput(updated);
    const num = parseInt(val, 10);
    if (!isNaN(num) && num >= 0 && num <= 255) {
      const rVal = key === "r" ? num : parseInt(updated.r, 10);
      const gVal = key === "g" ? num : parseInt(updated.g, 10);
      const bVal = key === "b" ? num : parseInt(updated.b, 10);
      const hex = rgbToHex(rVal, gVal, bVal);
      onChange(hex);
      setHexInput(hex);
    }
  };

  // Swatches Column configurations (12 columns matching the palette)
  const columns = [
    { hue: 0, isGray: true },
    { hue: 0, isGray: false },
    { hue: 15, isGray: false },
    { hue: 35, isGray: false },
    { hue: 55, isGray: false },
    { hue: 90, isGray: false },
    { hue: 135, isGray: false },
    { hue: 180, isGray: false },
    { hue: 205, isGray: false },
    { hue: 225, isGray: false },
    { hue: 275, isGray: false },
    { hue: 315, isGray: false }
  ];

  const rows = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

  return (
    <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-4 md:p-5 shadow-2xl flex flex-col space-y-4 max-w-md mx-auto">
      {/* Tabs */}
      <div className="bg-[#2D2D2D]/80 p-1 rounded-2xl flex gap-1 w-full max-w-[240px] mx-auto shrink-0">
        <button
          onClick={() => setActiveTab("swatches")}
          className={`py-1.5 px-4 rounded-xl text-center flex-1 font-serif italic text-xs font-semibold cursor-pointer transition-all ${
            activeTab === "swatches"
              ? "bg-[#505050] text-white shadow-md"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Swatches
        </button>
        <button
          onClick={() => setActiveTab("spectrum")}
          className={`py-1.5 px-4 rounded-xl text-center flex-1 font-serif italic text-xs font-semibold cursor-pointer transition-all ${
            activeTab === "spectrum"
              ? "bg-[#505050] text-white shadow-md"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Spectrum
        </button>
      </div>

      {/* Central Area */}
      {activeTab === "swatches" ? (
        <div className="grid grid-cols-12 gap-[1.5px] bg-[#0A0C10] p-2 rounded-2xl border border-slate-800/80">
          {columns.map((col, cIdx) => {
            return (
              <div key={cIdx} className="flex flex-col gap-[1.5px]">
                {rows.map((rIdx) => {
                  let cellHex = "";
                  if (col.isGray) {
                    const lVal = Math.round(100 - rIdx * 11.1);
                    cellHex = hslToHex(0, 0, lVal);
                  } else {
                    const lVal = Math.round(95 - rIdx * 9.4);
                    cellHex = hslToHex(col.hue, 100, lVal);
                  }
                  
                  const isCellSelected = value.toUpperCase() === cellHex.toUpperCase();

                  return (
                    <button
                      key={rIdx}
                      onClick={() => onChange(cellHex)}
                      style={{ backgroundColor: cellHex }}
                      className={`aspect-square w-full rounded-[2px] transition-all cursor-pointer relative hover:scale-125 hover:z-10 focus:outline-none ${
                        isCellSelected ? "ring-2 ring-white scale-110 z-10" : ""
                      }`}
                      title={cellHex}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4 bg-[#0A0C10] p-4 rounded-2xl border border-slate-800/80">
          {/* Hue Slider */}
          <div className="space-y-1">
            <div className="flex justify-between text-[10px] font-bold text-slate-400">
              <span>Hue</span>
              <span>{hsl.h}°</span>
            </div>
            <div className="relative flex items-center">
              <input
                type="range"
                min="0"
                max="360"
                value={hsl.h}
                onChange={(e) => {
                  const hVal = parseInt(e.target.value, 10);
                  const hex = hslToHex(hVal, hsl.s, hsl.l);
                  onChange(hex);
                }}
                className="w-full h-3 rounded-full appearance-none cursor-pointer outline-none"
                style={{
                  background: "linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)"
                }}
              />
            </div>
          </div>

          {/* Saturation Slider */}
          <div className="space-y-1">
            <div className="flex justify-between text-[10px] font-bold text-slate-400">
              <span>Saturation</span>
              <span>{hsl.s}%</span>
            </div>
            <div className="relative flex items-center">
              <input
                type="range"
                min="0"
                max="100"
                value={hsl.s}
                onChange={(e) => {
                  const sVal = parseInt(e.target.value, 10);
                  const hex = hslToHex(hsl.h, sVal, hsl.l);
                  onChange(hex);
                }}
                className="w-full h-3 rounded-full appearance-none cursor-pointer outline-none"
                style={{
                  background: `linear-gradient(to right, #808080, hsl(${hsl.h}, 100%, 50%))`
                }}
              />
            </div>
          </div>

          {/* Lightness Slider */}
          <div className="space-y-1">
            <div className="flex justify-between text-[10px] font-bold text-slate-400">
              <span>Lightness</span>
              <span>{hsl.l}%</span>
            </div>
            <div className="relative flex items-center">
              <input
                type="range"
                min="0"
                max="100"
                value={hsl.l}
                onChange={(e) => {
                  const lVal = parseInt(e.target.value, 10);
                  const hex = hslToHex(hsl.h, hsl.s, lVal);
                  onChange(hex);
                }}
                className="w-full h-3 rounded-full appearance-none cursor-pointer outline-none"
                style={{
                  background: `linear-gradient(to right, #000000, hsl(${hsl.h}, 100%, 50%), #ffffff)`
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Bottom inputs and Preview */}
      <div className="flex items-center gap-3 bg-[#111] p-3 rounded-2xl border border-slate-800/50">
        {/* Color Preview Block */}
        <div 
          style={{ backgroundColor: value }}
          className="w-14 h-11 rounded-xl shadow-lg border border-slate-700/60 shrink-0 flex items-center justify-center text-white/40 font-mono text-[9px]"
        >
          Color
        </div>

        {/* Dynamic Inputs */}
        <div className="flex-1 grid grid-cols-4 gap-1.5 text-center">
          <div>
            <input
              type="text"
              value={hexInput}
              onChange={(e) => handleHexChange(e.target.value)}
              className="w-full bg-[#1e1e1e] border border-slate-800 text-white rounded-lg py-1 px-1.5 text-[10.5px] font-mono text-center outline-none focus:border-indigo-500"
            />
            <span className="font-serif italic text-[9px] text-slate-500 block mt-0.5">Hex</span>
          </div>
          <div>
            <input
              type="text"
              maxLength={3}
              value={rgbInput.r}
              onChange={(e) => handleRgbChange("r", e.target.value)}
              className="w-full bg-[#1e1e1e] border border-slate-800 text-white rounded-lg py-1 px-1.5 text-[10.5px] font-mono text-center outline-none focus:border-indigo-500"
            />
            <span className="font-serif italic text-[9px] text-slate-500 block mt-0.5">Red</span>
          </div>
          <div>
            <input
              type="text"
              maxLength={3}
              value={rgbInput.g}
              onChange={(e) => handleRgbChange("g", e.target.value)}
              className="w-full bg-[#1e1e1e] border border-slate-800 text-white rounded-lg py-1 px-1.5 text-[10.5px] font-mono text-center outline-none focus:border-indigo-500"
            />
            <span className="font-serif italic text-[9px] text-slate-500 block mt-0.5">Green</span>
          </div>
          <div>
            <input
              type="text"
              maxLength={3}
              value={rgbInput.b}
              onChange={(e) => handleRgbChange("b", e.target.value)}
              className="w-full bg-[#1e1e1e] border border-slate-800 text-white rounded-lg py-1 px-1.5 text-[10.5px] font-mono text-center outline-none focus:border-indigo-500"
            />
            <span className="font-serif italic text-[9px] text-slate-500 block mt-0.5">Blue</span>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SettingsTabProps {
  config: AppConfig;
  setConfig: React.Dispatch<React.SetStateAction<AppConfig>>;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({ config, setConfig }) => {
  const themeColors = [
    { name: "Indigo Study", value: "indigo", bgClass: "bg-indigo-600", borderClass: "border-indigo-500" },
    { name: "Emerald Focus", value: "emerald", bgClass: "bg-emerald-600", borderClass: "border-emerald-500" },
    { name: "Rose Academic", value: "rose", bgClass: "bg-rose-600", borderClass: "border-rose-500" },
    { name: "Sky Creative", value: "sky", bgClass: "bg-sky-600", borderClass: "border-sky-500" },
    { name: "Amber Logic", value: "amber", bgClass: "bg-amber-600", borderClass: "border-amber-500" },
    { name: "Violet Expert", value: "violet", bgClass: "bg-violet-600", borderClass: "border-violet-500" }
  ];

  const handleSetTheme = (theme: string) => {
    setConfig({ ...config, themeColor: theme });
  };

  const handleSetLanguage = (lang: string) => {
    setConfig({ ...config, language: lang });
  };

  const handleSetSectographView = (view: "6H" | "12H" | "24H") => {
    setConfig({ ...config, sectographView: view });
  };

  return (
    <div className="max-w-xl mx-auto bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-xl space-y-6">
      {/* Header */}
      <div className="border-b border-slate-800 pb-3 flex items-center justify-between">
        <h3 className="text-white text-xs font-bold uppercase tracking-widest flex items-center gap-2">
          <Sliders className="text-indigo-400 w-5 h-5" /> Hub Settings &amp; Personalization
        </h3>
        <span className="bg-indigo-500/10 text-indigo-400 text-[10px] font-bold py-1 px-2.5 rounded-md">
          APP PREFERENCES
        </span>
      </div>

      {/* Customize Options */}
      <div className="space-y-6 text-xs font-sans">
        {/* App Theme Mode Selector (Dark & Light) */}
        <div className="space-y-2.5">
          <label className="text-slate-500 font-bold uppercase tracking-widest text-[10px] flex items-center gap-1.5">
            <Sun className="w-4 h-4 text-slate-500 animate-pulse" /> App Theme Mode &amp; Styling
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => setConfig({ ...config, themeMode: "dark" })}
              className={`border p-3.5 rounded-xl flex items-center justify-center gap-2.5 font-bold transition-all cursor-pointer ${
                config.themeMode === "dark" || !config.themeMode
                  ? "border-indigo-500 bg-white text-black shadow-md font-black"
                  : "border-slate-800 bg-[#0A0C10] text-slate-400 hover:text-white"
              }`}
            >
              <Moon className="w-4 h-4 text-indigo-400" />
              <span>Dark Mode (Default)</span>
            </button>

            <button
              onClick={() => setConfig({ ...config, themeMode: "light" })}
              className={`border p-3.5 rounded-xl flex items-center justify-center gap-2.5 font-bold transition-all cursor-pointer ${
                config.themeMode === "light"
                  ? "border-indigo-500 bg-white text-black shadow-md font-black"
                  : "border-slate-800 bg-[#0A0C10] text-slate-400 hover:text-white"
              }`}
            >
              <Sun className="w-4 h-4 text-amber-500" />
              <span>Light Mode</span>
            </button>
          </div>
        </div>

        {/* Light Theme Custom Color Picker (only shown when Light Theme is active) */}
        {config.themeMode === "light" && (
          <div className="space-y-3.5 border-l-2 border-indigo-500/30 pl-3.5 py-1">
            <label className="text-slate-500 font-bold uppercase tracking-widest text-[10px] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-400" /> Select Light Color Option
            </label>
            <CustomThemeColorPicker
              value={config.customLightColor || "#C90000"}
              onChange={(hex) => setConfig({ ...config, customLightColor: hex, lightPreset: "custom" })}
            />
          </div>
        )}

        {/* Sectograph Dial Views */}
        <div className="space-y-2.5">
          <label className="text-slate-500 font-bold uppercase tracking-widest text-[10px] flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-slate-500" /> Sectograph Dial Configuration
          </label>
          <div className="grid grid-cols-3 gap-2.5">
            {(["6H", "12H", "24H"] as const).map((view) => {
              const isSelected = config.sectographView === view;
              return (
                <button
                  key={view}
                  onClick={() => handleSetSectographView(view)}
                  className={`border p-3 rounded-xl text-center font-bold transition-all cursor-pointer ${
                    isSelected
                      ? "border-indigo-500 bg-white text-black shadow-md font-black"
                      : "border-slate-800 bg-[#0A0C10] text-slate-400 hover:text-white"
                  }`}
                >
                  <span>{view} Dial</span>
                </button>
              );
            })}
          </div>
          <p className="text-slate-500 text-[10px] leading-relaxed">
            Choose between a focused <span className="font-bold text-slate-400">6-Hour schedule zoom</span>, standard <span className="font-bold text-slate-400">12-Hour dial</span>, or comprehensive <span className="font-bold text-slate-400">24-Hour full-day</span> planner cycle.
          </p>
        </div>

        {/* Language Selection */}
        <div className="space-y-2.5">
          <label className="text-slate-500 font-bold uppercase tracking-widest text-[10px] flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-slate-500" /> Default Language Configuration
          </label>
          <select
            className="w-full bg-[#0A0C10] text-white rounded-xl py-3 px-4 border border-slate-800 outline-none focus:border-indigo-500 text-sm font-semibold cursor-pointer"
            value={config.language}
            onChange={(e) => handleSetLanguage(e.target.value)}
          >
            {indianLanguages.map((lang) => (
              <option key={`set-${lang}`} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Credentials and Security info */}
      <div className="bg-[#0A0C10] border border-slate-800 rounded-xl p-4 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h4 className="text-white font-bold text-xs uppercase">Security &amp; Persistence</h4>
          <p className="text-slate-500 text-[10px] leading-relaxed font-medium">
            Your custom subjects, syllabus progress checkmarks, calendar timetables, and quiz scores are securely persisted on your local browser database. All AI processes run on sandboxed server-side servers to guard credentials.
          </p>
        </div>
      </div>
    </div>
  );
};
