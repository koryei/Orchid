---
name: apisguru-apis-googleapis-com-factchecktools-v1alpha1-openapi
description: Call the Fact Check Tools API API (version v1alpha1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-factchecktools-v1alpha1-openapi. Use when a task mentions Fact Check Tools API or operations such as factchecktools.claims.search, factchecktools.pages.list, factchecktools.pages.create.
---

# Fact Check Tools API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Fact Check Tools API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-factchecktools-v1alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-factchecktools-v1alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://factchecktools.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (6)

- `factchecktools.claims.search` — `GET /v1alpha1/claims:search`: Search through fact-checked claims.
- `factchecktools.pages.list` — `GET /v1alpha1/pages`: List the ClaimReview markup pages for a specific URL or for an organization.
- `factchecktools.pages.create` — `POST /v1alpha1/pages`: Create ClaimReview markup on a page.
- `factchecktools.pages.get` — `GET /v1alpha1/{name}`: Get all ClaimReview markup on a page.
- `factchecktools.pages.update` — `PUT /v1alpha1/{name}`: Update for all ClaimReview markup on a page Note that this is a full update.
- `factchecktools.pages.delete` — `DELETE /v1alpha1/{name}`: Delete all ClaimReview markup on a page.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-factchecktools-v1alpha1-openapi/`.
