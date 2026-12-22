import {
  addDays, addMonths, daysBetween, fullDay, mondayOf, monthEnd, monthName, monthOf, monthStart, shortDay, shortMonth,
} from "./dates.js";
import { caloriesOf, speedKmh } from "./model.js";
import { sportById, sportKey, sportName } from "./sports.js";

export const inRange = (sessions, from, to) => sessions.filter((s) => s.date >= from && s.date <= to);

export function totals(sessions, weights) {
  const sum = { sessions: sessions.length, durationSec: 0, distanceKm: 0, kcal: 0 };
  for (const s of sessions) {
    sum.durationSec += s.durationSec;
    sum.distanceKm += s.distanceKm ?? 0;
    sum.kcal += caloriesOf(s, weights) ?? 0;
  }
  return sum;
}

export function bySport(sessions, weights) {
  const groups = new Map();
  for (const s of sessions) {
    const key = sportKey(s);
    if (!groups.has(key)) groups.set(key, { key, sport: s.sport, name: sportName(s), list: [] });
    groups.get(key).list.push(s);
  }
  return [...groups.values()].map(({ list, ...group }) => ({ ...group, ...totals(list, weights) }));
}

/** The week, month, year or whole history around `anchor`. */
export function periodRange(kind, anchor, sessions, today) {
  if (kind === "week") {
    const from = mondayOf(anchor);
    const to = addDays(from, 6);
    return { from, to, label: `${shortDay(from)} to ${fullDay(to)}` };
  }
  if (kind === "month") {
    const month = monthOf(anchor);
    return { from: monthStart(month), to: monthEnd(month), label: monthName(month) };
  }
  if (kind === "year") {
    const year = anchor.slice(0, 4);
    return { from: `${year}-01-01`, to: `${year}-12-31`, label: year };
  }
  return { from: sessions[0]?.date ?? today, to: today, label: "All time" };
}

export function shiftAnchor(kind, anchor, n) {
  if (kind === "week") return addDays(anchor, 7 * n);
  if (kind === "month") return monthStart(addMonths(monthOf(anchor), n));
  return monthStart(addMonths(monthOf(anchor), 12 * n));
}

/**
 * The period before, for comparison. While a period is still running, only the
 * same number of days is compared, so a half-finished month is judged fairly.
 */
export function previousRange(kind, anchor, sessions, today) {
  if (kind === "all") return null;
  const now = periodRange(kind, anchor, sessions, today);
  const before = periodRange(kind, shiftAnchor(kind, now.from, -1), sessions, today);
  const running = today >= now.from && today < now.to;
  if (!running) return { ...before, partial: false };
  const to = addDays(before.from, daysBetween(now.from, today));
  return { ...before, to: to < before.to ? to : before.to, partial: true };
}

/** Bars for the chart: days in a week or month, months in a year. */
export function buckets(kind, range, sessions, weights) {
  const out = [];
  const add = (from, to, label, title) =>
    out.push({ label, title, ...totals(inRange(sessions, from, to), weights) });
  if (kind === "week" || kind === "month") {
    for (let d = range.from, i = 0; d <= range.to; d = addDays(d, 1), i++) {
      const day = Number(d.slice(8));
      const label = kind === "week" ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]
        : day === 1 || day % 5 === 0 && day < 30 ? String(day) : "";
      add(d, d, label, shortDay(d));
    }
    return out;
  }
  const first = monthOf(range.from);
  const last = monthOf(range.to);
  if (kind === "all" && addMonths(first, 18) < last) {
    for (let y = Number(first.slice(0, 4)); y <= Number(last.slice(0, 4)); y++) {
      add(`${y}-01-01`, `${y}-12-31`, String(y), String(y));
    }
    return out;
  }
  const many = kind === "all" && addMonths(first, 11) < last;
  for (let m = first, i = 0; m <= last; m = addMonths(m, 1), i++) {
    add(monthStart(m), monthEnd(m), many && i % 3 ? "" : shortMonth(m), monthName(m));
  }
  return out;
}

const MIN_PACE_KM = 1; // shorter distances make pace meaningless

export function bestsBySport(sessions) {
  const groups = new Map();
  for (const s of sessions) {
    const key = sportKey(s);
    const g = groups.get(key)
      ?? { key, sport: s.sport, name: sportName(s), count: 0, distance: null, duration: null, pace: null };
    g.count += 1;
    if (s.distanceKm > (g.distance?.distanceKm ?? 0)) g.distance = s;
    if (s.durationSec > (g.duration?.durationSec ?? 0)) g.duration = s;
    if (sportById(s.sport).pace && s.distanceKm >= MIN_PACE_KM && speedKmh(s) > (g.pace ? speedKmh(g.pace) : 0)) g.pace = s;
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count);
}

export function bestWeeks(sessions) {
  const weeks = new Map();
  for (const s of sessions) {
    const monday = mondayOf(s.date);
    const w = weeks.get(monday) ?? { monday, durationSec: 0, distanceKm: 0 };
    w.durationSec += s.durationSec;
    w.distanceKm += s.distanceKm ?? 0;
    weeks.set(monday, w);
  }
  const top = (field) => [...weeks.values()].reduce((a, b) => (b[field] > (a?.[field] ?? 0) ? b : a), null);
  return { duration: top("durationSec"), distance: top("distanceKm") };
}

/** Which bests a session holds, once there is an earlier session to beat. */
export function recordsSetBy(session, sessions) {
  const best = bestsBySport(sessions).find((b) => b.key === sportKey(session));
  if (!best || best.count < 2) return [];
  return [
    best.distance?.id === session.id && "longest distance",
    best.duration?.id === session.id && "longest time",
    best.pace?.id === session.id && "fastest pace",
  ].filter(Boolean);
}

/** Calories burned in activities over a period, averaged over the days so far. */
export function calorieSummary(sessions, weights, range, today) {
  const perDay = new Map();
  for (const s of inRange(sessions, range.from, range.to)) {
    perDay.set(s.date, (perDay.get(s.date) ?? 0) + (caloriesOf(s, weights) ?? 0));
  }
  const total = [...perDay.values()].reduce((a, b) => a + b, 0);
  const last = today < range.to ? today : range.to;
  const days = Math.max(1, daysBetween(range.from, last) + 1);
  const top = [...perDay].reduce((a, b) => (b[1] > (a?.[1] ?? 0) ? b : a), null);
  return {
    total,
    days,
    perDay: total / days,
    perActiveDay: perDay.size ? total / perDay.size : 0,
    top: top && { date: top[0], kcal: top[1] },
  };
}
