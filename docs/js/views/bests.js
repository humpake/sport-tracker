import { addDays, fullDay, shortDay, today } from "../core/dates.js";
import { clock, duration, km, pace } from "../core/format.js";
import { streak } from "../core/progress.js";
import { sportById } from "../core/sports.js";
import { bestWeeks, bestsBySport } from "../core/stats.js";
import { html } from "../html.js";
import { backHeader, icon } from "../ui.js";

const best = (label, session, value) => session && html`
  <a class="best" href="#edit-${session.id}"><span>${label}</span><b>${value}</b><small>${fullDay(session.date)}</small></a>`;
const week = (label, w, value) => w && html`
  <div class="best"><span>${label}</span><b>${value}</b><small>${shortDay(w.monday)} to ${fullDay(addDays(w.monday, 6))}</small></div>`;

export default {
  tab: "stats",
  render({ state }) {
    const weeks = bestWeeks(state.sessions);
    const { current, best: longest } = streak(state, today());
    return html`
      ${backHeader("Personal bests")}
      ${!state.sessions.length && html`<p class="empty">Your bests appear here after your first activity.</p>`}
      ${bestsBySport(state.sessions).map((b) => html`<section class="bests"><h2>${icon(b.sport)}${b.name}</h2>
        ${best("Longest distance", b.distance, b.distance && km(b.distance.distanceKm))}
        ${best("Longest time", b.duration, clock(b.duration.durationSec))}
        ${best(sportById(b.sport).pace === "kmh" ? "Fastest average" : "Fastest pace", b.pace, b.pace && pace(b.pace))}</section>`)}
      ${state.sessions.length > 0 && html`<section class="bests"><h2>${icon("calendar")}All sports</h2>
        ${week("Most time in a week", weeks.duration, weeks.duration && duration(weeks.duration.durationSec))}
        ${week("Most distance in a week", weeks.distance, weeks.distance && km(weeks.distance.distanceKm))}
        ${longest > 0 && html`<div class="best"><span>Longest streak</span><b>${longest} ${longest === 1 ? "week" : "weeks"}</b><small>${current === longest ? "Running now" : `Now ${current}`}</small></div>`}</section>
        <p class="hint">Pace counts from 1 km up.</p>`}`;
  },
};
