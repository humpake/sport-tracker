import { daysBetween, fullDay, isDate, shortDay, today } from "../core/dates.js";
import { number, parseNumber } from "../core/format.js";
import { putWeight, removeWeight } from "../core/model.js";
import { html } from "../html.js";
import { toast } from "../ui.js";

const kg = (n) => `${number(n, 1)} kg`;
let picked = null;

function chart(weights) {
  const W = 360, H = 170, left = 34, right = 14, top = 12, bottom = 24;
  const first = weights[0].date;
  const days = daysBetween(first, weights.at(-1).date);
  const values = weights.map((w) => w.kg);
  const low = Math.floor(Math.min(...values) - 0.5);
  const high = Math.ceil(Math.max(...values) + 0.5);
  const x = (date) => left + (daysBetween(first, date) / days) * (W - left - right);
  const y = (value) => top + ((high - value) / (high - low)) * (H - top - bottom);
  const step = Math.max(1, Math.ceil((high - low) / 4));
  const lines = [];
  for (let v = low; v <= high; v += step) lines.push(v);
  const chosen = weights.find((w) => w.date === picked) ?? weights.at(-1);
  return html`<section class="chart">
    <p class="readout">${fullDay(chosen.date)} <b>${kg(chosen.kg)}</b></p>
    <svg class="line" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight from ${kg(values[0])} on ${fullDay(first)} to ${kg(values.at(-1))} on ${fullDay(weights.at(-1).date)}">
      ${lines.map((v) => html`<line x1="${left}" x2="${W - right}" y1="${y(v)}" y2="${y(v)}"/><text x="${left - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`)}
      <polyline points="${weights.map((w) => `${x(w.date).toFixed(1)},${y(w.kg).toFixed(1)}`).join(" ")}"/>
      <circle cx="${x(chosen.date)}" cy="${y(chosen.kg)}" r="5"/>
      <text x="${left}" y="${H - 4}">${shortDay(first)}</text>
      <text x="${W - right}" y="${H - 4}" text-anchor="end">${shortDay(weights.at(-1).date)}</text>
      <rect data-plot x="0" y="0" width="${W}" height="${H}" data-xs="${weights.map((w) => x(w.date).toFixed(1)).join(" ")}"/>
    </svg></section>`;
}

export default {
  tab: "weight",
  render({ state }) {
    const { weights } = state;
    const last = weights.at(-1);
    const change = weights.length > 1 ? last.kg - weights[0].kg : 0;
    return html`
      <header class="month"><h1>Weight</h1></header>
      ${last && html`<section class="figures two"><div><b>${kg(last.kg)}</b><span>${fullDay(last.date)}</span></div>
        ${weights.length > 1 && html`<div><b>${change > 0 ? "+" : change < 0 ? "\u2212" : ""}${kg(Math.abs(change))}</b><span>since ${fullDay(weights[0].date)}</span></div>`}</section>`}
      ${weights.length > 1 && chart(weights)}
      <form novalidate class="inline">
        <label class="field">Weight <span class="unit"><input name="kg" id="kg" inputmode="decimal" autocomplete="off" placeholder="${last ? number(last.kg, 1) : "0"}"> kg</span></label>
        <label class="field">Date <input type="date" name="date" id="weightdate" max="${today()}" value="${today()}"></label>
        <p class="error" role="alert"></p>
        <button class="primary">Save weight</button>
      </form>
      ${last ? html`<section class="log"><h2>All entries</h2>${weights.toReversed().map((w) => html`
        <div class="row"><span class="grow">${fullDay(w.date)}</span><b>${kg(w.kg)}</b><button type="button" class="quiet" data-remove="${w.date}" aria-label="Delete ${fullDay(w.date)}">Delete</button></div>`)}</section>`
        : html`<p class="hint">Your weight is used to estimate calories, and shows here as a line once you have two entries.</p>`}`;
  },
  mount(root, { store, attempt, rerender }) {
    const form = root.querySelector("form");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const value = parseNumber(form.elements.kg.value);
      const date = form.elements.date.value;
      const wrong = !(value >= 20 && value <= 400) ? "Write your weight in kg, such as 74.5."
        : !isDate(date) || date > today() ? "Choose a date that isn't in the future." : "";
      form.querySelector(".error").textContent = wrong;
      if (wrong) return;
      attempt(() => {
        picked = null;
        store.update((state) => putWeight(state, date, value));
        toast("Weight saved");
      });
    });
    root.querySelectorAll("[data-remove]").forEach((b) => b.addEventListener("click", () => {
      const old = store.state.weights.find((w) => w.date === b.dataset.remove);
      attempt(() => {
        store.update((state) => removeWeight(state, old.date));
        toast("Weight deleted", { label: "Undo", run: () => attempt(() => store.update((s) => putWeight(s, old.date, old.kg))) });
      });
    }));
    const plot = root.querySelector("[data-plot]");
    plot?.addEventListener("click", (e) => {
      const box = plot.getBoundingClientRect();
      const at = ((e.clientX - box.left) / box.width) * 360;
      const xs = plot.dataset.xs.split(" ").map(Number);
      const near = xs.reduce((bestAt, x, i) => (Math.abs(x - at) < Math.abs(xs[bestAt] - at) ? i : bestAt), 0);
      picked = store.state.weights[near].date;
      rerender();
    });
  },
};
