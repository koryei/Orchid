---
name: apisguru-apis-googleapis-com-checks-v1alpha-openapi
description: Call the Checks API API (version v1alpha, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-checks-v1alpha-openapi. Use when a task mentions Checks API or operations such as checks.accounts.apps.reports.get, checks.accounts.apps.operations.delete, checks.accounts.apps.operations.list.
---

# Checks API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Checks API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-checks-v1alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-checks-v1alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://checks.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (8)

- `checks.accounts.apps.reports.get` — `GET /v1alpha/{name}`: Gets a report.
- `checks.accounts.apps.operations.delete` — `DELETE /v1alpha/{name}`: Deletes a long-running operation.
- `checks.accounts.apps.operations.list` — `GET /v1alpha/{name}/operations`: Lists operations that match the specified filter in the request.
- `checks.accounts.apps.operations.cancel` — `POST /v1alpha/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `checks.accounts.apps.operations.wait` — `POST /v1alpha/{name}:wait`: Waits until the specified long-running operation is done or reaches at most a specified timeout…
- `checks.accounts.apps.list` — `GET /v1alpha/{parent}/apps`: Lists the apps under the given account.
- `checks.accounts.apps.reports.list` — `GET /v1alpha/{parent}/reports`: Lists reports for the specified app.
- `checks.media.upload` — `POST /v1alpha/{parent}/reports:analyzeUpload`: Analyzes the uploaded app bundle and returns a google.longrunning.Operation containing the…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-checks-v1alpha-openapi/`.
