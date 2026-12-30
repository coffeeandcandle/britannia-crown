import "server-only";
import { query } from "./db";

// Tutor pay runs in 28-day cycles from the day a position starts. Cycle 1 covers the start date and the
// 27 days after it, and is paid on day 28 (start + 28 days); then the next cycle begins, and so on.
// Only completed lessons count, and only subject lessons: consultations and strategy sessions are left out.
export const CYCLE_DAYS = 28;
const NOT_A_LESSON = /consult|strategy/i;

export type Position = {
  id: number; staff_id: number; staff_name: string; family_id: number; family_name: string;
  child_id: number | null; child_name: string | null; start_date: string; hourly_rate: string; ended_on: string | null;
};
export type TimesheetLesson = { id: number; title: string; date: string; minutes: number; amount: number };
export type Cycle = { index: number; from: string; to: string; payDate: string; lessons: TimesheetLesson[]; hours: number; amount: number; status: "paid-date-passed" | "current" | "upcoming" };
export type PositionSheet = Position & { cycles: Cycle[]; current: Cycle };

const DAY = 86400000;
const toDate = (s: string) => new Date(`${s}T00:00:00Z`);
const fmt = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => fmt(new Date(toDate(s).getTime() + n * DAY));
const todayUk = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());

export const listPositions = () =>
  query<Position>(
    `SELECT p.id, p.staff_id, s.name AS staff_name, p.family_id, f.name AS family_name, p.child_id, c.name AS child_name,
            to_char(p.start_date, 'YYYY-MM-DD') AS start_date, p.hourly_rate::text AS hourly_rate,
            to_char(p.ended_on, 'YYYY-MM-DD') AS ended_on
       FROM tutor_positions p JOIN staff s ON s.id = p.staff_id JOIN families f ON f.id = p.family_id
       LEFT JOIN children c ON c.id = p.child_id
      ORDER BY p.ended_on IS NOT NULL, s.name, f.name`,
  );

function cycleFor(start: string, index: number, today: string, lessons: TimesheetLesson[], rate: number): Cycle {
  const from = addDays(start, index * CYCLE_DAYS);
  const to = addDays(from, CYCLE_DAYS - 1);
  const payDate = addDays(from, CYCLE_DAYS);
  const mine = lessons.filter((l) => l.date >= from && l.date <= to).map((l) => ({ ...l, amount: Math.round((l.minutes / 60) * rate * 100) / 100 }));
  const minutes = mine.reduce((n, l) => n + l.minutes, 0);
  return {
    index, from, to, payDate, lessons: mine,
    hours: Math.round((minutes / 60) * 100) / 100,
    amount: Math.round(mine.reduce((n, l) => n + l.amount, 0) * 100) / 100,
    status: payDate <= today ? "paid-date-passed" : from <= today ? "current" : "upcoming",
  };
}

export async function timesheets(): Promise<PositionSheet[]> {
  const positions = await listPositions();
  if (positions.length === 0) return [];
  const lessons = await query<{ id: number; staff_id: number; family_id: number; child_id: number | null; title: string; date: string; minutes: number }>(
    `SELECT id, staff_id, family_id, child_id, title, minutes, to_char((starts_at AT TIME ZONE 'Europe/London')::date, 'YYYY-MM-DD') AS date
       FROM sessions WHERE status = 'completed' AND staff_id = ANY($1::int[]) ORDER BY starts_at`,
    [positions.map((p) => p.staff_id)],
  );
  const today = todayUk();
  return positions.map((p) => {
    const rate = Number(p.hourly_rate);
    const end = p.ended_on ?? "9999-12-31";
    const mine = lessons
      .filter((l) => l.staff_id === p.staff_id && l.family_id === p.family_id && (p.child_id === null || l.child_id === p.child_id))
      .filter((l) => !NOT_A_LESSON.test(l.title) && l.date >= p.start_date && l.date <= end)
      .map((l) => ({ id: l.id, title: l.title, date: l.date, minutes: l.minutes, amount: 0 }));
    // Every cycle from the start up to the one that contains today (or the end date).
    const last = Math.max(0, Math.floor((toDate(p.ended_on && p.ended_on < today ? p.ended_on : today).getTime() - toDate(p.start_date).getTime()) / (CYCLE_DAYS * DAY)));
    const cycles = Array.from({ length: last + 1 }, (_, i) => cycleFor(p.start_date, i, today, mine, rate)).reverse();
    return { ...p, cycles, current: cycles[0] };
  });
}
