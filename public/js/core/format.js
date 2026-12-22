import { speedKmh } from "./model.js";
import { sportById } from "./sports.js";

const pad = (n) => String(n).padStart(2, "0");

/** 45 min, 1 h 05, 0 min */
export function duration(sec) {
  const min = Math.round(sec / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${pad(min % 60)}`;
}

/** 45:10 or 1:05:00 */
export function clock(sec) {
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

export const km = (n) => `${number(n, n >= 100 ? 0 : n >= 10 ? 1 : 2)} km`;

/** Up to `digits` decimals, without trailing zeros. */
export const number = (n, digits = 0) =>
  new Intl.NumberFormat("en-GB", { maximumFractionDigits: digits }).format(n).replace(/,/g, "\u202f");

export function pace(session) {
  const speed = speedKmh(session);
  const kind = sportById(session.sport).pace;
  if (!speed || !kind) return null;
  if (kind === "kmh") return `${number(speed, 1)} km/h`;
  if (kind === "500m") return `${clock(1800 / speed)} /500 m`;
  return `${clock(3600 / speed)} /km`;
}

/** Reads "7.5" and "7,5". Null when empty, NaN when it isn't a number. */
export function parseNumber(text) {
  const clean = String(text ?? "").trim().replace(/\s/g, "").replace(",", ".");
  if (!clean) return null;
  return /^\d*\.?\d*$/.test(clean) && clean !== "." ? Number(clean) : NaN;
}
