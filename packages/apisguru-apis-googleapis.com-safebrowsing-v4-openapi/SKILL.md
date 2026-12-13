---
name: apisguru-apis-googleapis-com-safebrowsing-v4-openapi
description: Call the Safe Browsing API API (version v4, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-safebrowsing-v4-openapi. Use when a task mentions Safe Browsing API or operations such as safebrowsing.encodedFullHashes.get, safebrowsing.encodedUpdates.get, safebrowsing.fullHashes.find.
---

# Safe Browsing API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Safe Browsing API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-safebrowsing-v4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-safebrowsing-v4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://safebrowsing.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `safebrowsing.encodedFullHashes.get` — `GET /v4/encodedFullHashes/{encodedRequest}`
- `safebrowsing.encodedUpdates.get` — `GET /v4/encodedUpdates/{encodedRequest}`
- `safebrowsing.fullHashes.find` — `POST /v4/fullHashes:find`: Finds the full hashes that match the requested hash prefixes.
- `safebrowsing.threatHits.create` — `POST /v4/threatHits`: Reports a Safe Browsing threat list hit to Google.
- `safebrowsing.threatListUpdates.fetch` — `POST /v4/threatListUpdates:fetch`: Fetches the most recent threat list updates.
- `safebrowsing.threatLists.list` — `GET /v4/threatLists`: Lists the Safe Browsing threat lists available for download.
- `safebrowsing.threatMatches.find` — `POST /v4/threatMatches:find`: Finds the threat entries that match the Safe Browsing lists.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-safebrowsing-v4-openapi/`.
