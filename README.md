# Time 2 Go

A simple phone app for timing contractions in labour and knowing when to leave for the hospital.

- **One big button** to start and stop each contraction.
- **At-a-glance stats**: time since the last one, how long it lasted, average time apart, when the next is expected, and the drive time to your hospital.
- **Time-to-go bar** that fills as contractions get closer, longer and more regular, and turns red with "GO NOW" when your rule is met.
- **Share** the log with your midwife, doctor or doula as a text summary, a CSV file or a printout / PDF.
- **Checklist** for hospital bags and last-minute jobs.

It is an installable web app (PWA). Everything is stored on the phone; there is no account and no server. It works offline, except for the drive time.

> This app is a timing aid, not medical advice. Always follow your midwife's or doctor's instructions, and call your hospital straight away if your waters break, there is bleeding, the baby is moving less, the pain is constant, or you are worried.

## Setting it up on your phone

1. Open the app's address in Safari (iPhone) or Chrome (Android).
2. Add it to the home screen: **Share → Add to Home Screen** on iPhone, or **⋮ → Install app** on Android.
3. Open **Settings** in the app and:
   - search for your hospital and pick it from the results,
   - paste a TomTom API key (below) for live-traffic drive times,
   - set the "when to go" rule your midwife gave you (5-1-1 by default).
4. Allow location access when asked, so the app can work out the drive from where you are.

### Live traffic (free TomTom key)

Without a key the app still shows a drive time, but with no traffic information. For live traffic:

1. Register at <https://developer.tomtom.com/> (the free plan needs no credit card).
2. Copy your key from **API & SDK Keys** in the dashboard.
3. Paste it into **Settings → Live traffic** in the app.

The key is stored only on your phone. The app asks for a route about once every two minutes while it is open, well within TomTom's free daily allowance.

## How the time-to-go bar works

The default rule is **5-1-1**: contractions 5 minutes apart or less, each lasting at least 1 minute, for 1 hour. The bar combines three things:

| Part | Weight | Full when |
| --- | --- | --- |
| Spacing | 35% | average time apart (last 6) is at or under the limit |
| Length | 25% | average length (last 6) is at or over the limit |
| Holding | 40% | the pattern has held for the required time |

It reaches 100% and shows **GO NOW** only when all three are met. If contractions stop, the bar drops back.

**Drive time shortens the wait.** If the drive is longer than 15 minutes, the extra minutes (plus any "extra head start" you set) are taken off the hour, down to a minimum of 15 minutes. So with a 45-minute drive in traffic, the bar says go after the pattern has held for 30 minutes rather than 60.

## Development

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run build
```

Built with Vite, Preact and TypeScript. Timing, time-to-go, drive-time and export logic are pure functions in `src/logic/`, covered by `src/logic/logic.test.ts`.

## Hosting

`.github/workflows/deploy.yml` builds and publishes the app to GitHub Pages on every push to `main`. In the repository, set **Settings → Pages → Source** to **GitHub Actions** once.

Drive times come from [TomTom](https://developer.tomtom.com/) (live traffic) or [OSRM](https://project-osrm.org/) (fallback, no traffic); hospital search uses [OpenStreetMap Nominatim](https://nominatim.org/).
