---
name: apisguru-apis-data2crm-com-1-swagger
description: Call the Data2CRM.API API (version 1, 336 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-data2crm.com-1-swagger. Use when a task mentions Data2CRM.API or operations such as createApplicationEntity, getApplicationCountCollection, createAccountEntity.
---

# Data2CRM.API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Data2CRM.API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-data2crm.com-1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-data2crm.com-1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api-2445581398133.apicast.io:443/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 336 shown)

- `createApplicationEntity` — `POST /application`: POST for application
- `getApplicationCountCollection` — `GET /application/count`: COUNT for application
- `createAccountEntity` — `POST /application/entity/account`: POST for account
- `getAccountAggregate` — `GET /application/entity/account/aggregate`: AGGREGATE for account
- `updateAccountEntityBulk` — `PUT /application/entity/account/bulk`: PUT bulk for account
- `createAccountEntityBulk` — `POST /application/entity/account/bulk`: POST bulk for account
- `deleteAccountCollectionBulk` — `DELETE /application/entity/account/bulk`: DELETE bulk for account
- `getAccountCountCollection` — `GET /application/entity/account/count`: COUNT for account
- `getAccountDescribe` — `GET /application/entity/account/describe`: DESCRIBE for account
- `getAccountCollection` — `GET /application/entity/account/list`: GET for account
- `getAccountEntity` — `GET /application/entity/account/{account_id}`: GET for account
- `updateAccountEntity` — `PUT /application/entity/account/{account_id}`: PUT for account
- `deleteAccountEntity` — `DELETE /application/entity/account/{account_id}`: DELETE for account
- `createAttachmentEntity` — `POST /application/entity/attachment`: POST for attachment
- `getAttachmentAggregate` — `GET /application/entity/attachment/aggregate`: AGGREGATE for attachment
- `updateAttachmentEntityBulk` — `PUT /application/entity/attachment/bulk`: PUT bulk for attachment
- `createAttachmentEntityBulk` — `POST /application/entity/attachment/bulk`: POST bulk for attachment
- `deleteAttachmentCollectionBulk` — `DELETE /application/entity/attachment/bulk`: DELETE bulk for attachment
- `getAttachmentCountCollection` — `GET /application/entity/attachment/count`: COUNT for attachment
- `getAttachmentDescribe` — `GET /application/entity/attachment/describe`: DESCRIBE for attachment
- `getAttachmentCollection` — `GET /application/entity/attachment/list`: GET for attachment
- `getAttachmentEntity` — `GET /application/entity/attachment/{attachment_id}`: GET for attachment
- `updateAttachmentEntity` — `PUT /application/entity/attachment/{attachment_id}`: PUT for attachment
- `deleteAttachmentEntity` — `DELETE /application/entity/attachment/{attachment_id}`: DELETE for attachment
- `createCallEntity` — `POST /application/entity/call`: POST for call

## Verify

Run `bun test` inside `packages/apisguru-apis-data2crm.com-1-swagger/`.
