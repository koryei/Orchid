---
name: apisguru-apis-bufferapp-com-1-swagger
description: Call the Bufferapp API (version 1, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bufferapp.com-1-swagger. Use when a task mentions Bufferapp or operations such as GET /info/configuration{mediaTypeExtension}, GET /links/shares{mediaTypeExtension}, POST /profiles/{id}/schedules/update{mediaTypeExtension}.
---

# Bufferapp

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Bufferapp API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bufferapp.com-1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bufferapp.com-1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.bufferapp.com/1`.
4. Authentication: OAuth 2.0 (`oauth20`).

## Operations (18)

- `GET /info/configuration{mediaTypeExtension}`: Returns an object with the current configuration that Buffer is using, including supported…
- `GET /links/shares{mediaTypeExtension}`: Returns an object with a the numbers of shares a link has had using Buffer.
- `POST /profiles/{id}/schedules/update{mediaTypeExtension}`: "Set the posting schedules for the specified social media profile.
- `GET /profiles/{id}/schedules{mediaTypeExtension}`: Returns details of the posting schedules associated with a social media profile.
- `GET /profiles/{id}/updates/pending{mediaTypeExtension}`: "Returns an array of updates that are currently in the buffer for an individual social media…
- `POST /profiles/{id}/updates/reorder{mediaTypeExtension}`: Edit the order at which statuses for the specified social media profile will be sent out of the…
- `GET /profiles/{id}/updates/sent{mediaTypeExtension}`: Returns an array of updates that have been sent from the buffer for an individual social media…
- `POST /profiles/{id}/updates/shuffle{mediaTypeExtension}`: Randomize the order at which statuses for the specified social media profile will be sent out of…
- `GET /profiles/{id}{mediaTypeExtension}`: Returns details of the single specified social media profile.
- `GET /profiles{mediaTypeExtension}`: Returns an array of social media profiles connected to a users account.
- `POST /updates/create{mediaTypeExtension}`: Create one or more new status updates.
- `POST /updates/{id}/destroy{mediaTypeExtension}`: Permanently delete an existing status update.
- `GET /updates/{id}/interactions{mediaTypeExtension}`: Returns the detailed information on individual interactions with the social media update such as…
- `POST /updates/{id}/move_to_top{mediaTypeExtension}`: Move an existing status update to the top of the queue and recalculate times for all updates in…
- `POST /updates/{id}/share{mediaTypeExtension}`: Immediately shares a single pending update and recalculates times for updates remaining in the…
- `POST /updates/{id}/update{mediaTypeExtension}`: Edit an existing, individual status update.
- `GET /updates/{id}{mediaTypeExtension}`: Returns a single social media update.
- `GET /user{mediaTypeExtension}`: Returns a single user.

## Verify

Run `bun test` inside `packages/apisguru-apis-bufferapp.com-1-swagger/`.
