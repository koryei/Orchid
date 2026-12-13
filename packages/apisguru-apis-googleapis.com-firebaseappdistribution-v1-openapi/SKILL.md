---
name: apisguru-apis-googleapis-com-firebaseappdistribution-v1-openapi
description: Call the Firebase App Distribution API API (version v1, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-firebaseappdistribution-v1-openapi. Use when a task mentions Firebase App Distribution API or operations such as firebaseappdistribution.media.upload, firebaseappdistribution.projects.groups.batchJoin, firebaseappdistribution.projects.groups.batchLeave.
---

# Firebase App Distribution API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Firebase App Distribution API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-firebaseappdistribution-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-firebaseappdistribution-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://firebaseappdistribution.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (18)

- `firebaseappdistribution.media.upload` — `POST /v1/{app}/releases:upload`: Uploads a binary.
- `firebaseappdistribution.projects.groups.batchJoin` — `POST /v1/{group}:batchJoin`: Batch adds members to a group.
- `firebaseappdistribution.projects.groups.batchLeave` — `POST /v1/{group}:batchLeave`: Batch removed members from a group.
- `firebaseappdistribution.projects.groups.get` — `GET /v1/{name}`: Get a group.
- `firebaseappdistribution.projects.groups.delete` — `DELETE /v1/{name}`: Delete a group.
- `firebaseappdistribution.projects.testers.patch` — `PATCH /v1/{name}`: Update a tester.
- `firebaseappdistribution.projects.apps.releases.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `firebaseappdistribution.projects.apps.releases.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `firebaseappdistribution.projects.apps.releases.distribute` — `POST /v1/{name}:distribute`: Distributes a release to testers.
- `firebaseappdistribution.projects.apps.releases.operations.wait` — `POST /v1/{name}:wait`: Waits until the specified long-running operation is done or reaches at most a specified timeout…
- `firebaseappdistribution.projects.apps.releases.feedbackReports.list` — `GET /v1/{parent}/feedbackReports`: Lists feedback reports.
- `firebaseappdistribution.projects.groups.list` — `GET /v1/{parent}/groups`: List groups.
- `firebaseappdistribution.projects.groups.create` — `POST /v1/{parent}/groups`: Create a group.
- `firebaseappdistribution.projects.apps.releases.list` — `GET /v1/{parent}/releases`: Lists releases.
- `firebaseappdistribution.projects.apps.releases.batchDelete` — `POST /v1/{parent}/releases:batchDelete`: Deletes releases.
- `firebaseappdistribution.projects.testers.list` — `GET /v1/{parent}/testers`: Lists testers and their resource ids.
- `firebaseappdistribution.projects.testers.batchAdd` — `POST /v1/{project}/testers:batchAdd`: Batch adds testers.
- `firebaseappdistribution.projects.testers.batchRemove` — `POST /v1/{project}/testers:batchRemove`: Batch removes testers.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-firebaseappdistribution-v1-openapi/`.
