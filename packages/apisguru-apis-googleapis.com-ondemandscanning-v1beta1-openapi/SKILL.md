---
name: apisguru-apis-googleapis-com-ondemandscanning-v1beta1-openapi
description: Call the On-Demand Scanning API API (version v1beta1, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-ondemandscanning-v1beta1-openapi. Use when a task mentions On-Demand Scanning API or operations such as ondemandscanning.projects.locations.operations.get, ondemandscanning.projects.locations.operations.delete, ondemandscanning.projects.locations.operations.list.
---

# On-Demand Scanning API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the On-Demand Scanning API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-ondemandscanning-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-ondemandscanning-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ondemandscanning.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (7)

- `ondemandscanning.projects.locations.operations.get` — `GET /v1beta1/{name}`: Gets the latest state of a long-running operation.
- `ondemandscanning.projects.locations.operations.delete` — `DELETE /v1beta1/{name}`: Deletes a long-running operation.
- `ondemandscanning.projects.locations.operations.list` — `GET /v1beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `ondemandscanning.projects.locations.operations.cancel` — `POST /v1beta1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `ondemandscanning.projects.locations.operations.wait` — `POST /v1beta1/{name}:wait`: Waits until the specified long-running operation is done or reaches at most a specified timeout…
- `ondemandscanning.projects.locations.scans.analyzePackages` — `POST /v1beta1/{parent}/scans:analyzePackages`: Initiates an analysis of the provided packages.
- `ondemandscanning.projects.locations.scans.vulnerabilities.list` — `GET /v1beta1/{parent}/vulnerabilities`: Lists vulnerabilities resulting from a successfully completed scan.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-ondemandscanning-v1beta1-openapi/`.
