---
name: apisguru-apis-intellifi-nl-2-23-4-0-gb463b49-dirty-openapi
description: Call the Brain Web API API (version 2.23.4+0.gb463b49.dirty, 77 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-intellifi.nl-2.23.4-0.gb463b49.dirty-openapi. Use when a task mentions Brain Web API or operations such as getAuthinfo, getBlobs, addBlob.
---

# Brain Web API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Brain Web API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-intellifi.nl-2.23.4-0.gb463b49.dirty-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-intellifi.nl-2.23.4-0.gb463b49.dirty-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{protocol}://{customer}.intellifi.{tld}/api`.
4. Authentication: API key (`CookieSid`), API key (`HeaderApiKey`), API key (`QueryApiKey`).

## Operations (25 of 77 shown)

- `getAuthinfo` — `GET /authinfo`: Authentication information
- `getBlobs` — `GET /blobs`: Get all binary large objects (blob)
- `addBlob` — `POST /blobs`: Create binary large object (blob) metadata
- `getBlobMetadataById` — `GET /blobs/{id}`: Get binary large object (blob)
- `deleteBlob` — `DELETE /blobs/{id}`: Delete binary large object (blob)
- `getBlobById` — `GET /blobs/{id}/download/{filename}`: Download a binary large object (blob)
- `uploadBlobById` — `POST /blobs/{id}/upload`: Create binary large object (blob)
- `getEvents` — `GET /events`: Get all events
- `getEventById` — `GET /events/{id}`: Get event
- `getItems` — `GET /items`: Get all items
- `addItem` — `POST /items`: Create item
- `getItemById` — `GET /items/{id}`: Get item
- `updateItem` — `PUT /items/{id}`: Update existing item
- `deleteItem` — `DELETE /items/{id}`: Delete item
- `getKeys` — `GET /keys`: Get all keys
- `addKey` — `POST /keys`: Create key
- `getKeyById` — `GET /keys/{id}`: Get key
- `updateKey` — `PUT /keys/{id}`: Update existing key
- `deleteKey` — `DELETE /keys/{id}`: Delete key
- `getKvPairs` — `GET /kvpairs`: Get all key-value pairs
- `addKvPairs` — `POST /kvpairs`: Create key-value pair
- `getKvPairsById` — `GET /kvpairs/{id}`: Get key-value pair
- `updateKvPair` — `PUT /kvpairs/{id}`: Update existing Key-value pair
- `deleteKvPair` — `DELETE /kvpairs/{id}`: Delete key-value pair
- `getLocationRules` — `GET /locationrules`: Get all location rules

## Verify

Run `bun test` inside `packages/apisguru-apis-intellifi.nl-2.23.4-0.gb463b49.dirty-openapi/`.
