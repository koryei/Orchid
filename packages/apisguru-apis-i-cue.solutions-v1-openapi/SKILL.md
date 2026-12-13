---
name: apisguru-apis-i-cue-solutions-v1-openapi
description: Call the Growth Services API (version v1, 64 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-i-cue.solutions-v1-openapi. Use when a task mentions Growth Services or operations such as GET /administration/entity, PUT /administration/entity, POST /administration/entity.
---

# Growth Services

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Growth Services API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-i-cue.solutions-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-i-cue.solutions-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 64 shown)

- `GET /administration/entity`: Get all organizations
- `PUT /administration/entity`: Pause organization
- `POST /administration/entity`: Create organization
- `DELETE /administration/entity/{id}`: Delete organization
- `POST /administration/file-to-json`: Transform data file to JSON format
- `GET /administration/model`: Get all common Models
- `POST /administration/model`: Register new forecasting model
- `GET /administration/model/{entityId}`: Get Models for Organization
- `POST /administration/model/{entityId}`: Register new forecasting model
- `POST /administration/planning-level/lock`: Lock planning level
- `DELETE /administration/planning-level/{entityId}/{id}`: Delete planning level
- `POST /administration/token`: Issue a token
- `PUT /administration/user`: Update user
- `POST /administration/user`: Create user
- `PUT /administration/user/lock`: Lock user
- `GET /administration/user/{entityId}`: Get all users
- `DELETE /administration/user/{entityId}/{id}`: Delete user
- `POST /forecast`: Forecasts only, for faster results
- `POST /forecast/AI`: Forecast utilizing advanced machine learning models
- `POST /forecast/AI/history-and-forecast`: History and forecast utilizing advanced machine learning models
- `POST /forecast/file-to-forecast`: Forecast from file
- `POST /forecast/forecast-bottom-up`: Bottom up forecasting
- `POST /forecast/forecast-top-down`: Top down forecasting
- `POST /forecast/full-detail`: Full forecast result details, including error, trend seasonality and outlier
- `POST /forecast/history-and-forecast`: History and forecast for fast timeseries view

## Verify

Run `bun test` inside `packages/apisguru-apis-i-cue.solutions-v1-openapi/`.
