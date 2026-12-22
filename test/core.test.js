import assert from "node:assert/strict";
import { test } from "node:test";
import { fromBackup, toBackup } from "../docs/js/core/backup.js";
import { addMonths, isDate, mondayOf, monthEnd, monthGrid } from "../docs/js/core/dates.js";
import { clock, duration, pace, parseNumber } from "../docs/js/core/format.js";
import { caloriesOf, emptyState, markDay, putSession, putWeight, restingRate, setTarget, targetFor, weightOn } from "../docs/js/core/model.js";
import { streak, weighInDue, weekProgress } from "../docs/js/core/progress.js";
import { metFor, sportById } from "../docs/js/core/sports.js";
import { bestsBySport, buckets, bySport, calorieSummary, periodRange, previousRange, recordsSetBy, totals } from "../docs/js/core/stats.js";
import { createStore } from "../docs/js/store.js";

let n = 0;
const session = (date, extra = {}) => ({
  id: `s${++n}`, date, sport: "run", customName: "", durationSec: 3600, distanceKm: 10,
  kcal: null, feel: "normal", fasted: false, note: "", createdAt: n, ...extra,
});
const withSessions = (...dates) => {
  const state = emptyState();
  dates.forEach((d) => putSession(state, session(d)));
  return state;
};
// Mondays: 4, 11, 18 and 25 January 2027
const week = (monday, count) => Array.from({ length: count }, (_, i) => `2027-01-${String(monday + i).padStart(2, "0")}`);

test("weeks start on Monday and months are covered by whole weeks", () => {
  assert.equal(mondayOf("2027-01-03"), "2026-12-28");
  assert.equal(mondayOf("2027-01-04"), "2027-01-04");
  assert.equal(monthEnd("2028-02"), "2028-02-29");
  assert.equal(addMonths("2027-01", -1), "2026-12");
  assert.equal(addMonths("2026-12", 1), "2027-01");
  const grid = monthGrid("2027-01");
  assert.equal(grid[0][0], "2026-12-28");
  assert.equal(grid.at(-1)[6], "2027-01-31");
  assert.equal(isDate("2027-02-30"), false);
});

test("times, pace and typed numbers", () => {
  assert.equal(duration(2700), "45 min");
  assert.equal(duration(3900), "1 h 05");
  assert.equal(clock(3599.7), "1:00:00");
  assert.equal(pace(session("2027-01-04", { durationSec: 3000 })), "5:00 /km");
  assert.equal(pace(session("2027-01-04", { sport: "row", durationSec: 2400 })), "2:00 /500 m");
  assert.equal(pace(session("2027-01-04", { sport: "bike", distanceKm: 25.5 })), "25.5 km/h");
  assert.equal(pace(session("2027-01-04", { distanceKm: null })), null);
  assert.equal(parseNumber("7,5"), 7.5);
  assert.equal(parseNumber(""), null);
  assert.ok(Number.isNaN(parseNumber("1.2.3")));
  assert.ok(Number.isNaN(parseNumber("-4")));
});

test("calories use the weight of the day unless typed in", () => {
  const state = emptyState();
  const s = session("2027-01-10", { sport: "dance", distanceKm: null });
  assert.equal(caloriesOf(s, state.weights), null);
  putWeight(state, "2027-01-20", 80);
  assert.equal(caloriesOf(s, state.weights), 440);
  putWeight(state, "2027-01-05", 70);
  assert.equal(caloriesOf(s, state.weights), 385);
  assert.equal(caloriesOf({ ...s, kcal: 500 }, state.weights), 500);
  assert.equal(weightOn(state.weights, "2027-02-01"), 80);
});

test("effort rises with speed and stays within the known range", () => {
  for (const id of ["run", "skate", "ski", "row", "bike", "hike"]) {
    let last = 0;
    for (let v = 1; v < 60; v++) {
      const met = metFor(sportById(id), v);
      assert.ok(met >= last && met < 20, `${id} at ${v}`);
      last = met;
    }
  }
});

