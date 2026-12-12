---
name: apisguru-apis-googleapis-com-cloudsupport-v2beta-openapi
description: Call the Google Cloud Support API API (version v2beta, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudsupport-v2beta-openapi. Use when a task mentions Google Cloud Support API or operations such as cloudsupport.caseClassifications.search, cloudsupport.cases.search, cloudsupport.cases.get.
---

# Google Cloud Support API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Cloud Support API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudsupport-v2beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudsupport-v2beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudsupport.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (13)

- `cloudsupport.caseClassifications.search` — `GET /v2beta/caseClassifications:search`: Retrieve valid classifications to use when creating a support case.
- `cloudsupport.cases.search` — `GET /v2beta/cases:search`: Search for cases using a query.
- `cloudsupport.cases.get` — `GET /v2beta/{name}`: Retrieve a case.
- `cloudsupport.cases.patch` — `PATCH /v2beta/{name}`: Update a case.
- `cloudsupport.cases.close` — `POST /v2beta/{name}:close`: Close a case.
- `cloudsupport.media.download` — `GET /v2beta/{name}:download`: Download a file attached to a case.
- `cloudsupport.cases.escalate` — `POST /v2beta/{name}:escalate`: Escalate a case, starting the Google Cloud Support escalation management process.
- `cloudsupport.cases.attachments.list` — `GET /v2beta/{parent}/attachments`: List all the attachments associated with a support case.
- `cloudsupport.media.upload` — `POST /v2beta/{parent}/attachments`: Create a file attachment on a case or Cloud resource.
- `cloudsupport.cases.list` — `GET /v2beta/{parent}/cases`: Retrieve all cases under a parent, but not its children.
- `cloudsupport.cases.create` — `POST /v2beta/{parent}/cases`: Create a new case and associate it with a parent.
- `cloudsupport.cases.comments.list` — `GET /v2beta/{parent}/comments`: List all the comments associated with a case.
- `cloudsupport.cases.comments.create` — `POST /v2beta/{parent}/comments`: Add a new comment to a case.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudsupport-v2beta-openapi/`.
