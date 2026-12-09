# PSX Tax Center and Market Data

## What will change
- Replace the Tax Center's country-based static estimate with a PSX-only, Pakistan fiscal-year calculator that applies versioned capital-gains rules by acquisition date, holding period, and taxpayer status.
- Add clear tax and return visuals calculated only from the user's ledger, with the selected tax year, applicable rule source, and estimate limitations visible.
- Audit PSX quotes, listed-company names, update times, and refresh behavior. Never label stale or unlicensed data as live.
- Keep the working repository on its current `main` branch; do not reset or discard existing code.

## Important dependency
PSX states that redistributing its data through websites and apps requires the appropriate data rights. Live quotes and an official company master will use only a feed the app is authorized to display. If no licensed feed is available, the app will show that limitation rather than scrape and republish PSX data or present synthetic quotes as live.

## Technical approach
- Implement the tax schedule as a pure, typed rule registry with effective tax-year ranges and explicit acquisition-date/holding-period conditions; preserve FIFO matching and fail visibly on unsupported cases.
- Build tax-year timelines and summary charts from realized ledger lots using the existing chart package; add concrete unit tests for FY boundaries and rates.
- Use edge-compatible `fetch` for any authorized PSX feed, attach the provider's actual observation time, refresh at a controlled interval, and keep cached data visibly marked.
- Validate with focused tax tests, preview checks where a signed-in session is available, and the project's build diagnostics.