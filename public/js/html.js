class Markup {
  constructor(text) { this.text = text; }
  toString() { return this.text; }
}

const escape = (value) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const show = (value) => {
  if (value === null || value === undefined || value === false) return "";
  if (value instanceof Markup) return value.text;
  if (Array.isArray(value)) return value.map(show).join("");
  return escape(value);
};

/** Template tag that escapes everything except markup made by itself or raw(). */
export const html = (strings, ...values) =>
  new Markup(strings.reduce((out, part, i) => out + show(values[i - 1]) + part));

export const raw = (text) => new Markup(text);
