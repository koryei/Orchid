---
name: apisguru-apis-googleapis-com-alertcenter-v1beta1-openapi
description: Call the Google Workspace Alert Center API API (version v1beta1, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-alertcenter-v1beta1-openapi. Use when a task mentions Google Workspace Alert Center API or operations such as alertcenter.alerts.list, alertcenter.alerts.get, alertcenter.alerts.delete.
---

# Google Workspace Alert Center API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Workspace Alert Center API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-alertcenter-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-alertcenter-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://alertcenter.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (11)

- `alertcenter.alerts.list` — `GET /v1beta1/alerts`: Lists the alerts.
- `alertcenter.alerts.get` — `GET /v1beta1/alerts/{alertId}`: Gets the specified alert.
- `alertcenter.alerts.delete` — `DELETE /v1beta1/alerts/{alertId}`: Marks the specified alert for deletion.
- `alertcenter.alerts.feedback.list` — `GET /v1beta1/alerts/{alertId}/feedback`: Lists all the feedback for an alert.
- `alertcenter.alerts.feedback.create` — `POST /v1beta1/alerts/{alertId}/feedback`: Creates new feedback for an alert.
- `alertcenter.alerts.getMetadata` — `GET /v1beta1/alerts/{alertId}/metadata`: Returns the metadata of an alert.
- `alertcenter.alerts.undelete` — `POST /v1beta1/alerts/{alertId}:undelete`: Restores, or "undeletes", an alert that was marked for deletion within the past 30 days.
- `alertcenter.alerts.batchDelete` — `POST /v1beta1/alerts:batchDelete`: Performs batch delete operation on alerts.
- `alertcenter.alerts.batchUndelete` — `POST /v1beta1/alerts:batchUndelete`: Performs batch undelete operation on alerts.
- `alertcenter.getSettings` — `GET /v1beta1/settings`: Returns customer-level settings.
- `alertcenter.updateSettings` — `PATCH /v1beta1/settings`: Updates the customer-level settings.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-alertcenter-v1beta1-openapi/`.
