---
name: apisguru-apis-amazonaws-com-arc-zonal-shift-2022-10-30-openapi
description: Call the AWS ARC - Zonal Shift API (version 2022-10-30, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-arc-zonal-shift-2022-10-30-openapi. Use when a task mentions AWS ARC - Zonal Shift or operations such as CancelZonalShift, UpdateZonalShift, GetManagedResource.
---

# AWS ARC - Zonal Shift

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS ARC - Zonal Shift API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-arc-zonal-shift-2022-10-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-arc-zonal-shift-2022-10-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://arc-zonal-shift.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (6)

- `CancelZonalShift` — `DELETE /zonalshifts/{zonalShiftId}`: Cancel a zonal shift in Amazon Route 53 Application Recovery Controller that you've started for a…
- `UpdateZonalShift` — `PATCH /zonalshifts/{zonalShiftId}`: Update an active zonal shift in Amazon Route 53 Application Recovery Controller in your AWS account.
- `GetManagedResource` — `GET /managedresources/{resourceIdentifier}`: Get information about a resource that's been registered for zonal shifts with Amazon Route 53…
- `ListManagedResources` — `GET /managedresources`: Lists all the resources in your AWS account in this AWS Region that are managed for zonal shifts…
- `ListZonalShifts` — `GET /zonalshifts`: Lists all the active zonal shifts in Amazon Route 53 Application Recovery Controller in your AWS…
- `StartZonalShift` — `POST /zonalshifts`: You start a zonal shift to temporarily move load balancer traffic away from an Availability Zone…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-arc-zonal-shift-2022-10-30-openapi/`.
