---
name: apisguru-apis-miataru-com-1-0-0-swagger
description: Call the Miataru API (version 1.0.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-miataru.com-1.0.0-swagger. Use when a task mentions Miataru or operations such as getLocation, getLocationGeoJSON, getLocationHistory.
---

# Miataru

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Miataru API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-miataru.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-miataru.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://service.miataru.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `getLocation` — `POST /GetLocation`: To retrieve a specific devices latest known location the /GetLocation method is used.
- `getLocationGeoJSON` — `GET /GetLocationGeoJSON/{deviceID}`: Retrieves a devices Location in GeoJSON format.
- `getLocationHistory` — `POST /GetLocationHistory`: Location History is stored on the server only if the client told the server to do so using the…
- `getVisitorHistory` — `POST /GetVisitorHistory`: Visitor History is stored on the server with every request to the location or location history…
- `updateLocation` — `POST /UpdateLocation`: This method is used to update the location of a device.

## Verify

Run `bun test` inside `packages/apisguru-apis-miataru.com-1.0.0-swagger/`.
