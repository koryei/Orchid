---
name: apisguru-apis-googleapis-com-websecurityscanner-v1beta-openapi
description: Call the Web Security Scanner API API (version v1beta, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-websecurityscanner-v1beta-openapi. Use when a task mentions Web Security Scanner API or operations such as websecurityscanner.projects.scanConfigs.scanRuns.findings.get, websecurityscanner.projects.scanConfigs.delete, websecurityscanner.projects.scanConfigs.patch.
---

# Web Security Scanner API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Web Security Scanner API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-websecurityscanner-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-websecurityscanner-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://websecurityscanner.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (11)

- `websecurityscanner.projects.scanConfigs.scanRuns.findings.get` — `GET /v1beta/{name}`: Gets a Finding.
- `websecurityscanner.projects.scanConfigs.delete` — `DELETE /v1beta/{name}`: Deletes an existing ScanConfig and its child resources.
- `websecurityscanner.projects.scanConfigs.patch` — `PATCH /v1beta/{name}`: Updates a ScanConfig.
- `websecurityscanner.projects.scanConfigs.start` — `POST /v1beta/{name}:start`: Start a ScanRun according to the given ScanConfig.
- `websecurityscanner.projects.scanConfigs.scanRuns.stop` — `POST /v1beta/{name}:stop`: Stops a ScanRun.
- `websecurityscanner.projects.scanConfigs.scanRuns.crawledUrls.list` — `GET /v1beta/{parent}/crawledUrls`: List CrawledUrls under a given ScanRun.
- `websecurityscanner.projects.scanConfigs.scanRuns.findingTypeStats.list` — `GET /v1beta/{parent}/findingTypeStats`: List all FindingTypeStats under a given ScanRun.
- `websecurityscanner.projects.scanConfigs.scanRuns.findings.list` — `GET /v1beta/{parent}/findings`: List Findings under a given ScanRun.
- `websecurityscanner.projects.scanConfigs.list` — `GET /v1beta/{parent}/scanConfigs`: Lists ScanConfigs under a given project.
- `websecurityscanner.projects.scanConfigs.create` — `POST /v1beta/{parent}/scanConfigs`: Creates a new ScanConfig.
- `websecurityscanner.projects.scanConfigs.scanRuns.list` — `GET /v1beta/{parent}/scanRuns`: Lists ScanRuns under a given ScanConfig, in descending order of ScanRun stop time.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-websecurityscanner-v1beta-openapi/`.
