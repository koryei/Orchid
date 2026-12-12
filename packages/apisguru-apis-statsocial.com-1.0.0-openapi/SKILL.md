---
name: apisguru-apis-statsocial-com-1-0-0-openapi
description: Call the StatSocial Platform API API (version 1.0.0, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-statsocial.com-1.0.0-openapi. Use when a task mentions StatSocial Platform API or operations such as GET /applications/status/, GET /reports/, POST /reports/.
---

# StatSocial Platform API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the StatSocial Platform API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-statsocial.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-statsocial.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.statsocial.com/api`.
4. Authentication: API key (`apikey`).

## Operations (17)

- `GET /applications/status/`: Used to understand API usage
- `GET /reports/`: Obtain report output
- `POST /reports/`: Obtain report output
- `GET /reports/custom/create/`: Step 3 of executing custom report
- `POST /reports/custom/create/`: Step 3 of executing custom report
- `GET /reports/custom/generate/`: Step 1 of executing custom report
- `POST /reports/custom/generate/`: Step 1 of executing custom report
- `GET /reports/custom/insert/`: Step 2 of executing custom report
- `POST /reports/custom/insert/`: Step 2 of executing custom report
- `GET /reports/dates/`: Get report dates available for a specific report
- `POST /reports/dates/`: Get report dates available for a specific report
- `GET /reports/status/`: Get list of generated reports
- `POST /reports/status/`: Get list of generated reports
- `GET /reports/tweet/create/`: Used to create tweet reports
- `POST /reports/tweet/create/`: Used to create tweet reports
- `GET /reports/twitter/create/`: Used to create twitter follower report
- `POST /reports/twitter/create/`: Used to create twitter follower report

## Verify

Run `bun test` inside `packages/apisguru-apis-statsocial.com-1.0.0-openapi/`.
