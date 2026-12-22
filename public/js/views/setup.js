import { fromBackup, toBackup } from "../core/backup.js";
import { fullDay, mondayOf, today } from "../core/dates.js";
import { parseNumber } from "../core/format.js";
import { setTarget, targetFor } from "../core/model.js";
import { html } from "../html.js";
import { choices, toast } from "../ui.js";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const describe = (state) =>
  `${count(state.sessions.length, "activity", "activities")} and ${count(state.weights.length, "weight", "weights")}`;

let pending = null; // a backup that has been read but not confirmed yet

export default {
  tab: "setup",
  render({ state, install }) {
    const target = targetFor(state.targets, mondayOf(today()));
    const { weighInDay, lastBackup } = state.settings;
    return html`
      <header class="month"><h1>Settings</h1></header>
      <section class="group"><h2>Weekly target</h2>
        ${choices("type", "Count", [["sessions", "Activities"], ["hours", "Hours"]], target.type)}
        <div class="counter"><button type="button" class="round" data-step="-1" aria-label="Less">\u2212</button>
          <output>${target.value} ${target.type === "hours" ? "h" : ""} a week</output>
          <button type="button" class="round" data-step="1" aria-label="More">+</button></div>
        <p class="hint">A change counts from this week. Earlier weeks keep the target they had.</p>
      </section>
      <section class="group"><h2>Weigh-in reminder</h2>
        <label class="field">Show it on <select name="weighin" id="weighin">
          ${DAYS.map((d, i) => html`<option value="${i}" ${i === weighInDay && "selected"}>${d}s</option>`)}
          <option value="" ${weighInDay === null && "selected"}>Never</option></select></label>
      </section>
      <section class="group"><h2>Backup</h2>
        <p>Your entries are stored only on this phone. ${lastBackup ? `Last backup: ${fullDay(lastBackup)}.` : "No backup saved yet."}</p>
        <div class="pair"><button type="button" class="secondary" data-save>Save backup</button>
          <label class="secondary">Restore<input type="file" id="restore" accept=".json,application/json"></label></div>
        ${pending && html`<div class="confirm" role="alert"><p>Replace what's on this phone (${describe(state)}) with the backup (${describe(pending)})?</p>
          <div class="pair"><button type="button" class="secondary" data-cancel>Cancel</button><button type="button" class="primary" data-replace>Replace</button></div></div>`}
      </section>
      ${install && html`<section class="group"><h2>Home screen</h2><button type="button" class="secondary" data-install>Add to home screen</button></section>`}`;
  },
  mount(root, { state, store, attempt, rerender, install }) {
    const target = targetFor(state.targets, mondayOf(today()));
    const save = (type, value) => attempt(() => store.update((s) => setTarget(s, today(), type, value)));
    root.querySelectorAll("[name=type]").forEach((el) => el.addEventListener("change", () => save(el.value, 3)));
    root.querySelectorAll("[data-step]").forEach((b) => b.addEventListener("click", () => {
      const step = target.type === "hours" ? 0.5 : 1;
      save(target.type, Math.min(target.type === "hours" ? 60 : 21, Math.max(step, target.value + step * Number(b.dataset.step))));
    }));
    root.querySelector("#weighin").addEventListener("change", (e) => attempt(() =>
      store.update((s) => { s.settings.weighInDay = parseNumber(e.target.value); })));

    root.querySelector("[data-save]").addEventListener("click", () => attempt(() => {
      store.update((s) => { s.settings.lastBackup = today(); });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([toBackup(store.state, new Date().toISOString())], { type: "application/json" }));
      link.download = `sport-tracker-${today()}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      toast("Backup saved to your downloads");
    }));
    root.querySelector("#restore").addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        pending = fromBackup(await file.text());
      } catch (error) {
        pending = null;
        toast(error.message);
      }
      rerender();
    });
    root.querySelector("[data-cancel]")?.addEventListener("click", () => {
      pending = null;
      rerender();
    });
    root.querySelector("[data-replace]")?.addEventListener("click", () => attempt(() => {
      const before = store.state;
      const restored = pending;
      pending = null;
      store.update(() => restored);
      toast("Backup restored", { label: "Undo", run: () => attempt(() => store.update(() => before)) });
    }));
    root.querySelector("[data-install]")?.addEventListener("click", install);
  },
};
