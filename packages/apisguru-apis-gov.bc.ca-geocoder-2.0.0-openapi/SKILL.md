---
name: apisguru-apis-gov-bc-ca-geocoder-2-0-0-openapi
description: Call the Geocoder REST API API (version 2.0.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-gov.bc.ca-geocoder-2.0.0-openapi. Use when a task mentions Geocoder REST API or operations such as GET /addresses.{outputFormat}, GET /intersections/near.{outputFormat}, GET /intersections/nearest.{outputFormat}.
---

# Geocoder REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Geocoder REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-gov.bc.ca-geocoder-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-gov.bc.ca-geocoder-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://geocoder.api.gov.bc.ca/`.
4. Authentication: API key (`apikey`).

## Operations (16)

- `GET /addresses.{outputFormat}`: Geocode an address
- `GET /intersections/near.{outputFormat}`: Find intersections near to a geographic point
- `GET /intersections/nearest.{outputFormat}`: Find nearest intersection to a geographic point
- `GET /intersections/within.{outputFormat}`: Find intersections in a geographic area
- `GET /intersections/{intersectionID}.{outputFormat}`: Get an intersection by its unique ID
- `GET /occupants/addresses.{outputFormat}`: Geocode an address and identify site occupants
- `GET /occupants/near.{outputFormat}`: Find occupants of sites near to a geographic point
- `GET /occupants/nearest.{outputFormat}`: Find occupants of the site nearest to a geographic point
- `GET /occupants/within.{outputFormat}`: Find occupants of sites in a geographic area
- `GET /occupants/{occupantID}.{outputFormat}`: Get an occupant (of a site) by its unique ID
- `GET /parcels/pids/{siteID}.{outputFormat}`: Get a comma-separated string of all pids for a given site
- `GET /sites/near.{outputFormat}`: Find sites near to a geographic point
- `GET /sites/nearest.{outputFormat}`: Find the site nearest to a geographic point
- `GET /sites/within.{outputFormat}`: Find sites in a geographic area
- `GET /sites/{siteID}.{outputFormat}`: Get a site by its unique ID
- `GET /sites/{siteID}/subsites.{outputFormat}`: Represents all subsites of a given site

## Verify

Run `bun test` inside `packages/apisguru-apis-gov.bc.ca-geocoder-2.0.0-openapi/`.
