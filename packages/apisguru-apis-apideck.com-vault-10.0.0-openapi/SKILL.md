---
name: apisguru-apis-apideck-com-vault-10-0-0-openapi
description: Call the Vault API API (version 10.0.0, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apideck.com-vault-10.0.0-openapi. Use when a task mentions Vault API or operations such as connectionsAuthorize, connectionsCallback, connectionsAll.
---

# Vault API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Vault API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apideck.com-vault-10.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apideck.com-vault-10.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://unify.apideck.com`.
4. Authentication: API key (`apiKey`), API key (`applicationId`).

## Operations (25 of 27 shown)

- `connectionsAuthorize` — `GET /vault/authorize/{service_id}/{application_id}`: Authorize
- `connectionsCallback` — `GET /vault/callback`: Callback
- `connectionsAll` — `GET /vault/connections`: Get all connections
- `connectionsOne` — `GET /vault/connections/{unified_api}/{service_id}`: Get connection
- `connectionsAdd` — `POST /vault/connections/{unified_api}/{service_id}`: Create connection
- `connectionsDelete` — `DELETE /vault/connections/{unified_api}/{service_id}`: Deletes a connection
- `connectionsUpdate` — `PATCH /vault/connections/{unified_api}/{service_id}`: Update connection
- `connectionsImport` — `POST /vault/connections/{unified_api}/{service_id}/import`: Import connection
- `connectionsToken` — `POST /vault/connections/{unified_api}/{service_id}/token`: Get Access Token
- `connectionSettingsAll` — `GET /vault/connections/{unified_api}/{service_id}/{resource}/config`: Get resource settings
- `connectionSettingsUpdate` — `PATCH /vault/connections/{unified_api}/{service_id}/{resource}/config`: Update settings
- `customFieldsAll` — `GET /vault/connections/{unified_api}/{service_id}/{resource}/custom-fields`: Get resource custom fields
- `connectionsExample` — `GET /vault/connections/{unified_api}/{service_id}/{resource}/example`: Get resource example
- `connectionsSchema` — `GET /vault/connections/{unified_api}/{service_id}/{resource}/schema`: Get resource schema
- `consumersAll` — `GET /vault/consumers`: Get all consumers
- `consumersAdd` — `POST /vault/consumers`: Create consumer
- `consumersOne` — `GET /vault/consumers/{consumer_id}`: Get consumer
- `consumersDelete` — `DELETE /vault/consumers/{consumer_id}`: Delete consumer
- `consumersUpdate` — `PATCH /vault/consumers/{consumer_id}`: Update consumer
- `consumerRequestCountsAll` — `GET /vault/consumers/{consumer_id}/stats`: Consumer request counts
- `customMappingsOne` — `GET /vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}`: Get custom mapping
- `customMappingsAdd` — `POST /vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}`: Create custom mapping
- `customMappingsDelete` — `DELETE /vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}`: Deletes a custom mapping
- `customMappingsUpdate` — `PATCH /vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}`: Update custom mapping
- `logsAll` — `GET /vault/logs`: Get all consumer request logs

## Verify

Run `bun test` inside `packages/apisguru-apis-apideck.com-vault-10.0.0-openapi/`.
