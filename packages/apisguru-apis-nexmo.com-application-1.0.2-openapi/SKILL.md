---
name: apisguru-apis-nexmo-com-application-1-0-2-openapi
description: Call the Nexmo Application API API (version 1.0.2, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-application-1.0.2-openapi. Use when a task mentions Nexmo Application API or operations such as retrieveApplications, createApplication, retrieveApplication.
---

# Nexmo Application API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Nexmo Application API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-application-1.0.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-application-1.0.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nexmo.com/v1/applications`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `retrieveApplications` — `GET /`: Retrieve all Applications
- `createApplication` — `POST /`: Create Application
- `retrieveApplication` — `GET /{app_id}`: Retrieve Application
- `updateApplication` — `PUT /{app_id}`: Update Application
- `deleteApplication` — `DELETE /{app_id}`: Destroy Application

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-application-1.0.2-openapi/`.
