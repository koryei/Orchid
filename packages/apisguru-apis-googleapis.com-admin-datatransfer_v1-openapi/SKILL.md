---
name: apisguru-apis-googleapis-com-admin-datatransfer-v1-openapi
description: Call the Admin SDK API API (version datatransferv1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-admin-datatransferv1-openapi. Use when a task mentions Admin SDK API or operations such as datatransfer.applications.list, datatransfer.applications.get, datatransfer.transfers.list.
---

# Admin SDK API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Admin SDK API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-admin-datatransfer_v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-admin-datatransfer_v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://admin.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (5)

- `datatransfer.applications.list` — `GET /admin/datatransfer/v1/applications`: Lists the applications available for data transfer for a customer.
- `datatransfer.applications.get` — `GET /admin/datatransfer/v1/applications/{applicationId}`: Retrieves information about an application for the given application ID.
- `datatransfer.transfers.list` — `GET /admin/datatransfer/v1/transfers`: Lists the transfers for a customer by source user, destination user, or status.
- `datatransfer.transfers.insert` — `POST /admin/datatransfer/v1/transfers`: Inserts a data transfer request.
- `datatransfer.transfers.get` — `GET /admin/datatransfer/v1/transfers/{dataTransferId}`: Retrieves a data transfer request by its resource ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-admin-datatransfer_v1-openapi/`.
