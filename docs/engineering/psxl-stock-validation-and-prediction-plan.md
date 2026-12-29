# PSXL stock validation and prediction workspace plan

## Scope
Ship one coordinated change for market-aware instrument validation, persistent stock watchlists, per-instrument prediction entry points, a shared historical/forecast chart, selectable horizons, and chart refresh.

## Implementation sequence
1. **Instrument identity and error taxonomy**
   - Normalize ticker + selected exchange before querying history.
   - Verify PSX symbols against the exchange instrument master.
   - For other supported exchanges, distinguish provider 404 / invalid symbol from provider outage.
   - Return stable codes: `INSTRUMENT_NOT_FOUND`, `MARKET_PROVIDER_UNAVAILABLE`, and `HISTORICAL_DATA_UNAVAILABLE`.
   - Never infer that a stock is invalid solely because a quote/history provider is down.
2. **Watchlist tracking**
   - Let users select the market when adding a ticker.
   - Verify the instrument before persisting it.
   - Add a direct per-stock prediction action to each saved row.
3. **Prediction horizons**
   - Support 24H (one session), 1W (5 sessions), 1M (21), 6M (126), and 1Y (252).
   - Keep the long historical lookback separate from the chart's visible range.
4. **Unified chart**
   - Reuse the existing Lightweight Charts / TradingView-style workspace and the same market-history endpoint used by the overview.
   - Overlay the median forecast and P10/P90 bounds on the same price/time scale.
   - Tint the forecast area green for a positive median, red for a negative median, and neutral when effectively flat.
   - Add an explicit refresh control to the chart toolbar and wire it to the query's refetch.
5. **Quantitative model**
   - Preserve the current regime-filter, constrained GARCH(1,1), AR(1), Student-t Monte Carlo and auditability.
   - Add bounded nearest-analogue pattern recognition using standardized 20-session return windows; exclude windows whose forward outcomes overlap the current pattern, shrink sparse matches and cap the prior's influence.
   - Keep data anomalies visible and calibration ungraded until out-of-sample outcomes exist.
6. **Verification**
   - Extend horizon and pattern-regression tests.
   - Run unit tests, typecheck/lint and production build before merging.

## Runtime decision: TensorFlow / PyTorch
The current PSXL prediction route is a TypeScript/Vercel server route with a deterministic numerical engine; there is no Python model service or TensorFlow runtime in this repository. This implementation therefore adds transparent, bounded pattern-regression to the existing quant/GARCH engine rather than pretending a JavaScript heuristic is a PyTorch/TensorFlow neural model. A real TensorFlow/PyTorch model requires a separately provisioned inference/training runtime, model artifact lifecycle, reproducible training data, and benchmark/calibration gates before it can safely replace or ensemble with the existing engine.

## Acceptance criteria
- Invalid PSX ticker returns a clear 404 with market name and ticker.
- Valid instrument with unavailable history returns a provider/history-unavailable response, not an invalid-symbol response.
- Provider outage does not masquerade as invalid ticker on non-PSX markets.
- Watchlist saves only after validation and preserves selected exchange.
- Every saved instrument links to its own prediction workspace.
- Prediction chart uses current selected ticker history and the same chart component as overview.
- Horizon buttons select 24H / 1W / 1M / 6M / 1Y forecasts.
- Forecast median and P10/P90 bounds share the historical chart scale and direction tint.
- Overview and prediction charts can be manually refreshed.
