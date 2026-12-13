---
name: apisguru-apis-googleapis-com-proximitybeacon-v1beta1-openapi
description: Call the Proximity Beacon API API (version v1beta1, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-proximitybeacon-v1beta1-openapi. Use when a task mentions Proximity Beacon API or operations such as proximitybeacon.beaconinfo.getforobserved, proximitybeacon.beacons.list, proximitybeacon.beacons.register.
---

# Proximity Beacon API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Proximity Beacon API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-proximitybeacon-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-proximitybeacon-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://proximitybeacon.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (17)

- `proximitybeacon.beaconinfo.getforobserved` — `POST /v1beta1/beaconinfo:getforobserved`: Given one or more beacon observations, returns any beacon information and attachments accessible…
- `proximitybeacon.beacons.list` — `GET /v1beta1/beacons`: Searches the beacon registry for beacons that match the given search criteria.
- `proximitybeacon.beacons.register` — `POST /v1beta1/beacons:register`: Registers a previously unregistered beacon given its advertisedId.
- `proximitybeacon.getEidparams` — `GET /v1beta1/eidparams`: Gets the Proximity Beacon API's current public key and associated parameters used to initiate the…
- `proximitybeacon.namespaces.list` — `GET /v1beta1/namespaces`: Lists all attachment namespaces owned by your Google Developers Console project.
- `proximitybeacon.beacons.attachments.delete` — `DELETE /v1beta1/{attachmentName}`: Deletes the specified attachment for the given beacon.
- `proximitybeacon.beacons.get` — `GET /v1beta1/{beaconName}`: Returns detailed information about the specified beacon.
- `proximitybeacon.beacons.update` — `PUT /v1beta1/{beaconName}`: Updates the information about the specified beacon.
- `proximitybeacon.beacons.delete` — `DELETE /v1beta1/{beaconName}`: Deletes the specified beacon including all diagnostics data for the beacon as well as any…
- `proximitybeacon.beacons.attachments.list` — `GET /v1beta1/{beaconName}/attachments`: Returns the attachments for the specified beacon that match the specified namespaced-type pattern.
- `proximitybeacon.beacons.attachments.create` — `POST /v1beta1/{beaconName}/attachments`: Associates the given data with the specified beacon.
- `proximitybeacon.beacons.attachments.batchDelete` — `POST /v1beta1/{beaconName}/attachments:batchDelete`: Deletes multiple attachments on a given beacon.
- `proximitybeacon.beacons.diagnostics.list` — `GET /v1beta1/{beaconName}/diagnostics`: List the diagnostics for a single beacon.
- `proximitybeacon.beacons.activate` — `POST /v1beta1/{beaconName}:activate`: Activates a beacon.
- `proximitybeacon.beacons.deactivate` — `POST /v1beta1/{beaconName}:deactivate`: Deactivates a beacon.
- `proximitybeacon.beacons.decommission` — `POST /v1beta1/{beaconName}:decommission`: Decommissions the specified beacon in the service.
- `proximitybeacon.namespaces.update` — `PUT /v1beta1/{namespaceName}`: Updates the information about the specified namespace.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-proximitybeacon-v1beta1-openapi/`.
