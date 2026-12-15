# Lunch near the office

A small map of places to eat and drink near the office at 75 Washington Ave, Portland, Maine. It's the sample app
for [factory-foreman](https://github.com/alexabreu/factory-foreman): deliberately plain, so its
[starter issues](docs/issues.md) have room to grow it.

![The app in test mode: fictional test places in a list on the left, the map in the middle, Test Cafe A selected and its details on the right](docs/screenshot.png)

- Live places from the [ArcGIS Places service](https://developers.arcgis.com/rest/places/): restaurants, cafes,
  bars and more within about a mile (1,600 m) of the office, the nearest 40.
- Click a place in the list or on the map to select it, zoom to it and see its category, address and website,
  whichever the service has.
- Teal shading shows where you can walk from the office in five minutes. The list still includes
  restaurants outside the area. The shading is visual only.
- Sign in with your ArcGIS account to load the basemap, restaurants and walk area. No API key.

Built with Vite, TypeScript, the [ArcGIS Maps SDK for JavaScript](https://developers.arcgis.com/javascript/latest/)
map components and [Calcite](https://developers.arcgis.com/calcite-design-system/).

## The account you need

Places come from the ArcGIS Places service, which needs two things from the account you sign in with:

- **An ArcGIS Location Platform account.** The Places service supports Location Platform only, not ArcGIS Online
  or ArcGIS Enterprise accounts. The free developer account is enough:
  sign up at [location.arcgis.com](https://location.arcgis.com).
- **The Places privilege, `premium:user:places`.** When you sign in, the app checks your account for it. If it's
  missing, the list says so, names the privilege and makes no Places requests. Ask your organization's
  administrator to add it to your role in the portal's member role settings.

**Places requests are billed.** Each page load runs up to 2 place searches (20 places each), and the first time
you select a place in that page, it runs 1 place-details request; selecting it again reuses the answer. At the [Location Platform prices](https://location.arcgis.com/pricing/),
after the free allowance (500 searches and 100 places per attribute group), searches cost $8 per 1,000 and
details cost $0.10 (address) plus $0.13 (website) per 1,000 places. A session that selects
ten places costs about 2 US cents. Test mode makes no Places requests.

Esri's terms don't allow storing places, so the app keeps them in memory only and fetches them again on each
page load. It doesn't ask for opening hours or ratings: the Places service returns them empty for now
([docs](https://developers.arcgis.com/rest/places/)).

**For the walk area**, your account needs `premium:user:networkanalysis:servicearea`.
Places and the walk area load independently. With only one privilege, you can still use that feature.
The app calculates the walk area once per signed-in page load with access. Panning, zooming and
selecting places reuse that result. If the service fails or takes over 20 seconds, the app shows a
notice and leaves restaurants usable. Reload to try again.

Future walking routes would also need `premium:user:networkanalysis:routing`
([Location Platform privileges](https://developers.arcgis.com/documentation/security-and-authentication/reference/privileges/location-platform/)).
At the [Location Platform prices](https://location.arcgis.com/pricing/), routes are free for the first 20,000 then
$0.50 per 1,000, and service areas are free for the first 5,000 then $50 per 1,000, so walk-time areas are worth
computing once per page load, not on every change. A walking time for each of 40 places is 40 routes a page load.

## Set up in 10 minutes

### 1. Prerequisites

| Tool | Version | Check with |
| --- | --- | --- |
| Node.js | 22.12 or later (24 LTS recommended) | `node -v` |
| pnpm | 10.33.4 | `pnpm -v` (install with `npm install -g pnpm@10.33.4`, or `corepack enable`) |
| Git | any recent | `git --version` |
| An ArcGIS Location Platform account | with the Places privilege, see [above](#the-account-you-need) | you can sign in at [location.arcgis.com](https://location.arcgis.com) |

### 2. Make your copy

On this repository's GitHub page, click **Use this template** > **Create a new repository**, pick an owner and a
name, and click **Create repository**. Your copy starts with no issues, which matters for factory-foreman below.

### 3. Clone and install

```sh
git clone https://github.com/<you>/<your-copy>.git
cd <your-copy>
pnpm install
```

### 4. Create the ArcGIS OAuth app

The app signs you in with OAuth 2.0, so it needs a **Client ID** from OAuth credentials in your account.

1. Sign in at [location.arcgis.com](https://location.arcgis.com) and click **My portal**.
2. Click **Content** > **My content** > **New item**, then **Developer credentials**.
3. Choose **OAuth 2.0 credentials** and click **Next**.
4. Under **Redirect URLs**, add each of these exactly, with the trailing slash, clicking **Add** after each one:
   - `https://localhost:7173/` (development)
   - `https://localhost:7174/` (second development server)
   - `https://localhost:7175/` (production build preview)

   The app always returns from sign-in to its root page, so these three are all it needs.
5. Under **Application environment**, choose **Browser**, then click **Next**.
6. If **Privileges** or **Item access** windows appear, click **Skip**. They set what the credentials can do on
   their own, for API keys and app authentication. When a person signs in, the app works with that person's own
   privileges, so the Places privilege belongs on your account, not on the credentials.
7. Give it a **Title** such as `Lunch near the office (local)`, pick a folder, add a tag if you like, and click
   **Next**. Check the **Summary** and click **Create**.
8. On the new item's page, scroll to **Credentials** and copy the **Client ID**.
9. Make your `.env.local` and paste the Client ID into it:

   ```sh
   cp .env.example .env.local
   ```

   ```ini
   VITE_ARCGIS_CLIENT_ID=<your Client ID>
   VITE_ARCGIS_PORTAL_URL=https://www.arcgis.com
   ```

   Leave `VITE_ARCGIS_PORTAL_URL` as it is: Location Platform accounts sign in through arcgis.com.
   `.env.local` is gitignored; never commit it.

To change the redirect URLs later, open the credentials item and go to **Settings** > **Redirect URLs**. Esri's
guide: [Create OAuth credentials for user authentication](https://developers.arcgis.com/documentation/security-and-authentication/user-authentication/tutorials/create-oauth-credentials-user-auth/location-platform/).

### 5. Run it and sign in

Create `.local-https/` in the project root. Put a locally trusted certificate valid for `localhost` in
`.local-https/cert.pem` and its private key in `.local-https/key.pem`. Git ignores this directory.
If you already have mkcert set up with a trusted local CA, you can generate the files on a fresh clone with

```sh
mkdir -p .local-https
mkcert -key-file .local-https/key.pem -cert-file .local-https/cert.pem localhost
```

Start the HTTPS server with

```sh
pnpm dev --config vite.https.config.mjs
```

Open [https://localhost:7173/](https://localhost:7173/) and click **Sign in**. ArcGIS asks you to sign in and to
allow the app, then sends you back. Your name shows in the header, the basemap loads and the places appear.
**Sign out** is next to your name.

For a second server on [port 7174](https://localhost:7174/), run `pnpm dev --config vite.https.config.mjs --port 7174`.
To preview the production build on [port 7175](https://localhost:7175/), run `pnpm build` followed by
`pnpm preview --config vite.https.config.mjs`.

### 6. Troubleshooting

| What you see | Why | Fix |
| --- | --- | --- |
| ArcGIS says the redirect URI is invalid or doesn't match | The scheme, host, port or trailing slash differs from the registered URL | Start the HTTPS server from step 5 and check **Settings** > **Redirect URLs** for the exact address, such as `https://localhost:7173/` |
| Port 7173 is already in use | Another server holds the port | Use `pnpm dev --config vite.https.config.mjs --port 7174` |
| The list says "Sign-in isn't set up" | No Client ID was found when the dev server started | Fill in `.env.local` (step 4.9), then stop and restart `pnpm dev` |
| No places are shown, and the list asks you to sign in | Places load only for a signed-in user | Click **Sign in** |
| The list says "No places found within about a mile of the office" | The Places service found no places in the Dining and Drinking category within 1,600 m | Nothing is wrong with the app; reload later. If you changed the office or the radius in the code, check them |
| The list says your account "can't use the Places service" and names `premium:user:places` | The account you signed in with lacks the Places privilege, or isn't a Location Platform account | Sign out and sign in with a Location Platform account, or ask your administrator to add the privilege to your role |
| The list says "Couldn't load places" | The Places service refused the request or couldn't be reached; the message has its reason | Check your connection and the message; if it mentions your sign-in, sign out and sign in again |
| The header says "Couldn't load your ArcGIS account. Sign in again." | You signed in, but the portal didn't return your account, so the app signed you out | Check `VITE_ARCGIS_PORTAL_URL`, then sign in again |
| Your name shows, but the places sit on a plain background with no streets | The basemap didn't load for your account | Open the browser console: a 401 or 403 error means the account can't use basemaps |
| The map area stays empty | The browser can't draw WebGL | Turn on hardware acceleration in the browser settings, and check WebGL at [get.webgl.org](https://get.webgl.org) |
| In headless Chrome (tests, screenshots), the console shows "GPU stall due to ReadPixels" warnings | Chrome draws WebGL in software (SwiftShader) when there's no GPU, and reports the map's pixel reads as slow | Nothing to fix: they're harmless and don't appear with a real GPU. The e2e tests don't check the console for this reason |

## Test mode

Tests and screenshots don't sign in, don't call the Places service and don't load basemap tiles. In test mode the
app skips OAuth, shows ten fictional places from `src/data/test-places.json` ("Test Cafe A" and so on, with made-up
addresses and websites), labels them as test data, draws them on a plain background, and turns animations off, so
screenshots match from run to run.

- `pnpm dev --mode test` or `pnpm preview:test` (which builds first) turn it on with `VITE_TEST_MODE=1` from `.env.test`.
- Adding `?test` to any URL turns it on for that page, such as `https://localhost:7173/?test`. Remove `?test` to sign in.

Test mode draws a fixed sample walk area. Try `?test&walkArea=no-access` or `?test&walkArea=unavailable`
for the two warnings, or `?test&signedOut=1` for the signed-out view. With `?test&walkArea=hold`,
`window.releaseWalkArea()` reveals the sample. The `service` and `service-fail` modes use a local
endpoint intercepted by Playwright. Neither falls back to Esri.

The ArcGIS SDK still loads its translation and icon files from Esri's CDN (`js.arcgis.com`) in test mode.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev --config vite.https.config.mjs` | HTTPS dev server on port 7173 for sign-in |
| `pnpm dev` | HTTP dev server on port 5173, suitable for `?test` |
| `pnpm build` | Production build into `dist/` |
| `pnpm preview --config vite.https.config.mjs` | Serves `dist/` over HTTPS on port 7175 for sign-in |
| `pnpm preview` | Serves `dist/` over HTTP on port 4173 |
| `pnpm preview:test` | Builds in test mode and serves it on port 4173 |
| `pnpm typecheck` | TypeScript, strict |
| `pnpm lint` | ESLint, no warnings allowed |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm test:e2e` | End-to-end tests (Playwright): builds and starts its own test-mode preview on port 4173, which must be free; set `E2E_PORT` to use another port |
| `pnpm screenshot` | Retakes `docs/screenshot.png` from a running `pnpm preview:test` |

Before the first `pnpm test:e2e`, install Playwright's browser: `pnpm exec playwright install --only-shell chromium`.

## How it's built

| File | What it holds |
| --- | --- |
| `src/data.ts` | The office, the place and details types, how service results and test places become them |
| `src/places.ts` | Where places come from: the live Places service or the test fixture |
| `src/walk-area.ts` | Walking mode lookup, service area calculation, timeout and test fixtures |
| `src/map.ts` | The map, its markers, clicks and zooming to a place |
| `src/list.ts` | The list of places |
| `src/auth.ts` | Test mode, OAuth sign-in and sign-out, the signed-in user and their Places privilege |
| `src/main.ts` | Wires them together, the header, notices and the details panel |
| `e2e/` | Playwright tests, `*.e2e.ts` |
| `show/` | factory-foreman show scripts, added by slices |

Key elements carry a `data-testid`: `place-list`, `place-item`, `list-notice`, `map`, `walk-legend`, `walk-notice`, `data-attribution`,
`details`, `details-category`, `details-address`, `details-website`, `details-error`, `auth`, `auth-error`, `sign-in`, `sign-out`, `user` and `test-mode`.

## Try factory-foreman on it

[factory-foreman](https://github.com/alexabreu/factory-foreman) moves a GitHub issue through a reviewed Shape and
Design to merged slices, with you approving each step. This repo already has its `factory-foreman.config.json`.

1. Set factory-foreman up by following its [Using it](https://github.com/alexabreu/factory-foreman#using-it)
   steps: install the [factory-foreman App](https://github.com/alexabreu/factory-foreman/blob/main/docs/github-app.md#installing-it-on-a-repo)
   on your copy, run the setup file to install the plugin, and sign in to `gh`.
2. Create the starter issues on your copy (needs `gh`):

   ```sh
   node scripts/create-issues.mjs <you>/<your-copy>
   ```

3. Install Playwright's browser (`pnpm exec playwright install --only-shell chromium`) and, for show scripts,
   [agent-browser](https://github.com/vercel-labs/agent-browser).
4. Open Claude Code or Codex in your copy and say:

   > Work on issue 1 with factory-foreman

## Data and credits

- Places: [ArcGIS Places service](https://developers.arcgis.com/rest/places/), Esri, with place data
  © Foursquare Labs, Inc. Shown live and kept in memory only, as the service's terms require.
- Office location: 75 Washington Ave, geocoded once with OpenStreetMap
  [Nominatim](https://nominatim.openstreetmap.org) (43.6655646, -70.2515783).
- Basemap: Esri's ArcGIS Navigation style.
