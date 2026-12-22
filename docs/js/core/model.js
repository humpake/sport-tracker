import { mondayOf } from "./dates.js";
import { metFor, sportById } from "./sports.js";

export const emptyState = () => ({
  version: 1,
  sessions: [],
  weights: [], // { date, kg }, one per day, oldest first
  days: {}, // date -> "sick" | "holiday"
  targets: [], // { from: Monday, type: "sessions" | "hours", value }, oldest first
  settings: { weighInDay: 0, weighInSkipped: null, lastBackup: null },
  profile: { heightCm: null, birthYear: null, sex: null }, // sex: "male" | "female" | null
});

export const DEFAULT_TARGET = { type: "sessions", value: 3 };

const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

export function putSession(state, session) {
  const at = state.sessions.findIndex((s) => s.id === session.id);
  if (at >= 0) state.sessions[at] = session;
  else state.sessions.push(session);
  state.sessions.sort((a, b) => byDate(a, b) || a.createdAt - b.createdAt);
}

export function removeSession(state, id) {
  state.sessions = state.sessions.filter((s) => s.id !== id);
}

export function putWeight(state, date, kg) {
  state.weights = [...state.weights.filter((w) => w.date !== date), { date, kg }].sort(byDate);
}

export function removeWeight(state, date) {
  state.weights = state.weights.filter((w) => w.date !== date);
}

export function markDay(state, date, mark) {
  if (mark) state.days[date] = mark;
  else delete state.days[date];
}

/** Weight on a day: the latest one logged by then, or else the first one after. */
export function weightOn(weights, date) {
  let found = null;
  for (const w of weights) {
    if (w.date <= date) found = w;
    else return (found ?? w).kg;
  }
  return found?.kg ?? null;
}

/** The target in force in the week starting on `monday`. */
export function targetFor(targets, monday) {
  let found = null;
  for (const t of targets) if (t.from <= monday) found = t;
  return found ?? targets[0] ?? DEFAULT_TARGET;
}

/** A new target counts from the current week, so finished weeks keep their result. */
export function setTarget(state, today, type, value) {
  const from = mondayOf(today);
  if (!state.targets.length) state.targets.push({ from: "2000-01-03", ...DEFAULT_TARGET });
  state.targets = [...state.targets.filter((t) => t.from !== from), { from, type, value }]
    .sort((a, b) => (a.from < b.from ? -1 : 1));
}

export const speedKmh = (s) =>
  s.distanceKm > 0 && s.durationSec > 0 ? s.distanceKm / (s.durationSec / 3600) : null;

/** Estimated kcal: MET x kg x hours. Null when no weight has been logged yet. */
export function estimateCalories(session, weights) {
  const kg = weightOn(weights, session.date);
  if (!kg || !session.durationSec) return null;
  return Math.round(metFor(sportById(session.sport), speedKmh(session)) * kg * (session.durationSec / 3600));
}

/** A typed-in number wins over the estimate. */
export const caloriesOf = (session, weights) => session.kcal ?? estimateCalories(session, weights);

const SEX_TERM = { male: 5, female: -161 };

/**
 * Resting energy use in kcal per day, by the Mifflin-St Jeor equation. Without a
 * sex it uses the midpoint of the two. Null until weight, height and age are known.
 */
export function restingRate(profile, kg, today) {
  if (!kg || !profile.heightCm || !profile.birthYear) return null;
  const age = Number(today.slice(0, 4)) - profile.birthYear;
  const term = SEX_TERM[profile.sex] ?? (SEX_TERM.male + SEX_TERM.female) / 2;
  return Math.round(10 * kg + 6.25 * profile.heightCm - 5 * age + term);
}