test("a streak grows on target and resets on a missed week", () => {
  const state = withSessions(...week(4, 3), ...week(11, 3), ...week(18, 1), ...week(25, 3));
  assert.deepEqual(streak(state, "2027-01-20"), { current: 2, best: 2 }); // week still going on
  assert.deepEqual(streak(state, "2027-01-31"), { current: 1, best: 2 });
});

test("a sick day or holiday keeps the streak, and hitting the target still grows it", () => {
  const state = withSessions(...week(4, 3), ...week(18, 3));
  markDay(state, "2027-01-13", "sick");
  assert.equal(streak(state, "2027-01-17").current, 1);
  markDay(state, "2027-01-24", "holiday");
  assert.equal(streak(state, "2027-01-24").current, 2);
  markDay(state, "2027-01-13", null);
  assert.equal(streak(state, "2027-01-24").current, 1);
});

test("a new target leaves finished weeks alone and can count hours", () => {
  const state = withSessions(...week(4, 3), ...week(11, 2));
  setTarget(state, "2027-01-13", "hours", 2);
  assert.deepEqual(targetFor(state.targets, "2027-01-04"), { from: "2000-01-03", type: "sessions", value: 3 });
  assert.equal(weekProgress(state, "2027-01-11").hit, true);
  assert.equal(streak(state, "2027-01-13").current, 2);
  setTarget(state, "2027-01-14", "hours", 4);
  assert.equal(state.targets.length, 2);
  assert.equal(weekProgress(state, "2027-01-11").hit, false);
});

test("the weigh-in note shows from its day until weighed or skipped", () => {
  const state = emptyState();
  assert.equal(weighInDue(state, "2027-01-04"), true);
  assert.equal(weighInDue(state, "2027-01-07"), true);
  putWeight(state, "2027-01-04", 75);
  assert.equal(weighInDue(state, "2027-01-07"), false);
  assert.equal(weighInDue(state, "2027-01-11"), true);
  state.settings.weighInSkipped = "2027-01-11";
  assert.equal(weighInDue(state, "2027-01-12"), false);
  state.settings.weighInDay = 3;
  assert.equal(weighInDue(state, "2027-01-20"), false);
  assert.equal(weighInDue(state, "2027-01-21"), true);
  state.settings.weighInDay = null;
  assert.equal(weighInDue(state, "2027-01-21"), false);
});

test("totals, per sport and combined", () => {
  const list = [session("2027-01-04"), session("2027-01-05", { sport: "bike", distanceKm: 30 }),
    session("2027-01-06", { sport: "other", customName: "Padel", distanceKm: null }),
    session("2027-01-07", { sport: "other", customName: "padel ", distanceKm: null })];
  const sum = totals(list, []);
  assert.deepEqual(sum, { sessions: 4, durationSec: 14400, distanceKm: 40, kcal: 0 });
  assert.equal(bySport(list, []).find((s) => s.name === "Padel").sessions, 2);
});

test("a running period is compared with the same days of the one before", () => {
  const p = (kind, day) => previousRange(kind, day, [], day);
  assert.deepEqual([p("month", "2027-03-31").from, p("month", "2027-03-31").to], ["2027-02-01", "2027-02-28"]);
  assert.deepEqual([p("month", "2027-03-10").from, p("month", "2027-03-10").to], ["2027-02-01", "2027-02-10"]);
  assert.equal(p("week", "2027-01-13").to, "2027-01-06");
  assert.equal(p("year", "2027-01-13").to, "2026-01-13");
  assert.equal(previousRange("month", "2027-01-15", [], "2027-03-10").to, "2026-12-31");
});

