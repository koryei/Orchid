---
name: apisguru-apis-googleapis-com-siteverification-v1-openapi
description: Call the Google Site Verification API API (version v1, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-siteverification-v1-openapi. Use when a task mentions Google Site Verification API or operations such as siteVerification.webResource.getToken, siteVerification.webResource.list, siteVerification.webResource.insert.
---

# Google Site Verification API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Site Verification API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-siteverification-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-siteverification-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/siteVerification/v1`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (7)

- `siteVerification.webResource.getToken` — `POST /token`: Get a verification token for placing on a website or domain.
- `siteVerification.webResource.list` — `GET /webResource`: Get the list of your verified websites and domains.
- `siteVerification.webResource.insert` — `POST /webResource`: Attempt verification of a website or domain.
- `siteVerification.webResource.get` — `GET /webResource/{id}`: Get the most current data for a website or domain.
- `siteVerification.webResource.update` — `PUT /webResource/{id}`: Modify the list of owners for your website or domain.
- `siteVerification.webResource.delete` — `DELETE /webResource/{id}`: Relinquish ownership of a website or domain.
- `siteVerification.webResource.patch` — `PATCH /webResource/{id}`: Modify the list of owners for your website or domain.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-siteverification-v1-openapi/`.
