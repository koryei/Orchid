---
name: apisguru-apis-openaq-local-2-0-0-openapi
description: Call the OpenAQ API (version 2.0.0, 36 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openaq.local-2.0.0-openapi. Use when a task mentions OpenAQ or operations such as favicofaviconicoget, pongpingget, citiesgetv1v1citiesget.
---

# OpenAQ

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OpenAQ API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openaq.local-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openaq.local-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://openaq.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 36 shown)

- `favicofaviconicoget` — `GET /favicon.ico`: Favico
- `pongpingget` — `GET /ping`: Pong
- `citiesgetv1v1citiesget` — `GET /v1/cities`: Provides a simple listing of cities within the platform
- `countriesgetv1v1countriesget` — `GET /v1/countries`: Countries Getv1
- `countriesgetv1countriescountryidget` — `GET /v1/countries/{country_id}`: Countries Get
- `latestv1getv1latestget` — `GET /v1/latest`: Latest V1 Get
- `latestv1getv1latestlocationidget` — `GET /v1/latest/{location_id}`: Latest V1 Get
- `locationsv1getv1locationsget` — `GET /v1/locations`: Locationsv1 Get
- `locationsv1getv1locationslocationidget` — `GET /v1/locations/{location_id}`: Locationsv1 Get
- `measurementsgetv1v1measurementsget` — `GET /v1/measurements`: Measurements Get V1
- `parametersgetv1v1parametersget` — `GET /v1/parameters`: Parameters Getv1
- `sourcesv1getv1sourcesget` — `GET /v1/sources`: Sources V1 Get
- `averagesv2getv2averagesget` — `GET /v2/averages`: Averages V2 Get
- `citiesgetv2citiesget` — `GET /v2/cities`: Provides a simple listing of cities within the platform
- `countriesgetv2countriesget` — `GET /v2/countries`: Countries Get
- `countriesgetv2countriescountryidget` — `GET /v2/countries/{country_id}`: Countries Get
- `latestgetv2latestget` — `GET /v2/latest`: Latest Get
- `latestgetv2latestlocationidget` — `GET /v2/latest/{location_id}`: Latest Get
- `locationsgetv2locationsget` — `GET /v2/locations`: Locations Get
- `mobilegentilejsonv2locationstilesmobilegeneralizedtilesjsonget` — `GET /v2/locations/tiles/mobile-generalized/tiles.json`: Mobilegentilejson
- `getmobilegentilev2locationstilesmobilegeneralizedzxypbfget` — `GET /v2/locations/tiles/mobile-generalized/{z}/{x}/{y}.pbf`: Get Mobilegentile
- `mobiletilejsonv2locationstilesmobiletilesjsonget` — `GET /v2/locations/tiles/mobile/tiles.json`: Mobiletilejson
- `getmobiletilev2locationstilesmobilezxypbfget` — `GET /v2/locations/tiles/mobile/{z}/{x}/{y}.pbf`: Get Mobiletile
- `tilejsonv2locationstilestilesjsonget` — `GET /v2/locations/tiles/tiles.json`: Tilejson
- `demov2locationstilesviewerget` — `GET /v2/locations/tiles/viewer`: Demo

## Verify

Run `bun test` inside `packages/apisguru-apis-openaq.local-2.0.0-openapi/`.
