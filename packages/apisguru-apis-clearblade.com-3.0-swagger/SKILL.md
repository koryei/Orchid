---
name: apisguru-apis-clearblade-com-3-0-swagger
description: Call the ClearBlade API API (version 3.0, 220 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-clearblade.com-3.0-swagger. Use when a task mentions ClearBlade API or operations such as DevGetAssets, DevGetCollections, GetSystems.
---

# ClearBlade API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ClearBlade API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-clearblade.com-3.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-clearblade.com-3.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://platform.clearblade.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 220 shown)

- `DevGetAssets` — `GET /admin/allapps`: DEVELOPER - Get platform assets
- `DevGetCollections` — `GET /admin/allcollections`: DEVELOPER - Get collections
- `GetSystems` — `GET /admin/allsystems`: DEVELOPER - Get systems
- `GetAudit` — `GET /admin/audit`: AUDIT - Get Audit Info
- `GetCounts` — `GET /admin/audit/count`: Audit - Get counts
- `GetAuditDev` — `GET /admin/audit/{systemKey}`: AUDIT - Get Audit Info
- `GetCountsDev` — `GET /admin/audit/{systemKey}/count`: AUDIT - Get counts
- `AuthDev` — `POST /admin/auth`: DEVELOPER - Authenticate dev
- `VerifyAuth` — `POST /admin/checkauth`: DEVELOPER - Verifies access to the system
- `DevUpdateCollection` — `PUT /admin/collectionmanagement`: DEVELOPER - Update collection
- `DevCreateCollection` — `POST /admin/collectionmanagement`: DEVELOPER - Create collection
- `DevDeleteCollection` — `DELETE /admin/collectionmanagement`: DEVELOPER - Delete collection
- `GetAdminDevCount` — `GET /admin/count/developers`: ADMIN - Get number of admin developers
- `GetSystemCount` — `GET /admin/count/systems`: ADMIN - Get number of systems available
- `GetDatabaseStatus` — `GET /admin/database/status`: DATABASES - Retrieves all internal and external database statuses
- `AdminOwnerChange` — `PUT /admin/developers/{systemKey}`: ADMIN - Add/Remove/Change owner
- `CreateRotatingKeys` — `POST /admin/devices/keys/{systemKey}/{deviceName}`: DEVICE -Creates rotating keys for a device.
- `DeleteDeviceKeys` — `DELETE /admin/devices/keys/{systemKey}/{deviceName}`: DEVELOPER - Delete rotating keys for a device
- `GetSystemDevices` — `GET /admin/devices/{systemKey}`: DEVELOPER - Get devices with or without a query
- `UpdateDevicesAdmin` — `PUT /admin/devices/{systemKey}`: DEVELOPER - Update devices using a query
- `DeleteDevicesAdmin` — `DELETE /admin/devices/{systemKey}`: DEVELOPER - Delete devices using a query
- `GetSystemDevice` — `GET /admin/devices/{systemKey}/{name}`: DEVELOPER - Get device
- `UpdateSystemDevice` — `PUT /admin/devices/{systemKey}/{name}`: DEVELOPER - Update device
- `CreateSystemDevice` — `POST /admin/devices/{systemKey}/{name}`: DEVELOPER - Create device
- `DeleteSystemDevice` — `DELETE /admin/devices/{systemKey}/{name}`: DEVELOPER - Delete device

## Verify

Run `bun test` inside `packages/apisguru-apis-clearblade.com-3.0-swagger/`.
