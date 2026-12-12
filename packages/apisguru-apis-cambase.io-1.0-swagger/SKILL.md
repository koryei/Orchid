---
name: apisguru-apis-cambase-io-1-0-swagger
description: Call the Cambase.io API (version 1.0, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-cambase.io-1.0-swagger. Use when a task mentions Cambase.io or operations such as Api::V1::Modelsindex, Api::V1::Modelscreate, Api::V1::Modelssearch.
---

# Cambase.io

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cambase.io API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-cambase.io-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-cambase.io-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.cambase.io`.
4. Authentication: none declared in the OpenAPI document.

## Operations (17)

- `Api::V1::Modelsindex` — `GET /api/v1/models.json`: Fetches all Models
- `Api::V1::Modelscreate` — `POST /api/v1/models.json`: Creates a new Model
- `Api::V1::Modelssearch` — `GET /api/v1/models/search.json`: Searches all Models
- `Api::V1::Modelsshow` — `GET /api/v1/models/{id}.json`: Fetches a single Model
- `PUT /api/v1/models/{id}.json`: Updates an existing Model
- `PATCH /api/v1/models/{id}.json`: Updates an existing Model
- `Api::V1::Recordersindex` — `GET /api/v1/recorders.json`: Fetches all Recorders
- `Api::V1::Recorderscreate` — `POST /api/v1/recorders.json`: Creates a new Recorder
- `Api::V1::Recorderssearch` — `GET /api/v1/recorders/search.json`: Searches all Recorders
- `Api::V1::Recordersshow` — `GET /api/v1/recorders/{id}.json`: Fetches a single Recorder
- `PUT /api/v1/recorders/{id}.json`: Updates an existing Recorder
- `PATCH /api/v1/recorders/{id}.json`: Updates an existing Recorder
- `Api::V1::Vendorsindex` — `GET /api/v1/vendors.json`: Fetches all Vendors
- `Api::V1::Vendorscreate` — `POST /api/v1/vendors.json`: Creates a new Vendor
- `Api::V1::Vendorsshow` — `GET /api/v1/vendors/{id}.json`: Fetches a single Vendor
- `PUT /api/v1/vendors/{id}.json`: Updates an existing Vendor
- `PATCH /api/v1/vendors/{id}.json`: Updates an existing Vendor

## Verify

Run `bun test` inside `packages/apisguru-apis-cambase.io-1.0-swagger/`.
