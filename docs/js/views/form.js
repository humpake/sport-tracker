import { fullDay, isDate, today } from "../core/dates.js";
import { duration, number, pace, parseNumber } from "../core/format.js";
import { estimateCalories, putSession, removeSession } from "../core/model.js";
import { SPORTS, sportById, sportName } from "../core/sports.js";
import { recordsSetBy } from "../core/stats.js";
import { html } from "../html.js";
import { backHeader, choices, confirmDelete, icon, toast } from "../ui.js";
import { showMonthOf } from "./home.js";

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const plain = (n) => (n === null || n === undefined ? "" : String(n));

const customNames = (state) =>
  [...new Set(state.sessions.filter((s) => s.sport === "other" && s.customName).map((s) => s.customName))];

export default {
  tab: "home",
  keepOnChange: true,
  valid: ({ name, param, state }) =>
    (name === "edit" ? state.sessions.some((s) => s.id === param) : !param || isDate(param)),
  render({ state, name, param }) {
    const old = name === "edit" ? state.sessions.find((s) => s.id === param) : null;
    const sec = old?.durationSec ?? 0;
    const part = (n) => (old && n ? n : "");
    return html`
      ${backHeader(old ? "Edit activity" : "Add activity")}
      <form novalidate>
        <fieldset class="sports"><legend>Sport</legend><div>${SPORTS.map((s) => html`
          <label><input type="radio" name="sport" value="${s.id}" ${old?.sport === s.id && "checked"}><span>${icon(s.id)}${s.name}</span></label>`)}</div>
        </fieldset>
        <label class="field" data-custom hidden>Which sport?
          <input name="customName" id="customName" maxlength="40" autocomplete="off" list="names" value="${old?.customName}">
          <datalist id="names">${customNames(state).map((n) => html`<option value="${n}"></option>`)}</datalist></label>
        <label class="field">Date <input type="date" name="date" id="date" max="${today()}" value="${old?.date ?? (param || today())}"></label>
        <fieldset class="time"><legend>Time</legend><div>
          <label><input name="h" id="h" inputmode="numeric" maxlength="2" autocomplete="off" placeholder="0" value="${part(Math.floor(sec / 3600))}"> h</label>
          <label><input name="m" id="m" inputmode="numeric" maxlength="3" autocomplete="off" placeholder="0" value="${part(Math.floor((sec % 3600) / 60))}"> min</label>
          <label><input name="s" id="s" inputmode="numeric" maxlength="2" autocomplete="off" placeholder="0" value="${part(Math.round(sec % 60))}"> s</label></div>
        </fieldset>
        <label class="field" data-distance>Distance
          <span class="unit"><input name="distance" id="distance" inputmode="decimal" autocomplete="off" placeholder="0" value="${plain(old?.distanceKm)}"> km</span></label>
        <p class="live" data-pace aria-live="polite"></p>
        <label class="field">Calories
          <span class="unit"><input name="kcal" id="kcal" inputmode="numeric" autocomplete="off" value="${plain(old?.kcal)}"> kcal</span></label>
        <p class="live" data-kcal></p>
        ${choices("feel", "How it felt", [["worse", "Worse"], ["normal", "Normal"], ["better", "Better"]], old?.feel ?? "normal")}
        <label class="switch"><span>Fasted</span><input type="checkbox" name="fasted" id="fasted" ${old?.fasted && "checked"}></label>
        <label class="field tall">Note <textarea name="note" id="note" rows="3">${old?.note}</textarea></label>
        ${old && html`<button type="button" class="quiet" data-delete>Delete activity</button>`}
        <p class="error" role="alert"></p>
        <div class="dock"><button class="primary">Save activity</button></div>
      </form>`;
  },
  mount(root, { state, name, param, store, attempt, leave }) {
    const form = root.querySelector("form");
    const field = form.elements;
    const old = name === "edit" ? state.sessions.find((s) => s.id === param) : null;
    const errorBox = form.querySelector(".error");

    const read = () => {
      const [h, m, s] = [field.h, field.m, field.s].map((f) => parseNumber(f.value) ?? 0);
      const sport = field.sport.value;
      return {
        id: old?.id ?? newId(),
        date: field.date.value,
        sport,
        customName: sport === "other" ? field.customName.value.trim() : "",
        durationSec: h * 3600 + m * 60 + s,
        distanceKm: sport && sportById(sport).distance ? parseNumber(field.distance.value) || null : null,
        kcal: parseNumber(field.kcal.value) || null,
        feel: field.feel.value,
        fasted: field.fasted.checked,
        note: field.note.value.trim(),
        createdAt: old?.createdAt ?? Date.now(),
      };
    };

    const refresh = () => {
      const draft = read();
      form.querySelector("[data-custom]").hidden = draft.sport !== "other";
      form.querySelector("[data-distance]").hidden = draft.sport !== "" && !sportById(draft.sport).distance;
      const speed = draft.sport && pace(draft);
      form.querySelector("[data-pace]").textContent = speed ? `${sportById(draft.sport).pace === "kmh" ? "Speed" : "Pace"} ${speed}` : "";
      const estimate = draft.sport && isDate(draft.date) ? estimateCalories(draft, store.state.weights) : null;
      field.kcal.placeholder = estimate ? number(estimate) : "";
      form.querySelector("[data-kcal]").textContent = !store.state.weights.length
        ? "Add your weight on the Weight page to get an estimate."
        : field.kcal.value.trim() ? "" : "Estimated from your weight. Type a number to use your own.";
    };

    const problem = (draft) => {
      if (!draft.sport) return ["Choose a sport.", field.sport[0]];
      if (draft.sport === "other" && !draft.customName) return ["Name the sport.", field.customName];
      if (!isDate(draft.date) || draft.date > today()) return ["Choose a date that isn't in the future.", field.date];
      if (Number.isNaN(draft.durationSec)) return ["Use only numbers for the time.", field.m];
      if (!draft.durationSec) return ["Add how long it took.", field.m];
      if (draft.durationSec > 48 * 3600) return ["The time is over 48 hours. Check it.", field.h];
      if (sportById(draft.sport).distance && Number.isNaN(parseNumber(field.distance.value))) return ["Write the distance as a number, such as 7.5.", field.distance];
      if (draft.distanceKm > 2000) return ["The distance is over 2,000 km. Check it.", field.distance];
      if (Number.isNaN(parseNumber(field.kcal.value))) return ["Write calories as a number, or leave it empty.", field.kcal];
      return null;
    };

    form.addEventListener("input", () => {
      errorBox.textContent = "";
      refresh();
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const draft = read();
      const wrong = problem(draft);
      if (wrong) {
        errorBox.textContent = wrong[0];
        wrong[1].focus();
        errorBox.scrollIntoView({ block: "nearest" });
        return;
      }
      attempt(() => {
        store.update((s) => putSession(s, draft));
        const records = old ? [] : recordsSetBy(draft, store.state.sessions);
        toast(records.length ? `Saved. New ${records.join(" and ")}!` : "Saved");
        showMonthOf(draft.date);
        leave();
      });
    });
    const remove = () => attempt(() => {
      store.update((s) => removeSession(s, old.id));
      toast("Activity deleted", { label: "Undo", run: () => attempt(() => store.update((s) => putSession(s, old))) });
      leave();
    });
    form.querySelector("[data-delete]")?.addEventListener("click", () => confirmDelete(root, {
      question: "Delete this activity?",
      detail: `${sportName(old)}, ${duration(old.durationSec)} on ${fullDay(old.date)}`,
      label: "Delete",
      action: remove,
    }));
    refresh();
  },
};
