---
name: apisguru-apis-amazonaws-com-mobile-2017-07-01-openapi
description: Call the AWS Mobile API (version 2017-07-01, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-mobile-2017-07-01-openapi. Use when a task mentions AWS Mobile or operations such as ListProjects, CreateProject, DeleteProject.
---

# AWS Mobile

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Mobile API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-mobile-2017-07-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-mobile-2017-07-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://mobile.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (9)

- `ListProjects` — `GET /projects`: Lists projects in AWS Mobile Hub.
- `CreateProject` — `POST /projects`: Creates an AWS Mobile Hub project.
- `DeleteProject` — `DELETE /projects/{projectId}`: Delets a project in AWS Mobile Hub.
- `DescribeBundle` — `GET /bundles/{bundleId}`: Get the bundle details for the requested bundle id.
- `ExportBundle` — `POST /bundles/{bundleId}`: Generates customized software development kit (SDK) and or tool packages used to integrate mobile…
- `DescribeProject` — `GET /project#projectId`: Gets details about a project in AWS Mobile Hub.
- `ExportProject` — `POST /exports/{projectId}`: Exports project configuration to a snapshot which can be downloaded and shared.
- `ListBundles` — `GET /bundles`: List all available bundles.
- `UpdateProject` — `POST /update#projectId`: Update an existing project.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-mobile-2017-07-01-openapi/`.
