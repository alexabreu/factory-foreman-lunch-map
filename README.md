# Lunch near the office

A small map of places to eat near the office at 75 Washington Ave, Portland, Maine. It's the sample app for
[factory-foreman](https://github.com/alexabreu/factory-foreman): deliberately plain, so its
[starter issues](docs/issues.md) have room to grow it.

![The app in test mode: a list of places on the left, the map in the middle, Baharat selected and its details on the right](docs/screenshot.png)

- A list of 15 restaurants, cafes and bars within about a mile, from OpenStreetMap.
- Click a place in the list or on the map to select it, zoom to it and see its cuisine and address.
- Sign in with your ArcGIS account to load the basemap. No API key.

Built with Vite, TypeScript, the [ArcGIS Maps SDK for JavaScript](https://developers.arcgis.com/javascript/latest/)
map components and [Calcite](https://developers.arcgis.com/calcite-design-system/).

## Set up in 10 minutes

### 1. Prerequisites

| Tool | Version | Check with |
| --- | --- | --- |
| Node.js | 22.12 or later (24 LTS recommended) | `node -v` |
| pnpm | 10.33.4 | `pnpm -v` (install with `npm install -g pnpm@10.33.4`, or `corepack enable`) |
| Git | any recent | `git --version` |
| An ArcGIS account | ArcGIS Online (Creator user type or higher) or a free [ArcGIS Location Platform](https://location.arcgis.com) account | you can sign in at [arcgis.com](https://www.arcgis.com) |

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

The app signs you in with OAuth 2.0, so it needs a **Client ID** from OAuth credentials in your ArcGIS account.

1. Open your portal:
   - **ArcGIS Online:** sign in at [arcgis.com](https://www.arcgis.com).
   - **ArcGIS Location Platform:** sign in at [location.arcgis.com](https://location.arcgis.com) and click
     **My portal**.
2. Click **Content** > **My content** > **New item**, then **Developer credentials**.
   (No **Developer credentials** tile? Your user type needs to be Creator or higher.)
3. Choose **OAuth 2.0 credentials** and click **Next**.
4. Under **Redirect URLs**, add each of these exactly, with the trailing slash, clicking **Add** after each one:
   - `http://localhost:5173/` (`pnpm dev`)
   - `http://localhost:4173/` (`pnpm preview`)
   - `http://localhost:5174/` (a second dev server)

   The app always returns from sign-in to its root page, so these three are all it needs.
5. Under **Application environment**, choose **Browser**, then click **Next**.
6. If **Privileges** or **Item access** windows appear, click **Skip**. Signing users in doesn't need them.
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

   Leave `VITE_ARCGIS_PORTAL_URL` as it is for ArcGIS Online and Location Platform. For ArcGIS Enterprise, use your
   portal's URL, such as `https://gis.example.com/portal`. `.env.local` is gitignored; never commit it.

To change the redirect URLs later, open the credentials item and go to **Settings** > **Redirect URLs**. Esri's
guide: [Create OAuth credentials for user authentication](https://developers.arcgis.com/documentation/security-and-authentication/user-authentication/tutorials/create-oauth-credentials-user-auth/location-platform/).

### 5. Run it and sign in

```sh
pnpm dev
```

Open [http://localhost:5173](http://localhost:5173) and click **Sign in**. ArcGIS asks you to sign in and to allow
the app, then sends you back. Your name shows in the header and the basemap loads. **Sign out** is next to your name.

Before you sign in, the map shows the places on a plain background.

### 6. Troubleshooting

| What you see | Why | Fix |
| --- | --- | --- |
| ArcGIS's sign-in page says the redirect URI is invalid or doesn't match | The app's address isn't in the credentials' **Redirect URLs**, or was added without the trailing slash or with another port | On the credentials item, open **Settings** > **Redirect URLs** and add the app's root address with the trailing slash, such as `http://localhost:5173/` |
| `pnpm dev` stops with "Port 5173 is already in use" | Another dev server holds 5173; the app won't move to a port you haven't registered | Stop the other server, or run `pnpm dev --port 5174`, which you registered in step 4 |
| The header says "Add VITE_ARCGIS_CLIENT_ID to .env.local" | No Client ID was found when the dev server started | Fill in `.env.local` (step 4.9), then stop and restart `pnpm dev` |
| Your name shows, but the places sit on a plain background with no streets | The basemap didn't load for your account | Open the browser console: a 401 or 403 error means the account can't use basemaps, or `VITE_ARCGIS_PORTAL_URL` points at the wrong portal |
| The map area stays empty, with no places | The browser can't draw WebGL | Turn on hardware acceleration in the browser settings, and check WebGL at [get.webgl.org](https://get.webgl.org) |
| The header says "Couldn't load your ArcGIS account. Sign in again." | You signed in, but your portal didn't return your account, so the app signed you out | Check `VITE_ARCGIS_PORTAL_URL`, then sign in again |
| In headless Chrome (tests, screenshots), the console shows "GPU stall due to ReadPixels" warnings | Chrome draws WebGL in software (SwiftShader) when there's no GPU, and reports the map's pixel reads as slow | Nothing to fix: they're harmless and don't appear with a real GPU. The e2e tests don't check the console for this reason |

## Test mode

Tests and screenshots don't sign in and don't load basemap tiles. In test mode the app skips OAuth, draws the
places and the office on a plain background, and turns animations off, so screenshots match from run to run.

- `pnpm dev --mode test` or `pnpm preview:test` (which builds first) turn it on with `VITE_TEST_MODE=1` from `.env.test`.
- Adding `?test` to any URL turns it on for that page, such as `http://localhost:5173/?test`.

The ArcGIS SDK still loads its translation and icon files from Esri's CDN (`js.arcgis.com`) in test mode.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Dev server on port 5173 |
| `pnpm build` | Production build into `dist/` |
| `pnpm preview` | Serves `dist/` on port 4173 |
| `pnpm preview:test` | Builds in test mode and serves it on port 4173 |
| `pnpm typecheck` | TypeScript, strict |
| `pnpm lint` | ESLint, no warnings allowed |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm test:e2e` | End-to-end tests (Playwright): builds and starts its own test-mode preview on port 4173, which must be free; set `E2E_PORT` to use another port |
| `pnpm screenshot` | Retakes `docs/screenshot.png` from a running `pnpm preview:test` |
| `pnpm fetch-restaurants` | Fetches the places again from OpenStreetMap into `src/data/restaurants.json` |

Before the first `pnpm test:e2e`, install Playwright's browser: `pnpm exec playwright install --only-shell chromium`.

## How it's built

| File | What it holds |
| --- | --- |
| `src/data.ts` | The office, the places and how a place is described |
| `src/map.ts` | The map, its markers, clicks and zooming to a place |
| `src/list.ts` | The list of places |
| `src/auth.ts` | Test mode, OAuth sign-in and sign-out, the signed-in user |
| `src/main.ts` | Wires them together, the header and the details panel |
| `e2e/` | Playwright tests, `*.e2e.ts` |
| `show/` | factory-foreman show scripts, added by slices |

Key elements carry a `data-testid`: `restaurant-list`, `restaurant-item`, `map`, `details`, `details-cuisine`,
`details-address`, `auth`, `sign-in`, `sign-out`, `user`, `test-mode` and `osm-attribution`.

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

- Places: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, available under the
  [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/). Fetched once through the
  [Overpass API](https://overpass-api.de) by `scripts/fetch-restaurants.mjs`: amenity `restaurant`, `cafe` or
  `bar`, named and with an address, within 1,609 m of the office, the nearest 15. Only the OSM id, name, kind,
  cuisine, location and address are kept. Nothing is added: no menus, reviews, ratings, hours or descriptions.
- Office location: 75 Washington Ave geocoded with OpenStreetMap
  [Nominatim](https://nominatim.openstreetmap.org) (43.6655646, -70.2515783, East Bayside).
- Basemap (when signed in): Esri's ArcGIS Navigation style.
