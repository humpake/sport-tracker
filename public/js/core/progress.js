import { addDays, mondayOf, weekday } from "./dates.js";
import { targetFor } from "./model.js";

export function weekProgress(state, monday) {
  const sunday = addDays(monday, 6);
  const sessions = state.sessions.filter((s) => s.date >= monday && s.date <= sunday);
  const target = targetFor(state.targets, monday);
  const done = target.type === "hours"
    ? sessions.reduce((sum, s) => sum + s.durationSec, 0) / 3600
    : sessions.length;
  let dayOff = false;
  for (let i = 0; i < 7; i++) if (state.days[addDays(monday, i)]) dayOff = true;
  return { monday, target, done, hit: done >= target.value, dayOff };
}

/**
 * Weeks on target in a row. A week that hits the target adds one. A missed week
 * resets the streak unless it has a sick day or holiday, or is still going on.
 */
export function streak(state, today) {
  if (!state.sessions.length) return { current: 0, best: 0 };
  const thisWeek = mondayOf(today);
  let current = 0;
  let best = 0;
  for (let monday = mondayOf(state.sessions[0].date); monday <= thisWeek; monday = addDays(monday, 7)) {
    const week = weekProgress(state, monday);
    if (week.hit) current += 1;
    else if (!week.dayOff && monday !== thisWeek) current = 0;
    best = Math.max(best, current);
  }
  return { current, best };
}

/** True from the weigh-in day until a weight is logged or the week is skipped. */
export function weighInDue(state, today) {
  const { weighInDay, weighInSkipped } = state.settings;
  if (weighInDay === null || weekday(today) < weighInDay) return false;
  const monday = mondayOf(today);
  if (weighInSkipped === monday) return false;
  return !state.weights.some((w) => w.date >= monday && w.date <= today);
}
