import {
  addMonths, daysBetween, longDay, monthEnd, monthGrid, monthName, monthOf, monthStart, mondayOf, today,
} from "../core/dates.js";
import { duration, km, number } from "../core/format.js";
import { streak, weekProgress, weighInDue } from "../core/progress.js";
import { sportName } from "../core/sports.js";
import { inRange, totals } from "../core/stats.js";
import { html } from "../html.js";
import { icon } from "../ui.js";

const BACKUP_DAYS = 30;
let month = monthOf(today());

export const showMonthOf = (date) => { month = monthOf(date); };

function dayCell(state, date, now) {
  const sessions = state.sessions.filter((s) => s.date === date);
  const mark = state.days[date];
  const sum = totals(sessions, state.weights);
  const shown = sessions.length > 3 ? sessions.slice(0, 2) : sessions;
  const classes = ["day", mark, monthOf(date) !== month && "outside", date === now && "today", date > now && "future"];
  const spoken = [longDay(date), mark, ...sessions.map(sportName),
    sum.durationSec && duration(sum.durationSec), sum.distanceKm && km(sum.distanceKm)].filter(Boolean).join(", ");
  return html`<a class="${classes.filter(Boolean).join(" ")}" href="#day-${date}" aria-label="${spoken}">
    <span class="num">${Number(date.slice(8))}</span>
    ${sessions.length > 0 && html`
      <span class="icons">${shown.map((s) => icon(s.sport))}${shown.length < sessions.length && html`<i>+${sessions.length - shown.length}</i>`}</span>
      <span class="facts">${shortTime(sum.durationSec)}${sum.distanceKm > 0 && html`<br>${km(roundForCell(sum.distanceKm))}`}</span>`}
    ${mark && !sessions.length && html`<span class="mark">${mark === "sick" ? "Sick" : "Holiday"}</span>`}
  </a>`;
}

const roundForCell = (n) => Math.round(n * 10) / 10;
const shortTime = (sec) => {
  const min = Math.round(sec / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, "0")}`;
};

function weekLine(state, now) {
  const { target, done } = weekProgress(state, mondayOf(now));
  const { current } = streak(state, now);
  const hours = target.type === "hours";
  const text = hours
    ? `${number(done, 1)} of ${number(target.value, 1)} h this week`
    : `${done} of ${target.value} this week`;
  const pips = !hours && target.value <= 7;
  return html`<a class="week" href="#setup" aria-label="${text}. Change target">
    ${pips
      ? html`<span class="pips">${Array.from({ length: target.value }, (_, i) => html`<i class="${i < done && "on"}"></i>`)}</span>`
      : html`<span class="meter"><i style="width:${Math.min(100, (done / target.value) * 100)}%"></i></span>`}
    <span class="grow">${text}</span>
    ${current > 0 && html`<span class="streak"><b>${current}</b> week streak</span>`}
  </a>`;
}

function reminder(state, now) {
  if (weighInDue(state, now)) {
    return html`<div class="note"><a href="#weight">${icon("weight")}<span>${state.weights.length
      ? "Time for your weekly weigh-in" : "Add your weight to get calorie estimates"}</span></a>
      <button type="button" data-skip>Skip</button></div>`;
  }
  const oldest = state.settings.lastBackup ?? state.sessions[0]?.date;
  if (oldest && daysBetween(oldest, now) >= BACKUP_DAYS) {
    return html`<div class="note"><a href="#setup">${icon("setup")}<span>Save a backup, your entries are only on this phone</span></a></div>`;
  }
  return null;
}

export default {
  tab: "home",
  render({ state }) {
    const now = today();
    const sum = totals(inRange(state.sessions, monthStart(month), monthEnd(month)), state.weights);
    return html`
      <header class="month">
        <h1>${monthName(month)}</h1>
        ${month !== monthOf(now) && html`<button type="button" class="link" data-now>Today</button>`}
        <button type="button" class="round" data-move="-1" aria-label="Previous month">${icon("left")}</button>
        <button type="button" class="round" data-move="1" aria-label="Next month">${icon("right")}</button>
      </header>
      ${weekLine(state, now)}
      ${reminder(state, now)}
      <section class="calendar" aria-label="${monthName(month)}">
        <div class="weekdays" aria-hidden="true">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => html`<span>${d}</span>`)}</div>
        ${monthGrid(month).map((week) => html`<div class="weekrow">${week.map((d) => dayCell(state, d, now))}</div>`)}
      </section>
      <p class="monthsum">${sum.sessions
        ? html`<b>${sum.sessions}</b> ${sum.sessions === 1 ? "activity" : "activities"}, <b>${duration(sum.durationSec)}</b>${sum.distanceKm > 0 && html`, <b>${km(sum.distanceKm)}</b>`}`
        : "No activities this month"}</p>
      <div class="dock"><a class="primary" href="#add">${icon("plus")}Add activity</a></div>`;
  },
  mount(root, { store, rerender, attempt }) {
    const move = (n) => {
      month = addMonths(month, n);
      rerender();
    };
    root.querySelectorAll("[data-move]").forEach((b) => b.addEventListener("click", () => move(Number(b.dataset.move))));
    root.querySelector("[data-now]")?.addEventListener("click", () => {
      month = monthOf(today());
      rerender();
    });
    root.querySelector("[data-skip]")?.addEventListener("click", () => attempt(() =>
      store.update((state) => { state.settings.weighInSkipped = mondayOf(today()); })));

    const calendar = root.querySelector(".calendar");
    let start = null;
    calendar.addEventListener("touchstart", (e) => {
      start = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null;
    }, { passive: true });
    calendar.addEventListener("touchend", (e) => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start[0];
      const dy = e.changedTouches[0].clientY - start[1];
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) move(dx < 0 ? 1 : -1);
    });
  },
};
