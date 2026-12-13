---
name: apisguru-apis-googleapis-com-firebasestorage-v1beta-openapi
description: Call the Cloud Storage for Firebase API API (version v1beta, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-firebasestorage-v1beta-openapi. Use when a task mentions Cloud Storage for Firebase API or operations such as firebasestorage.projects.buckets.addFirebase, firebasestorage.projects.buckets.removeFirebase, firebasestorage.projects.buckets.get.
---

# Cloud Storage for Firebase API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Storage for Firebase API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-firebasestorage-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-firebasestorage-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://firebasestorage.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (4)

- `firebasestorage.projects.buckets.addFirebase` — `POST /v1beta/{bucket}:addFirebase`: Links a Google Cloud Storage bucket to a Firebase project.
- `firebasestorage.projects.buckets.removeFirebase` — `POST /v1beta/{bucket}:removeFirebase`: Unlinks a linked Google Cloud Storage bucket from a Firebase project.
- `firebasestorage.projects.buckets.get` — `GET /v1beta/{name}`: Gets a single linked storage bucket.
- `firebasestorage.projects.buckets.list` — `GET /v1beta/{parent}/buckets`: Lists the linked storage buckets for a project.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-firebasestorage-v1beta-openapi/`.
