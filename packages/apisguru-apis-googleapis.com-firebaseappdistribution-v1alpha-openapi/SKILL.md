---
name: apisguru-apis-googleapis-com-firebaseappdistribution-v1alp-f2a21
description: Call the Firebase App Distribution API API (version v1alpha, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-firebaseappdistribution-v1alpha-openapi. Use when a task mentions Firebase App Distribution API or operations such as firebaseappdistribution.apps.get, firebaseappdistribution.apps.provisionApp, firebaseappdistribution.apps.getJwt.
---

# Firebase App Distribution API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Firebase App Distribution API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-firebaseappdistribution-v1alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-firebaseappdistribution-v1alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://firebaseappdistribution.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (13)

- `firebaseappdistribution.apps.get` — `GET /v1alpha/apps/{mobilesdkAppId}`: Get the app, if it exists
- `firebaseappdistribution.apps.provisionApp` — `POST /v1alpha/apps/{mobilesdkAppId}`: Provision app distribution for an existing Firebase app, enabling it to subsequently be used by…
- `firebaseappdistribution.apps.getJwt` — `GET /v1alpha/apps/{mobilesdkAppId}/jwt`: Get a JWT token
- `firebaseappdistribution.apps.releasebyhash.get` — `GET /v1alpha/apps/{mobilesdkAppId}/release_by_hash/{uploadHash}`: GET Release by binary upload hash
- `firebaseappdistribution.apps.releases.enableaccess` — `POST /v1alpha/apps/{mobilesdkAppId}/releases/{releaseId}/enable_access`: Enable access on a release for testers.
- `firebaseappdistribution.apps.releases.notes.create` — `POST /v1alpha/apps/{mobilesdkAppId}/releases/{releaseId}/notes`: Create release notes on a release.
- `firebaseappdistribution.apps.testers.getTesterUdids` — `GET /v1alpha/apps/{mobilesdkAppId}/testers:getTesterUdids`: Get UDIDs of tester iOS devices in a project
- `firebaseappdistribution.apps.uploadstatus.get` — `GET /v1alpha/apps/{mobilesdkAppId}/upload_status/{uploadToken}`: GET Binary upload status by token
- `firebaseappdistribution.projects.apps.releases.tests.get` — `GET /v1alpha/{name}`: Get results for automated test run on release.
- `firebaseappdistribution.projects.apps.updateTestConfig` — `PATCH /v1alpha/{name}`: Updates a release.
- `firebaseappdistribution.projects.apps.releases.tests.list` — `GET /v1alpha/{parent}/tests`: List results for automated tests run on release.
- `firebaseappdistribution.projects.apps.releases.tests.create` — `POST /v1alpha/{parent}/tests`: Run automated test(s) on release.
- `firebaseappdistribution.projects.testers.getUdids` — `GET /v1alpha/{project}/testers:udids`: Get UDIDs of tester iOS devices in a project

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-firebaseappdistribution-v1alpha-openapi/`.
