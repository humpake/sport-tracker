import { isDate } from "./dates.js";
import { emptyState, putSession, putWeight } from "./model.js";
import { isSport } from "./sports.js";

const APP = "sport-tracker";

export const toBackup = (state, exportedAt) =>
  JSON.stringify({ app: APP, exportedAt, data: state }, null, 2);

const isPositive = (n) => typeof n === "number" && Number.isFinite(n) && n > 0;
const optional = (n) => n === null || n === undefined || isPositive(n);

function need(ok, what) {
  if (!ok) throw new Error(what);
}

/** Rebuilds a clean state from stored or restored data, or throws if any entry is broken. */
export function cleanState(data) {
  need(data && typeof data === "object" && data.version === 1, "This was made by a different version of the app.");
  const state = emptyState();
  const ids = new Set();
  for (const s of data.sessions ?? []) {
    need(s && /^[\w-]{1,64}$/.test(s.id) && !ids.has(s.id), "An activity in it is damaged.");
    need(isDate(s.date) && isSport(s.sport) && isPositive(s.durationSec), "An activity in it is damaged.");
    need(optional(s.distanceKm), "An activity in it is damaged.");
    ids.add(s.id);
    putSession(state, {
      id: s.id,
      date: s.date,
      sport: s.sport,
      customName: typeof s.customName === "string" ? s.customName.slice(0, 40) : "",
      durationSec: s.durationSec,
      distanceKm: s.distanceKm ?? null,
      kcal: isPositive(s.kcal) ? s.kcal : null,
      feel: ["worse", "normal", "better"].includes(s.feel) ? s.feel : "normal",
      fasted: s.fasted === true,
      note: typeof s.note === "string" ? s.note : "",
      createdAt: Number.isFinite(s.createdAt) ? s.createdAt : 0,
    });
  }
  for (const w of data.weights ?? []) {
    need(w && isDate(w.date) && isPositive(w.kg), "A weight in it is damaged.");
    putWeight(state, w.date, w.kg);
  }
  for (const [date, mark] of Object.entries(data.days ?? {})) {
    need(isDate(date) && ["sick", "holiday"].includes(mark), "A sick day or holiday in it is damaged.");
    state.days[date] = mark;
  }
  for (const t of data.targets ?? []) {
    need(t && isDate(t.from) && ["sessions", "hours"].includes(t.type) && isPositive(t.value), "A target in it is damaged.");
    state.targets.push({ from: t.from, type: t.type, value: t.value });
  }
  state.targets.sort((a, b) => (a.from < b.from ? -1 : 1));
  const { weighInDay, weighInSkipped, lastBackup } = data.settings ?? {};
  if (weighInDay === null || (Number.isInteger(weighInDay) && weighInDay >= 0 && weighInDay <= 6)) {
    state.settings.weighInDay = weighInDay;
  }
  if (isDate(weighInSkipped)) state.settings.weighInSkipped = weighInSkipped;
  if (isDate(lastBackup)) state.settings.lastBackup = lastBackup;
  const { heightCm, birthYear, sex } = data.profile ?? {};
  if (isPositive(heightCm)) state.profile.heightCm = heightCm;
  if (Number.isInteger(birthYear) && birthYear > 1900) state.profile.birthYear = birthYear;
  if (sex === "male" || sex === "female") state.profile.sex = sex;
  return state;
}

export function fromBackup(text) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error("That file isn't a backup from this app.");
  }
  need(file?.app === APP, "That file isn't a backup from this app.");
  return cleanState(file.data);
}
