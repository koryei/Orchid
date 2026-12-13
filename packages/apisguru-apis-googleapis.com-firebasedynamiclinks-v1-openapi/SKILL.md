---
name: apisguru-apis-googleapis-com-firebasedynamiclinks-v1-openapi
description: Call the Firebase Dynamic Links API API (version v1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-firebasedynamiclinks-v1-openapi. Use when a task mentions Firebase Dynamic Links API or operations such as firebasedynamiclinks.installAttribution, firebasedynamiclinks.managedShortLinks.create, firebasedynamiclinks.reopenAttribution.
---

# Firebase Dynamic Links API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Firebase Dynamic Links API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-firebasedynamiclinks-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-firebasedynamiclinks-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://firebasedynamiclinks.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (5)

- `firebasedynamiclinks.installAttribution` — `POST /v1/installAttribution`: Get iOS strong/weak-match info for post-install attribution.
- `firebasedynamiclinks.managedShortLinks.create` — `POST /v1/managedShortLinks:create`: Creates a managed short Dynamic Link given either a valid long Dynamic Link or details such as…
- `firebasedynamiclinks.reopenAttribution` — `POST /v1/reopenAttribution`: Get iOS reopen attribution for app universal link open deeplinking.
- `firebasedynamiclinks.shortLinks.create` — `POST /v1/shortLinks`: Creates a short Dynamic Link given either a valid long Dynamic Link or details such as Dynamic…
- `firebasedynamiclinks.getLinkStats` — `GET /v1/{dynamicLink}/linkStats`: Fetches analytics stats of a short Dynamic Link for a given duration.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-firebasedynamiclinks-v1-openapi/`.
