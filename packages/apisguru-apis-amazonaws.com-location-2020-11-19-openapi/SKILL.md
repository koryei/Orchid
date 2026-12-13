---
name: apisguru-apis-amazonaws-com-location-2020-11-19-openapi
description: Call the Amazon Location Service API (version 2020-11-19, 58 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-location-2020-11-19-openapi. Use when a task mentions Amazon Location Service or operations such as AssociateTrackerConsumer, BatchDeleteDevicePositionHistory, BatchDeleteGeofence.
---

# Amazon Location Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Location Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-location-2020-11-19-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-location-2020-11-19-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://geo.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 58 shown)

- `AssociateTrackerConsumer` — `POST /tracking/v0/trackers/{TrackerName}/consumers`: Creates an association between a geofence collection and a tracker resource.
- `BatchDeleteDevicePositionHistory` — `POST /tracking/v0/trackers/{TrackerName}/delete-positions`: Deletes the position history of one or more devices from a tracker resource.
- `BatchDeleteGeofence` — `POST /geofencing/v0/collections/{CollectionName}/delete-geofences`: Deletes a batch of geofences from a geofence collection.
- `BatchEvaluateGeofences` — `POST /geofencing/v0/collections/{CollectionName}/positions`: Evaluates device positions against the geofence geometries from a given geofence collection.
- `BatchGetDevicePosition` — `POST /tracking/v0/trackers/{TrackerName}/get-positions`: Lists the latest device positions for requested devices.
- `BatchPutGeofence` — `POST /geofencing/v0/collections/{CollectionName}/put-geofences`: A batch request for storing geofence geometries into a given geofence collection, or updates the…
- `BatchUpdateDevicePosition` — `POST /tracking/v0/trackers/{TrackerName}/positions`: Uploads position update data for one or more devices to a tracker resource (up to 10 devices per…
- `CalculateRoute` — `POST /routes/v0/calculators/{CalculatorName}/calculate/route`: Calculates a route given the following required parameters: DeparturePosition and…
- `CalculateRouteMatrix` — `POST /routes/v0/calculators/{CalculatorName}/calculate/route-matrix`: Calculates a route matrix given the following required parameters: DeparturePositions and…
- `CreateGeofenceCollection` — `POST /geofencing/v0/collections`: Creates a geofence collection, which manages and stores geofences.
- `CreateKey` — `POST /metadata/v0/keys`: Creates an API key resource in your Amazon Web Services account, which lets you grant actions for…
- `CreateMap` — `POST /maps/v0/maps`: Creates a map resource in your Amazon Web Services account, which provides map tiles of different…
- `CreatePlaceIndex` — `POST /places/v0/indexes`: Creates a place index resource in your Amazon Web Services account.
- `CreateRouteCalculator` — `POST /routes/v0/calculators`: Creates a route calculator resource in your Amazon Web Services account.
- `CreateTracker` — `POST /tracking/v0/trackers`: Creates a tracker resource in your Amazon Web Services account, which lets you retrieve current…
- `DescribeGeofenceCollection` — `GET /geofencing/v0/collections/{CollectionName}`: Retrieves the geofence collection details.
- `DeleteGeofenceCollection` — `DELETE /geofencing/v0/collections/{CollectionName}`: Deletes a geofence collection from your Amazon Web Services account.
- `UpdateGeofenceCollection` — `PATCH /geofencing/v0/collections/{CollectionName}`: Updates the specified properties of a given geofence collection.
- `DescribeKey` — `GET /metadata/v0/keys/{KeyName}`: Retrieves the API key resource details.
- `DeleteKey` — `DELETE /metadata/v0/keys/{KeyName}`: Deletes the specified API key.
- `UpdateKey` — `PATCH /metadata/v0/keys/{KeyName}`: Updates the specified properties of a given API key resource.
- `DescribeMap` — `GET /maps/v0/maps/{MapName}`: Retrieves the map resource details.
- `DeleteMap` — `DELETE /maps/v0/maps/{MapName}`: Deletes a map resource from your Amazon Web Services account.
- `UpdateMap` — `PATCH /maps/v0/maps/{MapName}`: Updates the specified properties of a given map resource.
- `DescribePlaceIndex` — `GET /places/v0/indexes/{IndexName}`: Retrieves the place index resource details.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-location-2020-11-19-openapi/`.
