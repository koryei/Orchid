---
name: apisguru-apis-intellifi-nl-2-23-4-0-gb463b49-dirty-openapi
description: Call the Brain Web API API (version 2.23.4+0.gb463b49.dirty, 77 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-intellifi.nl-2.23.4-0.gb463b49.dirty-openapi. Use when a task mentions Brain Web API or operations such as getAuthinfo, getBlobs, addBlob.
---

# Brain Web API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Brain Web API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases that point at this package:

- "list the items tracked by the Brain" or "search items by label" → `getItems`
- "read, rename or delete item `<id>`" → `getItemById`, `updateItem`, `deleteItem`
- "where was this item last seen" → `getPresences`, `getPresenceById`
- "show the events of the last hour" → `getEvents`, `getEventById`
- "create or update a location" → `addLocation`, `updateLocation`
- "which locations have a rule" → `getLocationRules`, `getLocationRuleById`
- "upload a file to Brain storage" → `addBlob`, `uploadBlobById`, `getBlobById`
- "add items to an item list" → `addItemIdsList`, `deleteItemIdFromItemList`
- "add spots to a spot list" → `addItemIdsSpotList`, `deleteItemIdFromSpotList`
- "subscribe a webhook to events" → `addSubscription`, `getEventsForSubscriptionById`
- "manage API keys" or "manage user accounts" → `getKeys`, `addKey`, `getUsers`, `addUser`
- "am I authenticated, and with what" → `getAuthinfo`

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-intellifi.nl-2.23.4-0.gb463b49.dirty-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and `BrainClient` has one typed method per operation, e.g. `client.getItemById(id)` or `client.updateItem(id, body)`. `createClient(options)` builds the same client.
2. MCP: the tools live in `packages/apisguru-apis-intellifi.nl-2.23.4-0.gb463b49.dirty-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, e.g. `get_item` takes `{ id }` and `update_item` takes `{ id, body }`.
3. Base URL: `{protocol}://{customer}.intellifi.{tld}/api`, which resolves to `https://brain.intellifi.cloud/api` by default. Override it with the `baseUrl` option.
4. Authentication: API key (`CookieSid`), API key (`HeaderApiKey`), API key (`QueryApiKey`). In the client, pass `apiKey` (sent as `X-Api-Key`), `sessionCookie` or a bearer `token`.
5. Errors: a non-2xx answer throws `ApiError` with `status` and `body`; an exhausted timeout throws `TimeoutError`. Rate limits (429) and 502/503/504 answers are retried with backoff.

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

The full list is in `SDK_ENDPOINTS`.

## Verify

Run `bun test` inside `packages/apisguru-apis-intellifi.nl-2.23.4-0.gb463b49.dirty-openapi/`.
