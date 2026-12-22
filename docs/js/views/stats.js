import { fullDay, today } from "../core/dates.js";
import { duration, km, number } from "../core/format.js";
import { bySport, buckets, calorieSummary, inRange, periodRange, previousRange, shiftAnchor, totals } from "../core/stats.js";
import { sportKey } from "../core/sports.js";
import { html } from "../html.js";
import { choices, icon } from "../ui.js";

const METRICS = {
  durationSec: { label: "Time", show: duration },
  distanceKm: { label: "Distance", show: km },
  kcal: { label: "Calories", show: (n) => `${number(n)} kcal` },
  sessions: { label: "Count", title: "Activities", show: (n) => number(n) },
};
const view = { kind: "month", anchor: today(), metric: "durationSec", sport: null, bar: null };

function delta(now, before, show) {
  const diff = now - before;
  if (show(Math.abs(diff)) === show(0)) return "same";
  return `${diff > 0 ? "+" : "\u2212"}${show(Math.abs(diff))}`;
}

export default {
  tab: "stats",
  render({ state }) {
    const now = today();
    const range = periodRange(view.kind, view.anchor, state.sessions, now);
    const inPeriod = inRange(state.sessions, range.from, range.to);
    const sports = bySport(inPeriod, state.weights).sort((a, b) => b[view.metric] - a[view.metric]);
    if (view.sport && !sports.some((s) => s.key === view.sport)) view.sport = null;
    const only = (list) => (view.sport ? list.filter((s) => sportKey(s) === view.sport) : list);

    const sum = totals(only(inPeriod), state.weights);
    const before = previousRange(view.kind, view.anchor, state.sessions, now);
    const past = before && totals(only(inRange(state.sessions, before.from, before.to)), state.weights);
    const compare = past?.sessions > 0 && range.from <= now;

    const metric = METRICS[view.metric];
    const bars = buckets(view.kind, range, only(state.sessions), state.weights);
    const top = Math.max(...bars.map((b) => b[view.metric]));
    const picked = bars[view.bar];
    const whole = sports.reduce((n, s) => n + s[view.metric], 0);
    const burned = calorieSummary(only(state.sessions), state.weights, range, now);
    const figure = (value, label, key, show) => html`<div><b>${value}</b><span>${label}</span>
      ${compare && html`<small>${delta(sum[key], past[key], show)}</small>`}</div>`;

    return html`
      <header class="month"><h1>Stats</h1><a class="link" href="#bests">Personal bests</a></header>
      ${choices("kind", "Period", [["week", "Week"], ["month", "Month"], ["year", "Year"], ["all", "All"]], view.kind)}
      <div class="stepper">
        ${view.kind !== "all" && html`<button type="button" class="round" data-move="-1" aria-label="Earlier">${icon("left")}</button>`}
        <h2>${range.label}</h2>
        ${view.kind !== "all" && html`<button type="button" class="round" data-move="1" aria-label="Later" ${range.to >= now && "disabled"}>${icon("right")}</button>`}
      </div>
      <section class="figures" aria-label="Totals">
        ${figure(duration(sum.durationSec), "Time", "durationSec", duration)}
        ${figure(km(sum.distanceKm), "Distance", "distanceKm", km)}
        ${figure(number(sum.sessions), "Activities", "sessions", number)}
        ${figure(number(sum.kcal), "kcal", "kcal", number)}
      </section>
      ${compare && html`<p class="hint">Compared with ${before.partial ? `the same days of ${before.label}` : before.label}.</p>`}
      ${choices("metric", "Show", Object.entries(METRICS).map(([key, m]) => [key, m.label]), view.metric)}
      <section class="chart" aria-label="${metric.title ?? metric.label} over ${range.label}">
        <p class="readout">${picked ? html`${picked.title} <b>${metric.show(picked[view.metric])}</b>` : top > 0 ? "Tap a bar to see its value" : "Nothing logged here yet"}</p>
        <div class="bars">${bars.map((b, i) => html`<button type="button" data-bar="${i}" aria-pressed="${String(i === view.bar)}" aria-label="${b.title}: ${metric.show(b[view.metric])}">
          <span><i style="height:${top > 0 ? (b[view.metric] / top) * 100 : 0}%"></i></span><em>${b.label}</em></button>`)}</div>
      </section>
      ${sum.sessions > 0 && html`<section class="facts"><h2>Calories burned in activities</h2>
        ${burned.total > 0 ? html`<dl>
          <div><dt>Average per day</dt><dd>${number(burned.perDay)} kcal</dd></div>
          <div><dt>Average per active day</dt><dd>${number(burned.perActiveDay)} kcal</dd></div>
          <div><dt>Most in a day<small>${fullDay(burned.top.date)}</small></dt><dd>${number(burned.top.kcal)} kcal</dd></div>
          <div><dt>Total</dt><dd>${number(burned.total)} kcal</dd></div></dl>`
          : html`<p class="hint">Add your weight on the Weight page to get estimates.</p>`}</section>`}
      ${sports.length > 0 && html`<section class="split"><h2>By sport</h2>${sports.map((s) => html`
        <button type="button" data-sport="${s.key}" aria-pressed="${String(s.key === view.sport)}">${icon(s.sport)}
          <span class="grow"><b>${s.name}</b><small>${s.sessions} × in ${duration(s.durationSec)}${s.distanceKm > 0 && `, ${km(s.distanceKm)}`}${s.kcal > 0 && `, ${number(s.kcal)} kcal`}</small>
          <span class="share"><i style="width:${whole > 0 ? (s[view.metric] / whole) * 100 : 0}%"></i></span></span></button>`)}</section>
        <p class="hint">${view.sport ? "Tap the sport again to see all of them." : "Tap a sport to see only that one above."}</p>`}`;
  },
  mount(root, { rerender }) {
    const set = (changes) => {
      Object.assign(view, { bar: null }, changes);
      rerender();
    };
    const on = (selector, type, fn) => root.querySelectorAll(selector).forEach((el) => el.addEventListener(type, () => fn(el)));
    on("[name=kind]", "change", (el) => set({ kind: el.value, anchor: today() }));
    on("[name=metric]", "change", (el) => set({ metric: el.value }));
    on("[data-move]", "click", (el) => set({ anchor: shiftAnchor(view.kind, view.anchor, Number(el.dataset.move)) }));
    on("[data-bar]", "click", (el) => set({ bar: Number(el.dataset.bar) }));
    on("[data-sport]", "click", (el) => set({ sport: view.sport === el.dataset.sport ? null : el.dataset.sport }));
  },
};
