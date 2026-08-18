/**
 * Utilities for formatting and manipulating 12-hour AM/PM time strings
 */

export function formatTimeTo12Hour(timeStr?: string, lowercase = false): string {
  if (!timeStr || typeof timeStr !== "string") return "";
  const clean = timeStr.trim();
  if (!clean.includes(":")) return clean;
  
  const [hStr, mStr] = clean.split(":");
  let h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  
  if (isNaN(h) || isNaN(m)) return clean;
  
  const ampm = h >= 12 ? (lowercase ? "pm" : "PM") : (lowercase ? "am" : "AM");
  h = h % 12;
  if (h === 0) h = 12;
  
  const formattedH = String(h);
  const formattedM = String(m).padStart(2, "0");
  return `${formattedH}:${formattedM} ${ampm}`;
}

export function formatSectographDate(dateStr?: string): string {
  if (!dateStr) return "Today";
  try {
    const parts = dateStr.split("-");
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const d = new Date(year, month, day);
      const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
      const dayName = days[d.getDay()] || "";
      const monthName = months[d.getMonth()] || "";
      return `${dayName}, ${day} ${monthName}`;
    }
  } catch {
    // fallback
  }
  return dateStr;
}

export function formatDurationPill(hours: number): string {
  if (hours <= 0) return "0h";
  if (hours < 1) {
    const mins = Math.max(1, Math.round(hours * 60));
    return `${mins}m`;
  }
  const rounded = Math.round(hours * 100) / 100;
  if (Number.isInteger(rounded)) {
    return `${rounded}h`;
  }
  const wholeHours = Math.floor(rounded);
  const remainingMins = Math.round((rounded - wholeHours) * 60);
  if (remainingMins === 0) return `${wholeHours}h`;
  if (wholeHours === 0) return `${remainingMins}m`;
  return `${wholeHours}h ${remainingMins}m`;
}

export function formatTimeRangeTo12Hour(startTime?: string, endTime?: string, allDay?: boolean): string {
  if (allDay) return "All Day";
  if (!startTime) return "";
  const startFmt = formatTimeTo12Hour(startTime);
  if (!endTime) return startFmt;
  const endFmt = formatTimeTo12Hour(endTime);
  return `${startFmt} - ${endFmt}`;
}

/**
 * Parses "HH:MM" (or "H:MM") into numeric { hours, minutes }
 */
export function parseTimeToHoursMinutes(timeStr: string): { hours: number; minutes: number } {
  if (!timeStr || !timeStr.includes(":")) {
    return { hours: 9, minutes: 0 };
  }
  const [hStr, mStr] = timeStr.split(":");
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  return {
    hours: isNaN(h) ? 9 : Math.max(0, Math.min(23, h)),
    minutes: isNaN(m) ? 0 : Math.max(0, Math.min(59, m))
  };
}

/**
 * Formats hours (0..23) and minutes (0..59) to "HH:MM"
 */
export function formatToHHMM(hours: number, minutes: number): string {
  const safeH = Math.max(0, Math.min(23, hours));
  const safeM = Math.max(0, Math.min(59, minutes));
  return `${String(safeH).padStart(2, "0")}:${String(safeM).padStart(2, "0")}`;
}

/**
 * Returns current local time formatted as "HH:MM" (24-hour)
 */
export function getCurrentTimeHHMM(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, "0");
  const m = String(now.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

/**
 * Calculates a new HH:MM time by adding hoursOffset (can be fractional or negative)
 */
export function addHoursToTime(timeStr: string, hoursOffset: number): string {
  if (!timeStr || !timeStr.includes(":")) return "10:00";
  const [hStr, mStr] = timeStr.split(":");
  let h = parseInt(hStr, 10);
  let m = parseInt(mStr, 10);
  if (isNaN(h)) h = 9;
  if (isNaN(m)) m = 0;

  const totalMin = h * 60 + m + Math.round(hoursOffset * 60);
  let wrappedMin = totalMin % (24 * 60);
  if (wrappedMin < 0) wrappedMin += 24 * 60;

  const newH = Math.floor(wrappedMin / 60);
  const newM = wrappedMin % 60;

  return `${String(newH).padStart(2, "0")}:${String(newM).padStart(2, "0")}`;
}

/**
 * Calculates duration in hours between two HH:MM strings
 */
export function calculateDurationHours(startTime: string, endTime: string): number {
  if (!startTime || !endTime || !startTime.includes(":") || !endTime.includes(":")) return 1;
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  if (isNaN(sh) || isNaN(sm) || isNaN(eh) || isNaN(em)) return 1;

  let startTotal = sh * 60 + sm;
  let endTotal = eh * 60 + em;
  if (endTotal <= startTotal) {
    endTotal += 24 * 60; // next day wrap
  }
  const diffMinutes = endTotal - startTotal;
  const hours = Math.round((diffMinutes / 60) * 10) / 10;
  return hours > 0 ? hours : 1;
}

/**
 * Calculates duration in hours between two full (date + time) instances.
 * Accurately handles multi-day, overnight, and fractional time differences.
 */
export function calculateDateTimeDuration(
  startDate?: string,
  startTime?: string,
  endDate?: string,
  endTime?: string
): number {
  const sDate = startDate || "2026-01-01";
  const eDate = endDate || sDate;
  const sTime = startTime || "09:00";
  const eTime = endTime || "10:00";

  try {
    const [sYear, sMonth, sDay] = sDate.split("-").map(Number);
    const [sHour, sMin] = sTime.split(":").map(Number);
    const startDt = new Date(sYear, (sMonth || 1) - 1, sDay || 1, sHour || 0, sMin || 0, 0);

    const [eYear, eMonth, eDay] = eDate.split("-").map(Number);
    const [eHour, eMin] = eTime.split(":").map(Number);
    const endDt = new Date(eYear, (eMonth || 1) - 1, eDay || 1, eHour || 0, eMin || 0, 0);

    const diffMs = endDt.getTime() - startDt.getTime();
    if (isNaN(diffMs)) return 1;

    let diffHours = diffMs / (1000 * 60 * 60);

    // If end is before or equal to start
    if (diffHours <= 0) {
      if (sDate === eDate) {
        // User selected an overnight window like 23:00 to 01:00 on same labeled date
        diffHours += 24;
      } else {
        diffHours = 0.25; // 15 min minimum
      }
    }

    const rounded = Math.round(diffHours * 100) / 100;
    return rounded > 0 ? rounded : 0.25;
  } catch {
    return calculateDurationHours(sTime, eTime);
  }
}

