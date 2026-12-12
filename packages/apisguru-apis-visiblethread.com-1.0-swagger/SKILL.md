---
name: apisguru-apis-visiblethread-com-1-0-swagger
description: Call the VisibleThread API API (version 1.0, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-visiblethread.com-1.0-swagger. Use when a task mentions VisibleThread API or operations such as GET /dictionaries, uploadDictionary, GET /documents.
---

# VisibleThread API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the VisibleThread API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-visiblethread.com-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-visiblethread.com-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.visiblethread.com/api/v1`.
4. Authentication: API key (`apikey`).

## Operations (12)

- `GET /dictionaries`: Get your list of dictionaries
- `uploadDictionary` — `POST /dictionaries`: Upload a dictionary (CSV)
- `GET /documents`: Get your list of documents
- `uploadDoc` — `POST /documents`: Upload a document
- `getDocById` — `GET /documents/{docId}`: Get data from a previously submitted document
- `GET /searches`: Get your list of searches
- `runSearch` — `POST /searches`: Run a search
- `getSearchResults` — `GET /searches/{docId}/{dictionaryId}`: Gets search results for a particular document/dictionary
- `GET /webscans`: Get your list of scans
- `runScan` — `POST /webscans`: Run a new scan
- `getScanById` — `GET /webscans/{scanId}`: Get data from a previously run scan
- `getScanUrlById` — `GET /webscans/{scanId}/webUrls/{urlId}`: Gets data for a particular scan/webUrl

## Verify

Run `bun test` inside `packages/apisguru-apis-visiblethread.com-1.0-swagger/`.
