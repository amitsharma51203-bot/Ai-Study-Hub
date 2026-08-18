import React, { useState, useEffect } from "react";
import { Subject } from "../types";
import { Calendar, Clock, Award, AlertCircle } from "lucide-react";

interface PaceCalculatorTabProps {
  subjects: Subject[];
  targetDateStr: string;
  setTargetDateStr: (date: string) => void;
  targetTimeStr: string;
  setTargetTimeStr: (time: string) => void;
  themeMode?: string;
}

export const PaceCalculatorTab: React.FC<PaceCalculatorTabProps> = ({
  subjects,
  targetDateStr,
  setTargetDateStr,
  targetTimeStr,
  setTargetTimeStr,
  themeMode = "dark",
}) => {
  const [customPendingOverride, setCustomPendingOverride] = useState<string>("");
  const [useAutoPending, setUseAutoPending] = useState(true);

  // Stats calculation
  const getAutoPendingCount = () => {
    let pending = 0;
    subjects.forEach((sub) => {
      sub.topics.forEach((top) => {
        if (!top.completed) pending++;
      });
    });
    return pending;
  };

  const autoPending = getAutoPendingCount();
  const activePendingCount = useAutoPending
    ? autoPending
    : parseInt(customPendingOverride) || 0;

  // Calculate remaining days
  const getRemainingDays = () => {
    const today = new Date();
    const target = new Date(`${targetDateStr}T${targetTimeStr || "00:00"}`);

    const diffTime = target.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
  };

  const remainingDays = getRemainingDays();
  const isLight = themeMode === "light";

  // Calculate required pace per day
  const requiredPace = remainingDays > 0 ? (activePendingCount / remainingDays).toFixed(2) : "0.00";

  return (
    <div className={`max-w-xl mx-auto border rounded-3xl p-6 shadow-xl space-y-6 ${
      isLight ? "bg-white border-slate-200" : "bg-[#161B22] border-slate-800"
    }`}>
      {/* Header */}
      <div className={`border-b pb-3 flex items-center justify-between ${
        isLight ? "border-slate-150" : "border-slate-800"
      }`}>
        <h3 className={`text-xs font-bold uppercase tracking-widest flex items-center gap-2 ${
          isLight ? "text-slate-800" : "text-white"
        }`}>
          <Award className="text-amber-500 w-5 h-5" /> Study Pace Velocity Calculator
        </h3>
        <span className={`text-[10px] font-bold py-1 px-2.5 rounded-md border ${
          isLight ? "bg-slate-100 text-slate-700 border-slate-200" : "bg-slate-800 text-slate-300 border-slate-700"
        }`}>
          TARGET ESTIMATION
        </span>
      </div>

      {/* Inputs Form */}
      <div className="space-y-4 text-xs">
        {/* Target Date Picker */}
        <div className="space-y-1.5">
          <label className="text-slate-500 font-bold uppercase tracking-widest text-[10px] flex items-center gap-1">
            <Calendar className="w-4 h-4 text-slate-500" /> Select Target Exam/Completion Date
          </label>
          <input
            type="date"
            className={`w-full rounded-xl py-3 px-4 border outline-none focus:border-slate-400 font-semibold text-sm cursor-pointer ${
              isLight ? "bg-slate-50 border-slate-200 text-black" : "bg-[#0A0C10] text-white border-slate-800"
            }`}
            value={targetDateStr}
            onChange={(e) => setTargetDateStr(e.target.value)}
          />
        </div>

        {/* Target Time Picker */}
        <div className="space-y-1.5">
          <label className="text-slate-500 font-bold uppercase tracking-widest text-[10px] flex items-center gap-1">
            <Clock className="w-4 h-4 text-slate-500" /> Select Target Exam/Completion Time
          </label>
          <input
            type="time"
            className={`w-full rounded-xl py-3 px-4 border outline-none focus:border-slate-400 font-semibold text-sm cursor-pointer ${
              isLight ? "bg-slate-50 border-slate-200 text-black" : "bg-[#0A0C10] text-white border-slate-800"
            }`}
            value={targetTimeStr}
            onChange={(e) => setTargetTimeStr(e.target.value)}
          />
        </div>

        {/* Toggle auto/manual pending topics */}
        <div className={`border rounded-xl p-4 space-y-4 ${
          isLight ? "bg-slate-50 border-slate-200" : "bg-[#0A0C10] border-slate-800"
        }`}>
          <div className={`flex items-center justify-between pb-2 border-b ${
            isLight ? "border-slate-200" : "border-slate-800/60"
          }`}>
            <span className={`font-bold ${isLight ? "text-slate-800" : "text-slate-300"}`}>Pending Syllabus Topics Source</span>
            <button
              onClick={() => setUseAutoPending(!useAutoPending)}
              className={`text-[10px] font-bold hover:underline ${isLight ? "text-slate-700" : "text-slate-300"}`}
            >
              {useAutoPending ? "Switch to Manual Override" : "Switch to Auto Syllabus"}
            </button>
          </div>

          {useAutoPending ? (
            <div className="flex justify-between items-center text-xs">
              <div>
                <p className={`font-bold ${isLight ? "text-slate-800" : "text-white"}`}>Auto Syllabus Synced</p>
                <p className="text-slate-500 text-[10px] font-medium">Pulled live from your Subject Syllabus Manager list.</p>
              </div>
              <span className={`font-mono font-bold py-1 px-3 rounded-lg border text-sm ${
                isLight ? "bg-white text-slate-800 border-slate-200" : "bg-[#161B22] text-slate-200 border-slate-700"
              }`}>
                {autoPending} Topics
              </span>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">Enter Custom Pending Topics Count</label>
              <input
                type="number"
                min="0"
                placeholder="e.g., 45"
                className={`w-full rounded-lg p-2.5 outline-none focus:border-slate-400 font-semibold border ${
                  isLight ? "bg-white border-slate-200 text-black" : "bg-[#161B22] text-white border-slate-800"
                }`}
                value={customPendingOverride}
                onChange={(e) => setCustomPendingOverride(e.target.value)}
              />
            </div>
          )}
        </div>
      </div>

      {/* Calculation Display Board */}
      <div className="grid grid-cols-2 gap-4">
        {/* Remaining Days */}
        <div className={`border rounded-xl p-4 text-center ${
          isLight ? "bg-slate-50 border-slate-200" : "bg-[#0A0C10] border-slate-800"
        }`}>
          <p className="text-slate-500 text-[10px] uppercase font-bold tracking-wider">Remaining Days</p>
          <h4 className={`text-2xl font-black mt-1 ${isLight ? "text-black" : "text-white"}`}>
            {remainingDays} <span className="text-slate-600 text-xs font-semibold">Days</span>
          </h4>
        </div>

        {/* Pending Topics */}
        <div className={`border rounded-xl p-4 text-center ${
          isLight ? "bg-slate-50 border-slate-200" : "bg-[#0A0C10] border-slate-800"
        }`}>
          <p className="text-slate-500 text-[10px] uppercase font-bold tracking-wider">Pending Topics</p>
          <h4 className={`text-2xl font-black mt-1 ${isLight ? "text-black" : "text-white"}`}>
            {activePendingCount} <span className="text-slate-600 text-xs font-semibold">Topics</span>
          </h4>
        </div>
      </div>

      {/* Target Pace Banner - Clean neutral without blue background */}
      <div className={`p-5 rounded-2xl text-center space-y-2.5 border ${
        isLight 
          ? "bg-slate-50 border-slate-200 text-slate-800" 
          : "bg-[#0A0C10] border-slate-800 text-white"
      }`}>
        <p className={`text-xs uppercase font-black tracking-widest ${isLight ? "text-slate-700" : "text-slate-300"}`}>
          REQUIRED DAILY STUDY VELOCITY
        </p>
        <h2 className={`text-3xl font-black tracking-tight font-mono ${isLight ? "text-slate-900" : "text-white"}`}>
          {requiredPace} <span className={`text-base font-semibold ${isLight ? "text-slate-600" : "text-slate-400"}`}>topics / day</span>
        </h2>
        
        {remainingDays > 0 ? (
          <p className={`text-xs font-medium leading-relaxed max-w-sm mx-auto ${isLight ? "text-slate-700" : "text-slate-400"}`}>
            To fully complete your scheduled syllabus before your target of{" "}
            <span className={isLight ? "text-black font-extrabold" : "text-white font-bold"}>
              {new Date(`${targetDateStr}T${targetTimeStr || "00:00"}`).toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric"
              })} at {targetTimeStr || "00:00"}
            </span>
            , you must target cover at least <span className={isLight ? "text-black font-extrabold" : "text-white font-bold"}>{requiredPace}</span> topic(s) every single day.
          </p>
        ) : (
          <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-rose-400">
            <AlertCircle className="w-4 h-4" />
            <span>Target date & time is set in the past or is today! Please update.</span>
          </div>
        )}
      </div>
    </div>
  );
};
