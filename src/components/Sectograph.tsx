import React, { useState, useEffect } from "react";
import { CalendarTask, isTaskActiveOnDate, expandRecurringTasks } from "../types";

interface SectographProps {
  tasks: CalendarTask[];
  selectedDate: string; // YYYY-MM-DD
  viewMode: "6H" | "12H" | "24H";
  themeMode?: string;
}

export const Sectograph: React.FC<SectographProps> = ({ tasks, selectedDate, viewMode, themeMode }) => {
  const [time, setTime] = useState(new Date());
  const isDark = themeMode === "dark";

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const centerX = 150;
  const centerY = 150;
  const outerRadius = 135;
  const innerRadius = 80;

  // Helper to convert polar coordinates to Cartesian
  const polarToCartesian = (cx: number, cy: number, r: number, angleInDegrees: number) => {
    const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
    return {
      x: cx + r * Math.cos(angleInRadians),
      y: cy + r * Math.sin(angleInRadians)
    };
  };

  // Helper to describe an SVG path for an annulus sector
  const describeAnnulusSector = (
    cx: number,
    cy: number,
    innerR: number,
    outerR: number,
    startAngle: number,
    endAngle: number
  ) => {
    let diff = endAngle - startAngle;
    if (diff < 0) diff += 360;
    if (diff >= 360) diff = 359.99;
    const adjustedEndAngle = startAngle + diff;

    const pStartOuter = polarToCartesian(cx, cy, outerR, startAngle);
    const pEndOuter = polarToCartesian(cx, cy, outerR, adjustedEndAngle);
    const pStartInner = polarToCartesian(cx, cy, innerR, startAngle);
    const pEndInner = polarToCartesian(cx, cy, innerR, adjustedEndAngle);

    const largeArcFlag = diff <= 180 ? "0" : "1";

    return [
      "M", pStartOuter.x, pStartOuter.y,
      "A", outerR, outerR, 0, largeArcFlag, 1, pEndOuter.x, pEndOuter.y,
      "L", pEndInner.x, pEndInner.y,
      "A", innerR, innerR, 0, largeArcFlag, 0, pStartInner.x, pStartInner.y,
      "Z"
    ].join(" ");
  };

  // Helper to convert time string "HH:MM" to decimal hour
  const timeToDecimal = (timeStr: string): number => {
    const [h, m] = timeStr.split(":").map(Number);
    return h + m / 60;
  };

  // Get current decimal time of today
  const currentHours = time.getHours();
  const currentMinutes = time.getMinutes();
  const currentSeconds = time.getSeconds();
  const decimalNow = currentHours + currentMinutes / 60 + currentSeconds / 3600;

  // Filter and expand tasks for selected date (including recurring tasks)
  const todaysTasks = expandRecurringTasks(tasks, selectedDate);

  // Map tasks to sectors based on view mode and filter out tasks outside active visual window
  const sectors: Array<{
    task: CalendarTask;
    startAngle: number;
    endAngle: number;
    color: string;
  }> = [];

  const maxHours = viewMode === "24H" ? 24 : viewMode === "12H" ? 12 : 6;
  let beforeLimit = 2;
  let afterLimit = 10;
  if (viewMode === "6H") {
    beforeLimit = 1;
    afterLimit = 5;
  } else if (viewMode === "24H") {
    beforeLimit = 4;
    afterLimit = 20;
  }

  for (const task of todaysTasks) {
    const startDec = timeToDecimal(task.startTime);
    let endDec = timeToDecimal(task.endTime);
    if (endDec < startDec) endDec += 24; // spans past midnight

    const duration = endDec - startDec;

    // Relative start from decimal now
    let relativeStart = startDec - decimalNow;
    while (relativeStart < -12) relativeStart += 24;
    while (relativeStart >= 12) relativeStart -= 24;

    const relativeEnd = relativeStart + duration;

    // Check if task overlaps with the view mode's window [ -beforeLimit, afterLimit ]
    if (relativeEnd > -beforeLimit && relativeStart < afterLimit) {
      // "Sectograph curent program full show"
      // If a task is currently active (running right now), we render it fully (starting from its past start time, up to beforeLimit).
      // For all other tasks (which are totally in the past or in the future), we clear the past portion.
      const isCurrentActive = relativeStart <= 0 && relativeEnd > 0;
      const vStart = isCurrentActive ? Math.max(-beforeLimit, relativeStart) : Math.max(0, relativeStart);
      const vEnd = Math.min(afterLimit, relativeEnd);

      if (vStart < vEnd) {
        // Map relative offsets to absolute hours of the day
        const startHour = decimalNow + vStart;
        const endHour = decimalNow + vEnd;

        // Convert absolute hours to clock face angles (with positive modulo to handle past/negative hours)
        const startAngle = ((((startHour % maxHours) + maxHours) % maxHours) / maxHours) * 360;
        const endAngle = ((((endHour % maxHours) + maxHours) % maxHours) / maxHours) * 360;

        sectors.push({
          task,
          startAngle,
          endAngle,
          color: task.color || "#3b82f6"
        });
      }
    }
  }

  // Render ticks and clock numbers
  const ticks = [];
  const numbers = [];
  const tickCount = maxHours * 4; // 15-minute ticks

  for (let i = 0; i < tickCount; i++) {
    const angle = (i / tickCount) * 360;
    const isHour = i % 4 === 0;
    const tickLen = isHour ? 8 : 4;
    const r1 = outerRadius;
    const r2 = outerRadius - tickLen;
    const p1 = polarToCartesian(centerX, centerY, r1, angle);
    const p2 = polarToCartesian(centerX, centerY, r2, angle);

    ticks.push(
      <line
        key={`tick-${i}`}
        x1={p1.x}
        y1={p1.y}
        x2={p2.x}
        y2={p2.y}
        stroke={isDark ? "#94a3b8" : "#000000"}
        strokeWidth={isHour ? 1.5 : 0.75}
        opacity={isDark ? 0.8 : 0.9}
      />
    );
  }

  // Draw numbers inside the dial
  for (let h = 1; h <= maxHours; h++) {
    const angle = (h / maxHours) * 360;
    // Offset slightly inwards from the outer rim
    const p = polarToCartesian(centerX, centerY, outerRadius - 18, angle);
    numbers.push(
      <text
        key={`num-${h}`}
        x={p.x}
        y={p.y}
        className={`${isDark ? "fill-white" : "fill-black"} font-sans font-black`}
        fontSize="10"
        textAnchor="middle"
        dominantBaseline="middle"
      >
        {h}
      </text>
    );
  }

  // Get current time angle for hands
  let hourAngle = 0;
  if (viewMode === "24H") {
    hourAngle = (decimalNow / 24) * 360;
  } else if (viewMode === "12H") {
    hourAngle = ((decimalNow % 12) / 12) * 360;
  } else {
    hourAngle = ((decimalNow % 6) / 6) * 360;
  }

  // Standard 60-unit clock angles for minutes and seconds
  const minuteAngle = ((currentMinutes + currentSeconds / 60) / 60) * 360;
  const secondAngle = (currentSeconds / 60) * 360;

  // Calculate tip positions of the hour, minute, and second hands
  const pHourHand = polarToCartesian(centerX, centerY, innerRadius, hourAngle);
  const pMinuteHand = polarToCartesian(centerX, centerY, 108, minuteAngle);
  const pSecondHand = polarToCartesian(centerX, centerY, 130, secondAngle);

  // Border line positions (current time boundary between before and after)
  const pBorderStart = polarToCartesian(centerX, centerY, innerRadius, hourAngle);
  const pBorderEnd = polarToCartesian(centerX, centerY, outerRadius, hourAngle);

  // Formatting helper for hub - HH:MM:SS format as requested
  const formatHubTime = () => {
    let h = time.getHours();
    const ampm = h >= 12 ? "PM" : "AM";
    h = h % 12;
    h = h ? h : 12; // 0 hour is 12
    const displayHour = String(h).padStart(2, "0");
    const m = String(time.getMinutes()).padStart(2, "0");
    const s = String(time.getSeconds()).padStart(2, "0");
    return { timeStr: `${displayHour}:${m}:${s}`, ampm };
  };

  const hubInfo = formatHubTime();
  const daysOfWeek = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const hubDayStr = `${daysOfWeek[time.getDay()]} ${time.getDate()}`;

  return (
    <div className="relative flex flex-col items-center justify-center p-1 w-full select-none">
      {/* Visual watch face card wrapper */}
      <div 
        style={{ borderColor: "#000000" }} 
        className={`relative backdrop-blur-md rounded-full shadow-2xl border-4 w-[240px] h-[240px] p-1 flex items-center justify-center transition-all duration-300 ${
          isDark ? "bg-slate-900/95" : "bg-white/95"
        }`}
      >
        <svg width="100%" height="100%" viewBox="0 0 300 300" className="select-none overflow-visible">
          <defs>
            <clipPath id="dial-clip">
              <circle cx={centerX} cy={centerY} r={outerRadius} />
            </clipPath>
          </defs>

          {/* Outer Ring Shadow Background */}
          <circle cx={centerX} cy={centerY} r={outerRadius} fill={isDark ? "#0d1117" : "#fafbfd"} stroke={isDark ? "#30363d" : "#cbd5e1"} strokeWidth="2" />

          {/* Render Task Sectors */}
          {sectors.map((sec, idx) => {
            const pathData = describeAnnulusSector(centerX, centerY, innerRadius, outerRadius, sec.startAngle, sec.endAngle);
            
            // Calculate a point in the middle of the sector to place the text label
            let diff = sec.endAngle - sec.startAngle;
            if (diff < 0) diff += 360;
            const midAngle = (sec.startAngle + diff / 2) % 360;
            const textRadius = (innerRadius + outerRadius) / 2;
            const textPos = polarToCartesian(centerX, centerY, textRadius, midAngle);

            // Wrap text adaptive to the view mode's sector sizes
            const maxLen = viewMode === "6H" ? 22 : viewMode === "12H" ? 16 : 12;
            const labelText = sec.task.title.length > maxLen ? sec.task.title.substring(0, maxLen - 2) + ".." : sec.task.title;
            const labelFontSize = viewMode === "6H" ? "10" : viewMode === "12H" ? "9" : "8";

            return (
              <g key={`sec-${sec.task.id}-${idx}`} className="group cursor-pointer">
                <path
                  d={pathData}
                  fill={sec.color}
                  opacity="0.85"
                  className="transition-all duration-300 hover:opacity-100"
                  stroke={isDark ? "#0d1117" : "#ffffff"}
                  strokeWidth="1.5"
                />
                {/* Text along the circular arc */}
                <text
                  x={textPos.x}
                  y={textPos.y}
                  fill="#ffffff"
                  fontSize={labelFontSize}
                  fontWeight="900"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  transform={`rotate(${midAngle > 90 && midAngle < 270 ? midAngle + 180 : midAngle}, ${textPos.x}, ${textPos.y})`}
                  className="pointer-events-none font-sans fill-white font-extrabold drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
                >
                  {labelText}
                </text>
                <title>{`${sec.task.title} (${sec.task.startTime} - ${sec.task.endTime})`}</title>
              </g>
            );
          })}

          {/* Render Dial Ticks */}
          {ticks}

          {/* Render Hour Dial Numbers */}
          {numbers}

          {/* Inner Circle Frame */}
          <circle cx={centerX} cy={centerY} r={innerRadius} fill={isDark ? "#161b22" : "#ffffff"} stroke={isDark ? "#30363d" : "#cbd5e1"} strokeWidth="2" />

          {/* Analog Clock Hands (Hour, Minute, and Second) */}
          
          {/* 1. Hour Hand (Shorter, Thicker) */}
          <line
            x1={centerX}
            y1={centerY}
            x2={pHourHand.x}
            y2={pHourHand.y}
            stroke={isDark ? "#ffffff" : "#000000"}
            strokeWidth="4.5"
            strokeLinecap="round"
            className="transition-all duration-300"
          />

          {/* 2. Minute Hand (Medium Length, Medium Thickness) */}
          <line
            x1={centerX}
            y1={centerY}
            x2={pMinuteHand.x}
            y2={pMinuteHand.y}
            stroke={isDark ? "#e2e8f0" : "#1e293b"}
            strokeWidth="3"
            strokeLinecap="round"
            className="transition-all duration-300"
          />

          {/* 3. Second Hand (Longer, Thin, Vibrant Red) */}
          <line
            x1={centerX}
            y1={centerY}
            x2={pSecondHand.x}
            y2={pSecondHand.y}
            stroke="#ef4444"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {/* Second Hand Counterweight Indicator Dot */}
          <circle cx={pSecondHand.x} cy={pSecondHand.y} r="3" fill="#ef4444" />

          {/* Current time display inside the hub */}
          <g transform={`translate(${centerX}, ${centerY})`}>
            {/* Center dot */}
            <circle cx="0" cy="0" r="38" fill={isDark ? "#0d1117" : "#ffffff"} className="shadow-lg filter drop-shadow-md" />
            <circle cx="0" cy="0" r="38" fill="none" stroke={isDark ? "#30363d" : "#e2e8f0"} strokeWidth="1" />
            
            {/* AM/PM indicator */}
            <text x="0" y="-18" fill={isDark ? "#ffffff" : "#000000"} fontSize="9" fontWeight="black" textAnchor="middle">
              {hubInfo.ampm}
            </text>

            {/* Time digital string in HH:MM:SS format */}
            <text x="0" y="2" className={`font-sans font-black ${isDark ? "fill-white" : "fill-black"}`} fontSize="13" textAnchor="middle">
              {hubInfo.timeStr}
            </text>

            {/* Date string */}
            <text x="0" y="18" fill={isDark ? "#ffffff" : "#000000"} fontSize="9" fontWeight="black" textAnchor="middle" className="uppercase font-mono">
              {hubDayStr}
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
};
