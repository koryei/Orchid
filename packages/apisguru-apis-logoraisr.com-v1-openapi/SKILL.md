---
name: apisguru-apis-logoraisr-com-v1-openapi
description: Call the API docs logoraisr.com API (version v1, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-logoraisr.com-v1-openapi. Use when a task mentions API docs logoraisr.com or operations such as previewsread, processeslist, projectslist.
---

# API docs logoraisr.com

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API docs logoraisr.com API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-logoraisr.com-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-logoraisr.com-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.logoraisr.com/rest-v1`.
4. Authentication: API key (`Token`).

## Operations (10)

- `previewsread` — `GET /previews/{file_id}/`: Get preview image of uploaded file
- `processeslist` — `GET /processes/`: Get process list.
- `projectslist` — `GET /projects/`: Get user project list.
- `projectscreate` — `POST /projects/`: Create a new project.
- `projectsread` — `GET /projects/{project_number}/`: Get project details.
- `reportslist` — `GET /reports/`: Get user report list.
- `reportscreate` — `POST /reports/`: Create a new report.
- `reportsread` — `GET /reports/{report_number}/`: Get report details.
- `resultsread` — `GET /results/{result_file_id}/`: Get the result from image processing
- `uploadscreate` — `POST /uploads/`: Upload a new image

## Verify

Run `bun test` inside `packages/apisguru-apis-logoraisr.com-v1-openapi/`.
