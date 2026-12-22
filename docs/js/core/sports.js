// MET values (energy cost relative to rest) follow the 2024 Adult Compendium of
// Physical Activities, https://pacompendium.com. `met` lists [km/h, MET] points;
// values between points are interpolated and the ends are held flat. `baseMet`
// is used when there is no distance to work out a speed from.
export const SPORTS = [
  { id: "run", name: "Running", distance: true, pace: "km", baseMet: 9,
    met: [[5.1, 3.3], [6.6, 6.5], [7.3, 7.8], [8.2, 8.5], [9.1, 9], [9.9, 9.3], [10.8, 10.5],
      [11.3, 11], [12.1, 11.8], [12.9, 12], [13.8, 12.5], [14.5, 13], [15.2, 14.8], [17.7, 16.8], [19.3, 18.5]] },
  { id: "skate", name: "Nordic skating", distance: true, pace: "km", baseMet: 7,
    met: [[12, 5.5], [14.5, 7], [18, 9], [28, 13.8]] },
  { id: "ski", name: "Cross-country skiing", distance: true, pace: "km", baseMet: 8.5,
    met: [[4, 6.8], [7.2, 8.5], [10.4, 11.3], [16, 14], [22.5, 16]] },
  // Rowing machine values, with watts turned into speed.
  { id: "row", name: "Rowing", distance: true, pace: "500m", baseMet: 7.3,
    met: [[10.8, 5], [12.8, 7.5], [14.3, 11], [15.5, 14]] },
  { id: "bike", name: "Biking", distance: true, pace: "kmh", baseMet: 6.8,
    met: [[8.9, 3.5], [15.1, 5.8], [17.6, 6.8], [20.8, 8], [24, 10], [28, 12], [34, 16.8]] },
  { id: "hike", name: "Hiking / walking", distance: true, pace: "km", baseMet: 4.5,
    met: [[5, 3.8], [6, 4.8], [6.8, 5.5], [7.6, 7], [8.4, 8.5]] },
  { id: "dance", name: "Dancing", distance: false, pace: null, baseMet: 5.5 },
  { id: "other", name: "Other", distance: true, pace: "km", baseMet: 5 },
];

const BY_ID = new Map(SPORTS.map((s) => [s.id, s]));
export const sportById = (id) => BY_ID.get(id) ?? BY_ID.get("other");
export const isSport = (id) => BY_ID.has(id);

/** Name to show for a session; "Other" sessions carry their own name. */
export const sportName = (session) =>
  session.sport === "other" && session.customName ? session.customName : sportById(session.sport).name;

/** Groups sessions of the same sport; custom sports are matched by name. */
export const sportKey = (session) =>
  session.sport === "other" ? `other:${(session.customName ?? "").trim().toLowerCase()}` : session.sport;

export function metFor(sport, speedKmh) {
  if (!sport.met || !speedKmh) return sport.baseMet;
  const points = sport.met;
  if (speedKmh <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i];
    if (speedKmh <= x1) {
      const [x0, y0] = points[i - 1];
      return y0 + ((y1 - y0) * (speedKmh - x0)) / (x1 - x0);
    }
  }
  return points.at(-1)[1];
}
