---
name: apisguru-apis-amazonaws-com-iot-roborunner-2018-05-10-openapi
description: Call the AWS IoT RoboRunner API (version 2018-05-10, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iot-roborunner-2018-05-10-openapi. Use when a task mentions AWS IoT RoboRunner or operations such as CreateDestination, CreateSite, CreateWorker.
---

# AWS IoT RoboRunner

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT RoboRunner API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iot-roborunner-2018-05-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iot-roborunner-2018-05-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://iotroborunner.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (20)

- `CreateDestination` — `POST /createDestination`: Grants permission to create a destination
- `CreateSite` — `POST /createSite`: Grants permission to create a site
- `CreateWorker` — `POST /createWorker`: Grants permission to create a worker
- `CreateWorkerFleet` — `POST /createWorkerFleet`: Grants permission to create a worker fleet
- `DeleteDestination` — `POST /deleteDestination`: Grants permission to delete a destination
- `DeleteSite` — `POST /deleteSite`: Grants permission to delete a site
- `DeleteWorker` — `POST /deleteWorker`: Grants permission to delete a worker
- `DeleteWorkerFleet` — `POST /deleteWorkerFleet`: Grants permission to delete a worker fleet
- `GetDestination` — `GET /getDestination#id`: Grants permission to get a destination
- `GetSite` — `GET /getSite#id`: Grants permission to get a site
- `GetWorker` — `GET /getWorker#id`: Grants permission to get a worker
- `GetWorkerFleet` — `GET /getWorkerFleet#id`: Grants permission to get a worker fleet
- `ListDestinations` — `GET /listDestinations#site`: Grants permission to list destinations
- `ListSites` — `GET /listSites`: Grants permission to list sites
- `ListWorkerFleets` — `GET /listWorkerFleets#site`: Grants permission to list worker fleets
- `ListWorkers` — `GET /listWorkers#site`: Grants permission to list workers
- `UpdateDestination` — `POST /updateDestination`: Grants permission to update a destination
- `UpdateSite` — `POST /updateSite`: Grants permission to update a site
- `UpdateWorker` — `POST /updateWorker`: Grants permission to update a worker
- `UpdateWorkerFleet` — `POST /updateWorkerFleet`: Grants permission to update a worker fleet

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iot-roborunner-2018-05-10-openapi/`.
