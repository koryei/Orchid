---
name: apisguru-apis-circl-lu-hashlookup-1-2-openapi
description: Call the hashlookup CIRCL API API (version 1.2, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-circl.lu-hashlookup-1.2-openapi. Use when a task mentions hashlookup CIRCL API or operations such as postbulkmd5, postbulksha1, getchildren.
---

# hashlookup CIRCL API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the hashlookup CIRCL API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-circl.lu-hashlookup-1.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-circl.lu-hashlookup-1.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (11)

- `postbulkmd5` — `POST /bulk/md5`: Bulk search of MD5 hashes in a JSON array with the key 'hashes'.
- `postbulksha1` — `POST /bulk/sha1`: Bulk search of SHA1 hashes in a JSON array with the 'hashes'.
- `getchildren` — `GET /children/{sha1}/{count}/{cursor}`: Return children from a given SHA1.
- `getinfo` — `GET /info`: Info about the hashlookup database
- `getlookupmd5` — `GET /lookup/md5/{md5}`: Lookup MD5.
- `getlookupsha1` — `GET /lookup/sha1/{sha1}`: Lookup SHA-1.
- `getlookupsha256` — `GET /lookup/sha256/{sha256}`: Lookup SHA-256.
- `getparents` — `GET /parents/{sha1}/{count}/{cursor}`: Return parents from a given SHA1.
- `getsessioncreate` — `GET /session/create/{name}`: Create a session key to keep search context.
- `getsessionmatches` — `GET /session/get/{name}`: Return set of matching and non-matching hashes from a session.
- `getstattop` — `GET /stats/top`: Return the top 100 of most queried values.

## Verify

Run `bun test` inside `packages/apisguru-apis-circl.lu-hashlookup-1.2-openapi/`.
