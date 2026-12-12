---
name: apisguru-apis-gov-bc-ca-jobposting-1-0-0-openapi
description: Call the WorkBC Job Posting API API (version 1.0.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-gov.bc.ca-jobposting-1.0.0-openapi. Use when a task mentions WorkBC Job Posting API or operations such as GET /Industries, GET /jobTypes, POST /jobs.
---

# WorkBC Job Posting API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the WorkBC Job Posting API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-gov.bc.ca-jobposting-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-gov.bc.ca-jobposting-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://workbcjobs.api.gov.bc.ca/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `GET /Industries`: Industries
- `GET /jobTypes`: Job Types
- `POST /jobs`: Job Feed
- `GET /majorProjects`: Major Projects
- `GET /regions`: Regions

## Verify

Run `bun test` inside `packages/apisguru-apis-gov.bc.ca-jobposting-1.0.0-openapi/`.
