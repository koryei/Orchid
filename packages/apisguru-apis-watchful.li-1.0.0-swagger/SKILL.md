---
name: apisguru-apis-watchful-li-1-0-0-swagger
description: Call the watchful.li API (version 1.0.0, 59 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-watchful.li-1.0.0-swagger. Use when a task mentions watchful.li or operations such as getAudits, getFieldsAudits, getAuditById.
---

# watchful.li

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the watchful.li API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-watchful.li-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-watchful.li-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://watchful.li/api/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 59 shown)

- `getAudits` — `GET /audits`: Get a list of audits
- `getFieldsAudits` — `GET /audits/metadata`: Get the list of fields
- `getAuditById` — `GET /audits/{id}`: Find audit by ID
- `deleteAuditById` — `DELETE /audits/{id}`: Delete a specific audit
- `getExtensions` — `GET /extensions`: Get a list Extensions
- `getFieldsExtensions` — `GET /extensions/metadata`: Get the list of fields
- `ignoreExtensionUpdate` — `POST /extensions/{id}/ignore`: Set 'ignore updates' for a given extension / siteid
- `unignoreExtensionUpdate` — `POST /extensions/{id}/unignore`: Remove 'ignore updates' for a given extension
- `updateExtension` — `POST /extensions/{id}/update`: Update the extension on the remote site
- `getFeedbacks` — `GET /feedbacks`: Get feedbacks
- `createFeedbacks` — `POST /feedbacks`: Create a feedback
- `getFieldsFeedbacks` — `GET /feedbacks/metadata`: Get the list of fields
- `GET /logs`: Get a list of logs
- `getExportLogs` — `GET /logs/export`: Get a CSV or PDF file contain the list of logs
- `getFieldsLogs` — `GET /logs/metadata`: Get the list of fields
- `getTypesLogs` — `GET /logs/types`: Get the list of log types
- `deleteLogById` — `DELETE /logs/{id}`: Delete a specific log
- `POST /packages`
- `GET /reports/sites/{id}`: Returns a PDF report for a specific site
- `GET /reports/tags/{id}`: Find sites by ID
- `getSites` — `GET /sites`: Get a list of Sites
- `createSite` — `POST /sites`: Create a site
- `GET /sites/metadata`: Get the list of fields
- `getSiteById` — `GET /sites/{id}`: Find sites by ID
- `PUT /sites/{id}`: Update a site

## Verify

Run `bun test` inside `packages/apisguru-apis-watchful.li-1.0.0-swagger/`.
