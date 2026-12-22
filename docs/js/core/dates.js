// Dates are plain "YYYY-MM-DD" strings in the phone's own time zone. Arithmetic
// goes through UTC so daylight saving changes can never shift a day.
const DAY = 86400000;
const pad = (n) => String(n).padStart(2, "0");

const toUtc = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const fromUtc = (ms) => new Date(ms).toISOString().slice(0, 10);

export function today(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function isDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(toUtc(value)) && fromUtc(toUtc(value)) === value;
}

export const addDays = (iso, n) => fromUtc(toUtc(iso) + n * DAY);
export const daysBetween = (a, b) => Math.round((toUtc(b) - toUtc(a)) / DAY);

/** 0 = Monday ... 6 = Sunday */
export const weekday = (iso) => (new Date(toUtc(iso)).getUTCDay() + 6) % 7;
export const mondayOf = (iso) => addDays(iso, -weekday(iso));
export const monthOf = (iso) => iso.slice(0, 7);

export function addMonths(month, n) {
  const [y, m] = month.split("-").map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${String(Math.floor(total / 12)).padStart(4, "0")}-${pad((total % 12) + 1)}`;
}

export const monthStart = (month) => `${month}-01`;
export const monthEnd = (month) => addDays(monthStart(addMonths(month, 1)), -1);

/** Whole Monday-to-Sunday weeks covering a month. */
export function monthGrid(month) {
  const weeks = [];
  for (let d = mondayOf(monthStart(month)); d <= monthEnd(month); d = addDays(d, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)));
  }
  return weeks;
}

const label = (iso, options) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options }).format(toUtc(iso));

export const monthName = (month) => label(monthStart(month), { month: "long", year: "numeric" });
export const shortMonth = (month) => label(monthStart(month), { month: "short" });
export const longDay = (iso) => label(iso, { weekday: "long", day: "numeric", month: "long" });
export const shortDay = (iso) => label(iso, { day: "numeric", month: "short" });
export const fullDay = (iso) => label(iso, { day: "numeric", month: "short", year: "numeric" });
