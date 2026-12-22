import { html } from "./html.js";
import { createStore } from "./store.js";
import { icon, toast } from "./ui.js";
import bests from "./views/bests.js";
import day from "./views/day.js";
import form from "./views/form.js";
import home from "./views/home.js";
import setup from "./views/setup.js";
import stats from "./views/stats.js";
import weight from "./views/weight.js";

const VIEWS = { home, day, add: form, edit: form, stats, bests, weight, setup };
const TABS = [["home", "calendar", "Calendar"], ["stats", "stats", "Stats"], ["weight", "weight", "Weight"], ["setup", "setup", "Settings"]];

function route() {
  const [, name, param = ""] = location.hash.match(/^#([a-z]+)(?:-(.+))?$/) ?? [null, "home"];
  return Object.hasOwn(VIEWS, name) ? { name, param } : { name: "home", param: "" };
}

export function start({ storage }) {
  const store = createStore(storage);
  const root = document.getElementById("view");
  const tabs = document.getElementById("tabs");
  let shown = null;
  let depth = 0; // pages opened inside the app, so Back never leaves it
  let install = null;

  const leave = () => {
    if (depth > 0) history.back();
    else location.replace("#home");
  };

  /** Runs something that saves, and says so if the phone refuses. */
  const attempt = (fn) => {
    try {
      fn();
    } catch (error) {
      console.error(error);
      toast("Couldn't save. The phone's storage may be full or blocked.");
    }
  };

  function render() {
    const at = route();
    let view = VIEWS[at.name];
    const context = { ...at, state: store.state, store, attempt, rerender: render, leave, install };
    if (view.valid && !view.valid(context)) view = home;
    const key = `${at.name}-${at.param}`;
    const moved = key !== shown;
    const focused = !moved && focusPath(document.activeElement);
    shown = key;
    const page = document.createElement("div");
    page.className = `page page-${at.name}`;
    page.innerHTML = view.render(context);
    root.replaceChildren(page);
    view.mount?.(page, context);
    page.querySelector("[data-back]")?.addEventListener("click", leave);
    tabs.innerHTML = html`${TABS.map(([name, glyph, label]) => html`<a href="#${name}" ${view.tab === name && "aria-current=page"}>${icon(glyph)}${label}</a>`)}`;
    if (moved) scrollTo(0, 0);
    else if (focused) page.querySelector(focused)?.focus({ preventScroll: true });
  }

  addEventListener("hashchange", (e) => {
    if (e.newURL !== e.oldURL) render();
  });
  // Count pages through history state so the phone's own back button is covered too.
  history.replaceState({ depth: 0 }, "");
  addEventListener("popstate", () => {
    if (history.state?.depth === undefined) history.replaceState({ depth: depth + 1 }, "");
    depth = history.state.depth;
  });

  store.subscribe(() => {
    if (!VIEWS[route().name].keepOnChange) render();
  });
  addEventListener("storage", (e) => {
    if (store.isOwnKey(e.key)) store.refresh();
  });
  // The app may stay open overnight; redraw so "today" is right.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !VIEWS[route().name].keepOnChange) render();
  });
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    install = async () => {
      install = null;
      await e.prompt();
      render();
    };
    if (route().name === "setup") render();
  });

  render();
  if (store.damaged) toast("Some saved data couldn't be read. A copy was kept. Restore a backup in Settings.", { label: "OK", run() {}, stay: true });
}

/** Finds the same control again after a redraw, for keyboard and screen reader users. */
function focusPath(el) {
  if (!el || el === document.body) return null;
  if (el.name && el.type === "radio") return `[name="${el.name}"][value="${el.value}"]`;
  for (const { name, value } of el.attributes) if (name.startsWith("data-")) return `[${name}="${CSS.escape(value)}"]`;
  return null;
}
