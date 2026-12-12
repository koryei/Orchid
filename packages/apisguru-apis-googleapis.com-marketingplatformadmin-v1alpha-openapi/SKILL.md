---
name: apisguru-apis-googleapis-com-marketingplatformadmin-v1alph-957e4
description: Call the Google Marketing Platform Admin API API (version v1alpha, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-marketingplatformadmin-v1alpha-openapi. Use when a task mentions Google Marketing Platform Admin API or operations such as marketingplatformadmin.organizations.analyticsAccountLinks.setPropertyServiceLevel, marketingplatformadmin.organizations.analyticsAccountLinks.delete, marketingplatformadmin.organizations.analyticsAccountLinks.list.
---

# Google Marketing Platform Admin API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Marketing Platform Admin API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-marketingplatformadmin-v1alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-marketingplatformadmin-v1alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://marketingplatformadmin.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (4)

- `marketingplatformadmin.organizations.analyticsAccountLinks.setPropertyServiceLevel` — `POST /v1alpha/{analyticsAccountLink}:setPropertyServiceLevel`: Updates the service level for an Analytics property.
- `marketingplatformadmin.organizations.analyticsAccountLinks.delete` — `DELETE /v1alpha/{name}`: Deletes the AnalyticsAccountLink, which detaches the Analytics account from the Google Marketing…
- `marketingplatformadmin.organizations.analyticsAccountLinks.list` — `GET /v1alpha/{parent}/analyticsAccountLinks`: Lists the Google Analytics accounts link to the specified Google Marketing Platform organization.
- `marketingplatformadmin.organizations.analyticsAccountLinks.create` — `POST /v1alpha/{parent}/analyticsAccountLinks`: Creates the link between the Analytics account and the Google Marketing Platform organization.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-marketingplatformadmin-v1alpha-openapi/`.
