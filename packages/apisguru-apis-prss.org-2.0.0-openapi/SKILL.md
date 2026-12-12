---
name: apisguru-apis-prss-org-2-0-0-openapi
description: Call the ContentDepot API (version 2.0.0, 36 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-prss.org-2.0.0-openapi. Use when a task mentions ContentDepot or operations such as GET /api/v2/broadcastservices, GET /api/v2/broadcastservices/{id}, POST /api/v2/cddrive/files/content.
---

# ContentDepot

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ContentDepot API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-prss.org-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-prss.org-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: OAuth 2.0 (`cdoauth2`).

## Operations (25 of 36 shown)

- `GET /api/v2/broadcastservices`: Gets broadcast services matching the given criteria.
- `GET /api/v2/broadcastservices/{id}`: Returns the broadcast service matching the given ID.
- `POST /api/v2/cddrive/files/content`: Upload a file.
- `GET /api/v2/cddrive/files/{file-id}`: Get file information.
- `DELETE /api/v2/cddrive/files/{file-id}`: Delete a file.
- `GET /api/v2/cddrive/files/{file-id}/content`: UNDER DEVELOPMENT - Download a file.
- `POST /api/v2/cddrive/folders`: Create a folder.
- `GET /api/v2/cddrive/folders/{folder-id}`: UNDER DEVELOPMENT - Get folder information.
- `DELETE /api/v2/cddrive/folders/{folder-id}`: UNDER DEVELOPMENT - Delete a folder.
- `GET /api/v2/cddrive/folders/{folder-id}/items`: Get the items in the folder.
- `GET /api/v2/episodes`: Gets episodes matching the given criteria.
- `GET /api/v2/episodes/{id}`: Returns the episode matching the given ID.
- `POST /api/v2/metapub/program-information/batch`: Create a batch operation on EPG information.
- `GET /api/v2/metapub/program-information/batch/{batch-id}`: Get an EPG batch operation.
- `GET /api/v2/pieces`: Returns the pieces matching the query parameters.
- `POST /api/v2/pieces`: Create a new piece.
- `GET /api/v2/pieces/{id}`: Returns the piece matching the given ID.
- `DELETE /api/v2/pieces/{id}`: Deletes the piece with the given ID.
- `GET /api/v2/programs/search`: Optimized free-text search for programs using various filters.
- `GET /api/v2/programs/{id}`: Returns the program matching the given ID.
- `GET /api/v2/segments`: Returns the segments matching the query parameters.
- `POST /api/v2/segments`: Creates a new segment.
- `GET /api/v2/segments/{id}`: Returns the segment matching the given ID.
- `DELETE /api/v2/segments/{id}`: Deletes the segment with the given ID.
- `GET /api/v2/segments/{id}/content`: UNDER DEVELOPMENT - Returns the audio content segment matching the given ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-prss.org-2.0.0-openapi/`.
