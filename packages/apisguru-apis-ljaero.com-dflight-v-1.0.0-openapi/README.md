# @orchid/apisguru-ljaero-dflight

Zero-dependency TypeScript SDK and semantic MCP server for the
[DFlight API](https://dflight-api.ljaero.com/) (UAV preflight assessment data).

## Contents

- `src/client.ts` — `DFlightClient` built on `fetch`, `URL`, `Headers` and
  `AbortController`, plus the `SDK_ENDPOINTS` manifest (24 operations).
- `src/mcp.ts` — `MCP_TOOLS` with strict Zod input schemas and executable
  handlers for every endpoint.
- `src/index.ts` — re-exports.
- `test/sdk.test.ts` — mock HTTP, hardening and resilience tests.

## Usage

```ts
import { createClient } from "@orchid/apisguru-ljaero-dflight";

const client = createClient({ apiKey: process.env.DFLIGHT_API_KEY });
const aerodromes = await client.aerodromesByDistance({
  latitude: 39.94,
  longitude: -82.97,
  distance: 5000,
});
```

Every service group (aerodromes, airspace, obstacles, restrictions, special
security areas, UAS operating areas, venues, weather) exposes
`distance-query`, `polygon-query` and `route-query` methods.
