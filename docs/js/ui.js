import { icon as iconSvg } from "./icons.js";
import { html, raw } from "./html.js";

export const icon = (name) => raw(iconSvg(name));

let timer;

/** Short message at the bottom, optionally with one button such as Undo. */
export function toast(message, action) {
  const box = document.getElementById("toast");
  clearTimeout(timer);
  box.innerHTML = html`<span>${message}</span>${action && html`<button type="button">${action.label}</button>`}`;
  box.classList.add("open");
  const close = () => {
    box.classList.remove("open");
    box.innerHTML = "";
  };
  if (action) {
    box.querySelector("button").addEventListener("click", () => {
      close();
      action.run();
    });
  }
  if (!action?.stay) timer = setTimeout(close, action ? 7000 : 4000);
}

/** Asks before something is deleted; runs `action` only if the person agrees. */
export function confirmDelete(parent, { question, detail, label, action }) {
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-labelledby", "ask");
  dialog.innerHTML = html`<h2 id="ask">${question}</h2><p>${detail}</p>
    <div class="pair"><button type="button" class="secondary" data-cancel autofocus>Cancel</button>
      <button type="button" class="danger" data-confirm>${label}</button></div>`;
  dialog.addEventListener("click", (e) => {
    const agreed = e.target.closest("[data-confirm]");
    // A tap on the dimmed area lands on the dialog element itself.
    if (agreed || e.target === dialog || e.target.closest("[data-cancel]")) dialog.close();
    if (agreed) action();
  });
  dialog.addEventListener("close", () => dialog.remove());
  parent.append(dialog);
  dialog.showModal();
}

/** A row of choices where exactly one is on, built from radio buttons. */
export const choices = (name, legend, options, selected) => html`
  <fieldset class="choices">
    <legend>${legend}</legend>
    <div>${options.map(([value, label, className]) => html`
      <label class="${className ?? ""}"><input type="radio" name="${name}" value="${value}" ${value === selected && "checked"}><span>${label}</span></label>`)}
    </div>
  </fieldset>`;

export const backHeader = (title) => html`
  <header class="sub"><button type="button" class="round" data-back aria-label="Back">${icon("left")}</button><h1>${title}</h1></header>`;

export const activityRow = (session, { name, detail, side }) => html`
  <a class="row" href="#edit-${session.id}">${icon(session.sport)}
    <span class="grow"><b>${name}</b><small>${detail}</small></span><span class="side">${side}</span></a>`;
