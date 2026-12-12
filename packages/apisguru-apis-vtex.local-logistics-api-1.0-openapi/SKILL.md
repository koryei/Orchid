---
name: apisguru-apis-vtex-local-logistics-api-1-0-openapi
description: Call the Logistics API API (version 1.0, 53 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-logistics-api-1.0-openapi. Use when a task mentions Logistics API or operations such as GET /api/logistics-capacity/resources/carrier@{capacityType}@{shippingPolicyId}/time-frames, GET /api/logistics-capacity/resources/carrier@{capacityType}@{shippingPolicyId}/time-frames/{windowDay}F{windowStartTime}T{windowEndTime}, AddBlockedDeliveryWindows.
---

# Logistics API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Logistics API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-logistics-api-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-logistics-api-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (25 of 53 shown)

- `GET /api/logistics-capacity/resources/carrier@{capacityType}@{shippingPolicyId}/time-frames`: Search capacity reservations in time range
- `GET /api/logistics-capacity/resources/carrier@{capacityType}@{shippingPolicyId}/time-frames/{windowDay}F{windowStartTime}T{windowEndTime}`: Get capacity reservation usage by window
- `AddBlockedDeliveryWindows` — `POST /api/logistics/pvt/configuration/carriers/{carrierId}/adddayofweekblocked`: Add blocked delivery windows
- `RetrieveBlockedDeliveryWindows` — `GET /api/logistics/pvt/configuration/carriers/{carrierId}/getdayofweekblocked`: Retrieve blocked delivery windows
- `RemoveBlockedDeliveryWindows` — `POST /api/logistics/pvt/configuration/carriers/{carrierId}/removedayofweekblocked`: Remove blocked delivery windows
- `AllDocks` — `GET /api/logistics/pvt/configuration/docks`: List all docks
- `Create/UpdateDock` — `POST /api/logistics/pvt/configuration/docks`: Create/update dock
- `DockById` — `GET /api/logistics/pvt/configuration/docks/{dockId}`: List dock by ID
- `Dock` — `DELETE /api/logistics/pvt/configuration/docks/{dockId}`: Delete dock
- `ActivateDock` — `POST /api/logistics/pvt/configuration/docks/{dockId}/activation`: Activate dock
- `DeactivateDock` — `POST /api/logistics/pvt/configuration/docks/{dockId}/deactivation`: Deactivate dock
- `Create/UpdateFreightValues` — `POST /api/logistics/pvt/configuration/freights/{carrierId}/values/update`: Create/update freight values
- `FreightValues` — `GET /api/logistics/pvt/configuration/freights/{carrierId}/{cep}/values`: List freight values
- `PagedPolygons` — `GET /api/logistics/pvt/configuration/geoshape`: List paged polygons
- `CreateUpdatePolygon` — `PUT /api/logistics/pvt/configuration/geoshape`: Create/update polygon
- `PolygonbyId` — `GET /api/logistics/pvt/configuration/geoshape/{polygonName}`: List polygon by ID
- `DeletePolygon` — `DELETE /api/logistics/pvt/configuration/geoshape/{polygonName}`: Delete polygon
- `AllHolidays` — `GET /api/logistics/pvt/configuration/holidays`: List all holidays
- `HolidayById` — `GET /api/logistics/pvt/configuration/holidays/{holidayId}`: List holiday by ID
- `Create/UpdateHoliday` — `PUT /api/logistics/pvt/configuration/holidays/{holidayId}`: Create/update holiday
- `Holiday` — `DELETE /api/logistics/pvt/configuration/holidays/{holidayId}`: Delete holiday
- `ListAllPickupPpoints` — `GET /api/logistics/pvt/configuration/pickuppoints`: List all pickup points
- `Getpaged` — `GET /api/logistics/pvt/configuration/pickuppoints/_search`: List paged Pickup Points
- `GetById` — `GET /api/logistics/pvt/configuration/pickuppoints/{pickupPointId}`: List Pickup Point By ID
- `CreateUpdatePickupPoint` — `PUT /api/logistics/pvt/configuration/pickuppoints/{pickupPointId}`: Create/Update Pickup Point

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-logistics-api-1.0-openapi/`.
