---
name: apisguru-apis-googleapis-com-testing-v1-openapi
description: Call the Cloud Testing API API (version v1, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-testing-v1-openapi. Use when a task mentions Cloud Testing API or operations such as testing.applicationDetailService.getApkDetails, testing.projects.testMatrices.create, testing.projects.testMatrices.get.
---

# Cloud Testing API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Testing API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-testing-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-testing-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://testing.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (10)

- `testing.applicationDetailService.getApkDetails` — `POST /v1/applicationDetailService/getApkDetails`: Gets the details of an Android application APK.
- `testing.projects.testMatrices.create` — `POST /v1/projects/{projectId}/testMatrices`: Creates and runs a matrix of tests according to the given specifications.
- `testing.projects.testMatrices.get` — `GET /v1/projects/{projectId}/testMatrices/{testMatrixId}`: Checks the status of a test matrix and the executions once they are created.
- `testing.projects.testMatrices.cancel` — `POST /v1/projects/{projectId}/testMatrices/{testMatrixId}:cancel`: Cancels unfinished test executions in a test matrix.
- `testing.testEnvironmentCatalog.get` — `GET /v1/testEnvironmentCatalog/{environmentType}`: Gets the catalog of supported test environments.
- `testing.projects.deviceSessions.get` — `GET /v1/{name}`: GET /v1/projects/{projectid}/deviceSessions/{devicesessionid} Return a DeviceSession, which…
- `testing.projects.deviceSessions.patch` — `PATCH /v1/{name}`: PATCH /v1/projects/{projectId}/deviceSessions/deviceSessionId}:updateDeviceSession Updates the…
- `testing.projects.deviceSessions.cancel` — `POST /v1/{name}:cancel`: POST /v1/projects/{projectid}/deviceSessions/{devicesessionid}:cancel Changes the DeviceSession to…
- `testing.projects.deviceSessions.list` — `GET /v1/{parent}/deviceSessions`: GET /v1/projects/{projectid}/deviceSessions Lists device Sessions owned by the project user.
- `testing.projects.deviceSessions.create` — `POST /v1/{parent}/deviceSessions`: POST /v1/projects/{projectid}/deviceSessions

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-testing-v1-openapi/`.
