---
name: apisguru-apis-truora-com-1-0-0-openapi
description: Call the Checks API API (version 1.0.0, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-truora.com-1.0.0-openapi. Use when a task mentions Checks API or operations such as reportBehavior, listChecks, createCheck.
---

# Checks API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Checks API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-truora.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-truora.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.truora.com`.
4. Authentication: API key (`api-key`).

## Operations (25)

- `reportBehavior` — `POST /v1/behavior`: Report Behavior
- `listChecks` — `GET /v1/checks`: List Checks
- `createCheck` — `POST /v1/checks`: Create a background check
- `GetHealthDashboard` — `GET /v1/checks/health`: Get Health Dashboard
- `getCheck` — `GET /v1/checks/{check_id}`: Get Background Check
- `listCheckDetails` — `GET /v1/checks/{check_id}/details`: List Check Details
- `getPDF` — `GET /v1/checks/{check_id}/pdf`: Get PDF
- `CreatePDF` — `POST /v1/checks/{check_id}/pdf`: Create PDF
- `listScoreConfigs` — `GET /v1/config`: List Score Configurations
- `UpdateCustomType` — `PUT /v1/config`: Update Custom Type
- `createScoreConfig` — `POST /v1/config`: Create Score Configurations
- `DeleteCustomType` — `DELETE /v1/config`: Delete Custom Type
- `ListContinuousChecks` — `GET /v1/continuous-checks`: Lists all continuous checks
- `createContinuousCheck` — `POST /v1/continuous-checks`: Creates a continuous check that will run background checks recurrently according to the frequency…
- `GetContinuousCheck` — `GET /v1/continuous-checks/{continuous_check_id}`: Lists history associated with a Check.
- `UpdateContinuousCheck` — `PUT /v1/continuous-checks/{continuous_check_id}`: Updates a continuous check
- `GET /v1/continuous-checks/{continuous_check_id}/history`: Lists background check logs.
- `listHook` — `GET /v1/hooks`: Lists all hooks
- `createHook` — `POST /v1/hooks`: Creates a hook subscription
- `updateHook` — `PUT /v1/hooks/{hook_id}`: Updates hook
- `deletHook` — `DELETE /v1/hooks/{hook_id}`: Deletes hook
- `listReports` — `GET /v1/reports`: List Reports
- `createReport` — `POST /v1/reports`: Create Report
- `getReport` — `GET /v1/reports/{report_id}`: Get Report
- `batchUpload` — `POST /v1/reports/{report_id}/upload`: Batch Upload

## Verify

Run `bun test` inside `packages/apisguru-apis-truora.com-1.0.0-openapi/`.
