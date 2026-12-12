---
name: apisguru-apis-ably-net-control-v1-openapi
description: Call the API V1 API (version v1, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ably.net-control-v1-openapi. Use when a task mentions API V1 or operations such as GET /accounts/{accountid}/apps, POST /accounts/{accountid}/apps, GET /apps/{appid}/keys.
---

# API V1

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API V1 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ably.net-control-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ably.net-control-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://control.ably.net/v1`.
4. Authentication: HTTP Bearer (`bearerauth`).

## Operations (22)

- `GET /accounts/{account_id}/apps`: Lists account apps
- `POST /accounts/{account_id}/apps`: Creates an app
- `GET /apps/{app_id}/keys`: Lists app keys
- `POST /apps/{app_id}/keys`: Creates a key
- `PATCH /apps/{app_id}/keys/{key_id}`: Updates a key
- `POST /apps/{app_id}/keys/{key_id}/revoke`: Revokes a key
- `GET /apps/{app_id}/namespaces`: Lists namespaces
- `POST /apps/{app_id}/namespaces`: Creates a namespace
- `DELETE /apps/{app_id}/namespaces/{namespace_id}`: Deletes a namespace
- `PATCH /apps/{app_id}/namespaces/{namespace_id}`: Updates a namespace
- `GET /apps/{app_id}/queues`: Lists queues
- `POST /apps/{app_id}/queues`: Creates a queue
- `DELETE /apps/{app_id}/queues/{queue_id}`: Deletes a queue
- `GET /apps/{app_id}/rules`: Lists Integration rules
- `POST /apps/{app_id}/rules`: Creates a Integration Rule
- `GET /apps/{app_id}/rules/{rule_id}`: Gets a Integration Rule by ID
- `DELETE /apps/{app_id}/rules/{rule_id}`: Deletes a Integration Rule
- `PATCH /apps/{app_id}/rules/{rule_id}`: Updates a Integration Rule
- `DELETE /apps/{id}`: Deletes an app
- `PATCH /apps/{id}`: Updates an app
- `POST /apps/{id}/pkcs12`: Updates app's APNS info from a .p12 file
- `GET /me`: Get token details

## Verify

Run `bun test` inside `packages/apisguru-apis-ably.net-control-v1-openapi/`.
