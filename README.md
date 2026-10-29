# Birdwatch

Birdwatch is a small Next.js app for recording and exploring bird sightings. The app includes:

- A dashboard with summary statistics and a recent-sightings table.
- Dashboard filters for date range, bird family, and observation tags.
- Species search across your saved observations, with yearly calendar and trend views.
- Day/month browsing that summarizes species and total birds observed.
- A sighting form that:
  - Suggests locally reported bird names first, followed by the broader eBird taxonomy, as you type.
  - Validates the selected common name against eBird.
  - Saves the eBird scientific name and family automatically.
  - Defaults the sighting timestamp to the current local time, while allowing it to be changed.
  - Fetches hourly weather for a fixed location and the selected timestamp.
  - Stores sightings in a local data.json file with atomic writes and Zod validation.
  - Supports observation tags such as Feeder, Yard, Canopy, Nesting, Migration, and Juvenile.
  - Provides a sidebar with today's species totals and an action to start another sighting for a bird.

The dashboard also allows existing sightings to be edited or deleted. Editing updates the count, notes, and tags while preserving the bird identity, timestamp, and weather snapshot.

## Requirements

- Node.js 20.9 or newer
- An eBird API key

Open-Meteo does not require an API key for its free, non-commercial API.

## Configuration

Create a .env file in the project root:

~~~
EBIRD_API_KEY=your_ebird_api_key
WEATHER_LATITUDE=39.7392
WEATHER_LONGITUDE=-104.9903
WEATHER_TIMEZONE=America/Denver
EBIRD_RADIUS_KM=50
EBIRD_LOOKBACK_DAYS=30
~~~

Use decimal-degree coordinates:

- Latitude: north is positive, south is negative.
- Longitude: east is positive, west is negative.
- WEATHER_TIMEZONE is optional, but an IANA timezone such as America/Chicago is recommended. The form's default timestamp and manually entered timestamps use this configured location timezone.
- EBIRD_RADIUS_KM controls how far from the fixed location local eBird suggestions may be found. The eBird API supports up to 50 km for this search.
- EBIRD_LOOKBACK_DAYS controls how far back eBird observations are considered for local suggestions. The eBird API supports up to 30 days for this search.

Keep .env private. Never prefix these variables with NEXT_PUBLIC_, since the eBird key must remain server-side.

## Run locally

Install dependencies and start the development server:

~~~
npm install
npm run dev
~~~

Open http://localhost:3000.

To check the project:

~~~
npm run lint
npm test
npx tsc --noEmit
npm run build
~~~

The production build verifies the optimized bundle. External API requests happen at runtime, when autocomplete is used or a sighting is entered.

## Tests

Run the unit test suite with:

~~~
npm test
~~~

The tests cover the Zod validation contracts, legacy sighting defaults, configured-timezone formatting, winter UTC conversion, and daylight-saving-time conversion. API calls and browser interactions are intentionally kept outside this unit-test suite.

## Data and weather behavior

Each saved sighting contains the bird’s eBird taxonomy data, timestamp, notes, and a weather snapshot. Weather values are stored in Fahrenheit and miles per hour; new weather snapshots also include a WMO weather code and wind direction in meteorological degrees. Older records without these fields remain valid.

Historical timestamps use Open-Meteo’s archive data. Current and future timestamps use its forecast endpoint. If weather cannot be retrieved for the selected timestamp, the sighting is not saved.

The app currently writes local sightings to data.json. The file is created when the first sighting is saved and is ignored by Git because it contains local observation data. This storage is appropriate for a single-user local app; use a database before deploying for multiple users or concurrent writes.

The repository also includes [sample.json](./sample.json), an illustrative year of sightings for previewing the read-only dashboard at /dashboard/sample. It is not loaded automatically; copy it to data.json only if you want to replace your local data with the sample records.

The form records both the entered local timestamp and an ISO UTC timestamp, along with the configured IANA timezone. This preserves the intended observation time across daylight-saving changes and future migrations. The “Birds seen today” list uses that configured timezone.

Bird suggestions use the fixed weather location as their geographic reference. Locally observed species are ranked first using EBIRD_RADIUS_KM and EBIRD_LOOKBACK_DAYS. The full eBird taxonomy remains available as a fallback so unusual sightings are not blocked.

The dashboard is available at /dashboard, with navigation links between the dashboard and sighting form. The recent-sightings table shows observations from the previous 30 days. Dashboard filters can narrow the summaries and exploration views by date range, family, and tag. A sample version using sample.json is available at /dashboard/sample. Species trend charts summarize your saved observations only; they do not query eBird. The calendar can be viewed as a full year, season, or individual month, and the species summary statistics update to match the selected range. Monthly and time-of-day charts show total birds observed. Weather summaries describe observed conditions and should not be interpreted as causal analysis.

## Data sources and attribution

Bird taxonomy data is retrieved from the [eBird API](https://support.ebird.org/en/support/solutions/articles/48000837816-the-ebird-taxonomy), provided by the Cornell Lab of Ornithology. eBird requires a personal API key for API requests; see [eBird data access information](https://support.ebird.org/en/support/solutions/articles/48000838205-download-ebird-data).

Weather data is provided by [Open-Meteo](https://open-meteo.com/), using weather models from national meteorological services. Open-Meteo’s free API is intended for non-commercial use, is limited to 10,000 requests per day, and requires attribution under its [CC BY 4.0 terms](https://open-meteo.com/en/terms).

The app displays:

> Weather data by Open-Meteo.com

## Project structure

- app/page.tsx — main page.
- app/entryForm.tsx — client-side sighting form and autocomplete.
- app/dashboard/page.tsx — dashboard route and server-side data loading.
- app/dashboard/dashboard.tsx — dashboard tables, filters, calendar, and trends.
- app/dashboard/sample/page.tsx — sample dashboard route using sample.json.
- app/actions.ts — server-side form validation and saving.
- app/ebird.ts — server-side eBird taxonomy integration.
- app/weather.ts — server-side Open-Meteo integration.
- lib/schemas.ts — shared Zod schemas and inferred types.
- lib/storage.ts — validated, atomic local JSON persistence.
- lib/time.ts — timezone-aware timestamp helpers.
- app/data.ts — compatibility exports for local storage.
- app/api/birds/route.ts — autocomplete endpoint.
