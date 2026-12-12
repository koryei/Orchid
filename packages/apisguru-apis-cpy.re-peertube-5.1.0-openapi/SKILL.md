---
name: apisguru-apis-cpy-re-peertube-5-1-0-openapi
description: Call the PeerTube API (version 5.1.0, 186 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-cpy.re-peertube-5.1.0-openapi. Use when a task mentions PeerTube or operations such as getAbuses, POST /api/v1/abuses, PUT /api/v1/abuses/{abuseId}.
---

# PeerTube

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PeerTube API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-cpy.re-peertube-5.1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-cpy.re-peertube-5.1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://peertube2.cpy.re`.
4. Authentication: OAuth 2.0 (`OAuth2`).

## Operations (25 of 186 shown)

- `getAbuses` — `GET /api/v1/abuses`: List abuses
- `POST /api/v1/abuses`: Report an abuse
- `PUT /api/v1/abuses/{abuseId}`: Update an abuse
- `DELETE /api/v1/abuses/{abuseId}`: Delete an abuse
- `GET /api/v1/abuses/{abuseId}/messages`: List messages of an abuse
- `POST /api/v1/abuses/{abuseId}/messages`: Add message to an abuse
- `DELETE /api/v1/abuses/{abuseId}/messages/{abuseMessageId}`: Delete an abuse message
- `getAccounts` — `GET /api/v1/accounts`: List accounts
- `getAccount` — `GET /api/v1/accounts/{name}`: Get an account
- `getAccountFollowers` — `GET /api/v1/accounts/{name}/followers`: List followers of an account
- `GET /api/v1/accounts/{name}/ratings`: List ratings of an account
- `GET /api/v1/accounts/{name}/video-channel-syncs`: List the synchronizations of video channels of an account
- `GET /api/v1/accounts/{name}/video-channels`: List video channels of an account
- `GET /api/v1/accounts/{name}/video-playlists`: List playlists of an account
- `getAccountVideos` — `GET /api/v1/accounts/{name}/videos`: List videos of an account
- `GET /api/v1/blocklist/status`: Get block status of accounts/hosts
- `getConfig` — `GET /api/v1/config`: Get instance public configuration
- `getAbout` — `GET /api/v1/config/about`: Get instance "About" information
- `getCustomConfig` — `GET /api/v1/config/custom`: Get instance runtime configuration
- `putCustomConfig` — `PUT /api/v1/config/custom`: Set instance runtime configuration
- `delCustomConfig` — `DELETE /api/v1/config/custom`: Delete instance runtime configuration
- `GET /api/v1/custom-pages/homepage/instance`: Get instance custom homepage
- `PUT /api/v1/custom-pages/homepage/instance`: Set instance custom homepage
- `POST /api/v1/jobs/pause`: Pause job queue
- `POST /api/v1/jobs/resume`: Resume job queue

## Verify

Run `bun test` inside `packages/apisguru-apis-cpy.re-peertube-5.1.0-openapi/`.
