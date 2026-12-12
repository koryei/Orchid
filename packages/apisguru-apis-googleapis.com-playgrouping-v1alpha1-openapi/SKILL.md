---
name: apisguru-apis-googleapis-com-playgrouping-v1alpha1-openapi
description: Call the Google Play Grouping API API (version v1alpha1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-playgrouping-v1alpha1-openapi. Use when a task mentions Google Play Grouping API or operations such as playgrouping.apps.tokens.tags.createOrUpdate, playgrouping.apps.tokens.verify.
---

# Google Play Grouping API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Play Grouping API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-playgrouping-v1alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-playgrouping-v1alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://playgrouping.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `playgrouping.apps.tokens.tags.createOrUpdate` — `POST /v1alpha1/{appPackage}/{token}/tags:createOrUpdate`: Create or update tags for the user and app that are represented by the given token.
- `playgrouping.apps.tokens.verify` — `POST /v1alpha1/{appPackage}/{token}:verify`: Verify an API token by asserting the app and persona it belongs to.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-playgrouping-v1alpha1-openapi/`.
