# Sport tracker

A personal sport tracker for the phone. It is a plain web app with no build step and no
dependencies: GitHub Pages serves the `docs/` folder of `main`. Entries never leave the phone; they live in
the browser's local storage, with a backup file you can save and restore in Settings.

- `npm start` serves the app on http://localhost:8080
- `npm test` runs the tests
- `npm run stamp` must be run after any change in `docs/`, so phones pick up the new version

## Layout

- `docs/js/core/` holds the rules: dates, sports, calories, streaks, stats and backups. It
  doesn't touch the page, so an Android version can reuse it.
- `docs/js/store.js` saves through any object with `getItem` and `setItem`.
- `docs/js/views/` has one file per page.
- `docs/sw.js` keeps a copy of the app on the phone for offline use.

The data belongs to the site's address. If the address changes, save a backup first and restore
it at the new one.

Calorie estimates use the [2024 Adult Compendium of Physical Activities](https://pacompendium.com).
The resting metabolic rate uses the Mifflin-St Jeor equation.
Icons are from Material Design Icons (Apache 2.0) and the typeface is Barlow (OFL).
