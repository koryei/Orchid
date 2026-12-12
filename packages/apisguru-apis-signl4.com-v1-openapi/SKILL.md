---
name: apisguru-apis-signl4-com-v1-openapi
description: Call the SIGNL4 API API (version v1, 101 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-signl4.com-v1-openapi. Use when a task mentions SIGNL4 API or operations such as POST /alerts, POST /alerts/acknowledgeAll, POST /alerts/acknowledgeMultiple.
---

# SIGNL4 API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SIGNL4 API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-signl4.com-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-signl4.com-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://connect.signl4.com/api`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (25 of 101 shown)

- `POST /alerts`: Trigger Alert
- `POST /alerts/acknowledgeAll`: Confirms all visible alerts
- `POST /alerts/acknowledgeMultiple`: Acknowlegde multiple alerts
- `POST /alerts/closeAll`: Close all acknowledged alerts.
- `POST /alerts/closeMultiple`: Close multiple alerts
- `POST /alerts/paged`: Gets alerts paged
- `GET /alerts/report`: Get Alert Report
- `POST /alerts/undoAcknowledgeMultiple`: Queue undo of multiple acknowledgments.
- `POST /alerts/undoCloseMultiple`: Withdraw closure of multiple alerts
- `GET /alerts/{alertId}`: Get Alert
- `POST /alerts/{alertId}/acknowledge`: Acknowledge an alert
- `POST /alerts/{alertId}/annotate`: Annotate Alert
- `GET /alerts/{alertId}/annotations`: Get annotations of an alert
- `GET /alerts/{alertId}/attachments`: Get attachments of an alert
- `GET /alerts/{alertId}/attachments/{attachmentId}`: Gets a specified attachment of a specified alert.
- `POST /alerts/{alertId}/close`: Close an alert
- `GET /alerts/{alertId}/notifications`: Get alert notifications
- `GET /alerts/{alertId}/overview`: Get an overview alert.
- `POST /alerts/{alertId}/undoAcknowledge`: Undo the acknowledgement of an alert.
- `POST /alerts/{alertId}/undoClose`: Undo the closure of an alert.
- `GET /categories/images`: Gets the names of all alert category images. You can get the image by going to…
- `GET /categories/{teamId}`: Get all categories
- `POST /categories/{teamId}`: Create a new category
- `GET /categories/{teamId}/metrics`: Get metrics for all categories
- `GET /categories/{teamId}/{categoryId}`: Get a specific category

## Verify

Run `bun test` inside `packages/apisguru-apis-signl4.com-v1-openapi/`.
