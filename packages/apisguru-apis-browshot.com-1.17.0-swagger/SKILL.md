---
name: apisguru-apis-browshot-com-1-17-0-swagger
description: Call the Browshot API API (version 1.17.0, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-browshot.com-1.17.0-swagger. Use when a task mentions Browshot API or operations such as GetAccountInfo, CreateBatch, GetBatchInfo.
---

# Browshot API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Browshot API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-browshot.com-1.17.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-browshot.com-1.17.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.browshot.com/api/v1`.
4. Authentication: API key (`apiKeyQuery`).

## Operations (17)

- `GetAccountInfo` — `GET /account/info`: Get information about your account
- `CreateBatch` — `POST /batch/ceate`: Requests thousands of screenshtos at once
- `GetBatchInfo` — `GET /batch/info`: Get the batch status
- `GetBrowserInfo` — `GET /browser/info`: Get information about a browser
- `GetBrowsersInfo` — `GET /browser/list`: Get all browsers
- `GetInstanceInfo` — `GET /instance/info`: Get information about an instance
- `GetInstancesInfo` — `GET /instance/list`: Get all instances
- `CreateScreenshot` — `GET /screenshot/create`: Request a screenshot
- `DeleteScreenshot` — `GET /screenshot/delete`: Delete screenshot data
- `HostScreenshot` — `GET /screenshot/host`: Host thumbnails on your own S3 account or on Browshot.
- `GetHTML` — `GET /screenshot/html`: Get the HTML code
- `GetScreenshotInfo` — `GET /screenshot/info`: Query screenshot status
- `GetMultipleScreenshotsInfo` — `GET /screenshot/list`: Get information about screenshots
- `CreateMultipleScreenshots` — `GET /screenshot/multiple`: Request multiple screenshots
- `SearchScreenshot` — `GET /screenshot/search`: Search for screenshots
- `ShareScreenshot` — `GET /screenshot/share`: Share a screenshot
- `GetThumbnail` — `GET /screenshot/thumbnail`: Retrieve a thumbnail image

## Verify

Run `bun test` inside `packages/apisguru-apis-browshot.com-1.17.0-swagger/`.