test("chart bars add up to the total of the period", () => {
  const list = [session("2027-01-04"), session("2027-01-31"), session("2027-02-01"), session("2029-05-05")];
  const add = (kind, anchor) => {
    const range = periodRange(kind, anchor, list, "2029-06-01");
    return buckets(kind, range, list, []).reduce((sum, b) => sum + b.sessions, 0);
  };
  assert.equal(add("month", "2027-01-15"), 2);
  assert.equal(add("year", "2027-06-01"), 3);
  assert.equal(add("week", "2027-01-31"), 1);
  assert.equal(add("all", "2027-01-01"), 4);
});

test("bests, and which ones a new activity sets", () => {
  const a = session("2027-01-04");
  const b = session("2027-01-05", { distanceKm: 12, durationSec: 4800 });
  const c = session("2027-01-06", { distanceKm: 0.4, durationSec: 60 });
  assert.deepEqual(recordsSetBy(a, [a]), []);
  assert.deepEqual(recordsSetBy(b, [a, b, c]), ["longest distance", "longest time"]);
  assert.equal(bestsBySport([a, b, c])[0].pace, a);
});

test("a backup restores exactly, and broken files are refused", () => {
  const state = withSessions("2027-01-04", "2027-01-02");
  state.sessions[0].note = "<b>Icy</b> & fast";
  putWeight(state, "2027-01-04", 74.5);
  markDay(state, "2027-01-05", "holiday");
  setTarget(state, "2027-01-05", "hours", 4.5);
  state.settings.weighInDay = null;
  state.profile = { heightCm: 180, birthYear: 1990, sex: null };
  assert.deepEqual(fromBackup(toBackup(state, "now")), state);
  assert.throws(() => fromBackup("hello"), /isn't a backup/);
  assert.throws(() => fromBackup("{}"), /isn't a backup/);
  const broken = structuredClone(state);
  broken.sessions[0].id = '"><img>';
  assert.throws(() => fromBackup(toBackup(broken, "now")), /damaged/);
});

test("the store saves, sees other tabs' changes and never discards unreadable data", () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  const one = createStore(storage);
  const two = createStore(storage);
  one.update((s) => putSession(s, session("2027-01-04")));
  two.update((s) => putSession(s, session("2027-01-05")));
  assert.equal(two.state.sessions.length, 2);
  data.set("sport-tracker", "{oops");
  const three = createStore(storage);
  assert.equal(three.damaged, true);
  assert.equal(data.get("sport-tracker-damaged"), "{oops");
});

test("resting metabolic rate follows Mifflin-St Jeor", () => {
  const rate = (sex) => restingRate({ heightCm: 180, birthYear: 1987, sex }, 80, "2027-06-01");
  assert.equal(rate("male"), 1730);
  assert.equal(rate("female"), 1564);
  assert.equal(rate(null), 1647);
  assert.equal(restingRate({ heightCm: null, birthYear: 1987, sex: null }, 80, "2027-06-01"), null);
  assert.equal(restingRate({ heightCm: 180, birthYear: 1987, sex: null }, undefined, "2027-06-01"), null);
});

test("calories per day count activities only, over the days so far", () => {
  const list = [session("2027-01-04", { kcal: 300 }), session("2027-01-04", { kcal: 200 }), session("2027-01-06", { kcal: 100 })];
  const range = periodRange("week", "2027-01-06", list, "2027-01-07");
  assert.deepEqual(calorieSummary(list, [], range, "2027-01-07"),
    { total: 600, days: 4, perDay: 150, perActiveDay: 300, top: { date: "2027-01-04", kcal: 500 } });
  assert.equal(calorieSummary(list, [], range, "2027-02-01").perDay, 600 / 7);
  assert.equal(calorieSummary([], [], range, "2027-01-07").top, null);
});

test("data saved by the first version still opens", () => {
  const { profile, ...first } = emptyState();
  putSession(first, session("2027-01-04"));
  const state = createStore({ getItem: () => JSON.stringify(first), setItem() {} }).state;
  assert.equal(state.sessions.length, 1);
  assert.deepEqual(state.profile, profile);
});
