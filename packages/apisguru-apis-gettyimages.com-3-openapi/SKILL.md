---
name: apisguru-apis-gettyimages-com-3-openapi
description: Call the Getty Images API (version 3, 52 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-gettyimages.com-3-openapi. Use when a task mentions Getty Images or operations such as GET /v3/affiliates/search/images, GET /v3/affiliates/search/videos, GET /v3/artists/images.
---

# Getty Images

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Getty Images API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-gettyimages.com-3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-gettyimages.com-3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: API key (`Api-Key`), OAuth 2.0 (`OAuth2`).

## Operations (25 of 52 shown)

- `GET /v3/affiliates/search/images`
- `GET /v3/affiliates/search/videos`
- `GET /v3/artists/images`: Search for images by a photographer
- `GET /v3/artists/videos`: Search for videos by a photographer
- `PUT /v3/asset-changes/change-sets`: Get asset change notifications.
- `DELETE /v3/asset-changes/change-sets/{change-set-id}`: Confirm asset change notifications.
- `GET /v3/asset-changes/channels`: Get a list of asset change notification channels.
- `POST /v3/asset-licensing/{assetId}`: Endpoint for acquiring extended licenses with iStock credits for an asset.
- `GET /v3/asset-management/assets/send-events`
- `GET /v3/boards`: Get all boards that the user participates in
- `POST /v3/boards`: Create a new board
- `GET /v3/boards/{board_id}`: Get assets and metadata for a specific board
- `PUT /v3/boards/{board_id}`: Update a board
- `DELETE /v3/boards/{board_id}`: Delete a board
- `PUT /v3/boards/{board_id}/assets`: Add assets to a board
- `DELETE /v3/boards/{board_id}/assets`: Remove assets from a board
- `PUT /v3/boards/{board_id}/assets/{asset_id}`: Add an asset to a board
- `DELETE /v3/boards/{board_id}/assets/{asset_id}`: Remove an asset from a board
- `GET /v3/boards/{board_id}/comments`: Get comments from a board
- `POST /v3/boards/{board_id}/comments`: Add a comment to a board
- `DELETE /v3/boards/{board_id}/comments/{comment_id}`: Delete a comment from a board
- `GET /v3/collections`: Gets collections applicable for the customer.
- `GET /v3/countries`: Gets countries codes and names.
- `GET /v3/customers/current`: Returns information about the current user.
- `GET /v3/downloads`: Returns information about a customer's downloaded assets.

## Verify

Run `bun test` inside `packages/apisguru-apis-gettyimages.com-3-openapi/`.
