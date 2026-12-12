---
name: apisguru-apis-mon-voyage-pas-cher-com-0-0-1-swagger
description: Call the Mon-voyage-pas-cher.com Public API API (version 0.0.1, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mon-voyage-pas-cher.com-0.0.1-swagger. Use when a task mentions Mon-voyage-pas-cher.com Public API or operations such as getAirport, OPTIONS /airports, getCities.
---

# Mon-voyage-pas-cher.com Public API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Mon-voyage-pas-cher.com Public API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mon-voyage-pas-cher.com-0.0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mon-voyage-pas-cher.com-0.0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mon-voyage-pas-cher.com`.
4. Authentication: API key (`x-api-key`).

## Operations (21)

- `getAirport` — `GET /airports`: Search airports by country / Search nearby airports / Search an airport
- `OPTIONS /airports`: CORS support
- `getCities` — `GET /cities/findcitiesfromlatlong`: Search all cities from lat/long or countrycode
- `OPTIONS /cities/findcitiesfromlatlong`: CORS support
- `getAutocomplete` — `GET /cities/findcitiesfromtext`: Retrieve cities informations from a string / build an autocomplete
- `OPTIONS /cities/findcitiesfromtext`: CORS support
- `getSignificantCities` — `GET /cities/significant`: Search significant cities from lat/long or countrycode
- `OPTIONS /cities/significant`: CORS support
- `getContinents` — `GET /continents`: Search all continents or one specific continent
- `OPTIONS /continents`: CORS support
- `getCountries` — `GET /countries`: Search all countries or one specific country
- `OPTIONS /countries`: CORS support
- `getDistance` — `GET /distance`: Calculate distance between lats/longs
- `OPTIONS /distance`: CORS support
- `getElevation` — `GET /elevation`: Search elevation informations from lat/long
- `OPTIONS /elevation`: CORS support
- `getPing` — `GET /pong`: Returns a ping.
- `getSun` — `GET /sun_positions`: Search position of sun from lat/long and date
- `OPTIONS /sun_positions`: CORS support
- `getTimezone` — `GET /timezone`: Search timezone and time informations from lat/long
- `OPTIONS /timezone`: CORS support

## Verify

Run `bun test` inside `packages/apisguru-apis-mon-voyage-pas-cher.com-0.0.1-swagger/`.
