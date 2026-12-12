---
name: apisguru-apis-dweet-io-2-0-swagger
description: Call the dweet.io API (version 2.0, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-dweet.io-2.0-swagger. Use when a task mentions dweet.io or operations such as createAlertGET, POST /dweet/for/{thing}, POST /dweet/quietly/for/{thing}.
---

# dweet.io

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the dweet.io API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-dweet.io-2.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-dweet.io-2.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dweet.io`.
4. Authentication: none declared in the OpenAPI document.

## Operations (13)

- `createAlertGET` — `GET /alert/{who}/when/{thing}/{condition}`: Create an alert for a thing. A thing must be locked before an alert can be set.
- `POST /dweet/for/{thing}`: Create a dweet for a thing.
- `POST /dweet/quietly/for/{thing}`: Create a dweet for a thing. This method differs from /dweet/for/{thing} only in that successful…
- `getAlert` — `GET /get/alert/for/{thing}`: Get the alert attached to a thing.
- `GET /get/dweets/for/{thing}`: Read the last 5 cached dweets for a thing.
- `getLatestDweet` — `GET /get/latest/dweet/for/{thing}`: Read the latest dweet for a thing.
- `getStoredAlerts` — `GET /get/stored/alerts/for/{thing}`: Read all the saved alerts for a thing from long term storage. You can query a maximum of 1 day per…
- `GET /get/stored/dweets/for/{thing}`: Read all the saved dweets for a thing from long term storage. You can query a maximum of 1 day per…
- `listenForDweets` — `GET /listen/for/dweets/from/{thing}`: Listen for dweets from a thing.
- `lockThing` — `GET /lock/{thing}`: Reserve and lock a thing.
- `removeAlert` — `GET /remove/alert/for/{thing}`: Remove an alert for a thing.
- `removeLock` — `GET /remove/lock/{lock}`: Remove a lock from thing.
- `unlockThing` — `GET /unlock/{thing}`: Unlock a thing.

## Verify

Run `bun test` inside `packages/apisguru-apis-dweet.io-2.0-swagger/`.
