# apisguru-apis-miataru.com-1.0.0-swagger

Zero-dependency TypeScript SDK and semantic MCP server generated from the
Miataru 1.0.0 Swagger document (`specs/valid/apisguru-apis-miataru.com-1.0.0-swagger.json`).

The API has 5 operations, and all 5 are covered here: 5 SDK methods and 5 MCP tools.

## Endpoints (5 operations, 100% OpenAPI parity)

| Method | Path                              | Operation            | SDK method            | MCP tool                |
| ------ | --------------------------------- | -------------------- | --------------------- | ----------------------- |
| POST   | `/GetLocation`                    | `getLocation`        | `getLocation`         | `get_location`          |
| GET    | `/GetLocationGeoJSON/{deviceID}`  | `getLocationGeoJSON` | `getLocationGeoJSON`  | `get_location_geojson`  |
| POST   | `/GetLocationHistory`             | `getLocationHistory` | `getLocationHistory`  | `get_location_history`  |
| POST   | `/GetVisitorHistory`              | `getVisitorHistory`  | `getVisitorHistory`   | `get_visitor_history`   |
| POST   | `/UpdateLocation`                 | `updateLocation`     | `updateLocation`      | `update_location`       |

## Notes

- `src/client.ts` uses only `fetch`, `URL`, `Headers` and `AbortController`; zero runtime dependencies.
- `src/mcp.ts` mirrors the request schemas with strict Zod objects (unknown keys rejected).
- `test/sdk.test.ts` drives every operation through an injected fetch stub that records method,
  URL, headers and JSON body per call, so retry, abort, CRLF-injection and path-traversal
  behaviour is observable without any network access.
