---
name: apisguru-apis-zuora-com-2021-08-20-openapi
description: Call the API Reference: Billing API (version 2021-08-20, 428 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-zuora.com-2021-08-20-openapi. Use when a task mentions API Reference: Billing or operations such as GETChargeMetrics, GETChargeMetricsDiscountAllocationDetails, GETEventTriggers.
---

# API Reference: Billing

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API Reference: Billing API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-zuora.com-2021-08-20-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-zuora.com-2021-08-20-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://rest.zuora.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 428 shown)

- `GETChargeMetrics` — `GET /charge-metrics/data/charge-metrics`: List charge metrics by time range
- `GETChargeMetricsDiscountAllocationDetails` — `GET /charge-metrics/data/charge-metrics-discount-allocation-detail`: List discount allocation details by time range
- `GETEventTriggers` — `GET /events/event-triggers`: List event triggers
- `POSTEventTrigger` — `POST /events/event-triggers`: Create an event trigger
- `GETEventTrigger` — `GET /events/event-triggers/{id}`: Retrieve an event trigger
- `PUTEventTrigger` — `PUT /events/event-triggers/{id}`: Update an event trigger
- `DELETEEventTrigger` — `DELETE /events/event-triggers/{id}`: Delete an event trigger
- `GETQueryEmailTemplates` — `GET /notifications/email-templates`: List email templates
- `POSTCreateEmailTemplate` — `POST /notifications/email-templates`: Create an email template
- `GETGetEmailTemplate` — `GET /notifications/email-templates/{id}`: Retrieve an email template
- `PUTUpdateEmailTemplate` — `PUT /notifications/email-templates/{id}`: Update an email template
- `DELETEDeleteEmailTemplate` — `DELETE /notifications/email-templates/{id}`: Delete an email template
- `DELETEDeleteNotificationHistoryForAccount` — `DELETE /notifications/history`: Delete notification histories for an account
- `GETGetNotificationHistoryDeletionTask` — `GET /notifications/history/tasks/{id}`: Retrieve a notification history deletion task
- `GETQueryNotificationDefinitions` — `GET /notifications/notification-definitions`: List notification definitions
- `POSTCreateNotificationDefinition` — `POST /notifications/notification-definitions`: Create a notification definition
- `GETGetNotificationDefinition` — `GET /notifications/notification-definitions/{id}`: Retrieve a notification definition
- `PUTUpdateNotificationDefinition` — `PUT /notifications/notification-definitions/{id}`: Update a notification definition
- `DELETEDeleteNotificationDefinition` — `DELETE /notifications/notification-definitions/{id}`: Delete a notification definition
- `createToken` — `POST /oauth/token`: Create an OAuth token
- `POSTCustomObjectRecordsBatchUpdateOrDelete` — `POST /objects/batch/default/{object}`: Update or delete custom object records
- `GETAllCustomObjectDefinitionsInNamespace` — `GET /objects/definitions/default`: List custom object definitions
- `POSTCustomObjectDefinitions` — `POST /objects/definitions/default`: Create custom object definitions
- `GETCustomObjectDefinitionByType` — `GET /objects/definitions/default/{object}`: Retrieve a custom object definition
- `DeleteCustomObjectDefinitionByType` — `DELETE /objects/definitions/default/{object}`: Delete a custom object definition

## Verify

Run `bun test` inside `packages/apisguru-apis-zuora.com-2021-08-20-openapi/`.
