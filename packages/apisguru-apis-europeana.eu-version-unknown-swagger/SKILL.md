---
name: apisguru-apis-europeana-eu-version-unknown-swagger
description: Call the Europeana Search & Record API API (version version unknown, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-europeana.eu-version-unknown-swagger. Use when a task mentions Europeana Search & Record API or operations such as openSearch, searchRecords, searchRecordsPost.
---

# Europeana Search & Record API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Europeana Search & Record API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-europeana.eu-version-unknown-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-europeana.eu-version-unknown-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//api.europeana.eu`.
4. Authentication: none declared in the OpenAPI document.

## Operations (9)

- `openSearch` — `GET /record/v2/opensearch.rss`: basic search function following the OpenSearch specification
- `searchRecords` — `GET /record/v2/search.json`: search for records
- `searchRecordsPost` — `POST /record/v2/search.json`: search for records post
- `translateQueryUsingGET` — `GET /record/v2/translateQuery.json`: translate a term to different languages
- `getSingleRecordJson` — `GET /record/v2/{collectionId}/{recordId}.json`: get a single record in JSON format
- `getSingleRecordJsonLD` — `GET /record/v2/{collectionId}/{recordId}.jsonld`: get single record in JSON LD format
- `getSingleRecordRDF` — `GET /record/v2/{collectionId}/{recordId}.rdf`: get single record in RDF format)
- `getSingleRecordSchemaOrg` — `GET /record/v2/{collectionId}/{recordId}.schema.jsonld`: get single record in Schema.org JSON LD format
- `getSingleRecordTurtle` — `GET /record/v2/{collectionId}/{recordId}.ttl`: get single record in turtle format)

## Verify

Run `bun test` inside `packages/apisguru-apis-europeana.eu-version-unknown-swagger/`.
