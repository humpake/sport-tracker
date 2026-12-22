import { fullDay, isDate, longDay, today } from "../core/dates.js";
import { duration, km, number, pace } from "../core/format.js";
import { caloriesOf, markDay } from "../core/model.js";
import { sportName } from "../core/sports.js";
import { html } from "../html.js";
import { activityRow, backHeader, choices, icon } from "../ui.js";

export default {
  tab: "home",
  valid: ({ param }) => isDate(param),
  render({ state, param: date }) {
    const sessions = state.sessions.filter((s) => s.date === date);
    return html`
      ${backHeader(longDay(date))}
      ${sessions.map((s) => {
        const kcal = caloriesOf(s, state.weights);
        return html`${activityRow(s, {
          name: sportName(s),
          detail: [pace(s), kcal && `${number(kcal)} kcal`, `felt ${s.feel}`, s.fasted && "fasted"].filter(Boolean).join(", "),
          side: html`<b>${duration(s.durationSec)}</b>${s.distanceKm && html`<small>${km(s.distanceKm)}</small>`}`,
        })}${s.note && html`<p class="usernote">${s.note}</p>`}`;
      })}
      ${!sessions.length && html`<p class="empty">Nothing logged on ${fullDay(date)}.</p>`}
      ${choices("mark", "Mark the day", [["", "Normal"], ["sick", "Sick", "sick"], ["holiday", "Holiday", "holiday"]], state.days[date] ?? "")}
      <p class="hint">A week with a sick day or holiday never breaks your streak.</p>
      ${date <= today() && html`<div class="dock"><a class="primary" href="#add-${date}">${icon("plus")}Add activity</a></div>`}`;
  },
  mount(root, { param: date, store, attempt }) {
    root.querySelectorAll("[name=mark]").forEach((input) => input.addEventListener("change", () =>
      attempt(() => store.update((state) => markDay(state, date, input.value)))));
  },
};
