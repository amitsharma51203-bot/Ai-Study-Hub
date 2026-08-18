import { StudyRecord, SolvedSession, CalendarTask } from "../types";

export interface StreakInfo {
  streak: number;
  isStudiedToday: boolean;
  totalStudyDays: number;
  lastStudyDate: string | null;
}

export function calculateDailyStreak(
  studyRecords: StudyRecord[] = [],
  solvedSessions: SolvedSession[] = [],
  tasks: CalendarTask[] = []
): StreakInfo {
  const datesSet = new Set<string>();

  studyRecords.forEach((rec) => {
    if (rec.date) datesSet.add(rec.date);
  });

  solvedSessions.forEach((sess) => {
    if (sess.date) datesSet.add(sess.date);
  });

  tasks.forEach((task) => {
    if (task.completed && task.date) datesSet.add(task.date);
  });

  if (datesSet.size === 0) {
    return {
      streak: 0,
      isStudiedToday: false,
      totalStudyDays: 0,
      lastStudyDate: null
    };
  }

  const sortedDates = Array.from(datesSet).sort();
  const lastStudyDate = sortedDates[sortedDates.length - 1];

  const today = new Date();
  const formatYMD = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const todayStr = formatYMD(today);
  const isStudiedToday = datesSet.has(todayStr);

  let checkDate = new Date(today);

  if (!isStudiedToday) {
    checkDate.setDate(checkDate.getDate() - 1);
    const yesterdayStr = formatYMD(checkDate);
    if (!datesSet.has(yesterdayStr)) {
      return {
        streak: 0,
        isStudiedToday: false,
        totalStudyDays: datesSet.size,
        lastStudyDate
      };
    }
  }

  let streak = 0;
  while (true) {
    const key = formatYMD(checkDate);
    if (datesSet.has(key)) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }

  return {
    streak,
    isStudiedToday,
    totalStudyDays: datesSet.size,
    lastStudyDate
  };
}
