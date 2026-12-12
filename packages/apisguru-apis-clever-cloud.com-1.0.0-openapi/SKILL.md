---
name: apisguru-apis-clever-cloud-com-1-0-0-openapi
description: Call the Clever-Cloud API API (version 1.0.0, 324 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-clever-cloud.com-1.0.0-openapi. Use when a task mentions Clever-Cloud API or operations such as GET //openapi, GET /application/{appId}/environment, PUT /application/{appId}/environment.
---

# Clever-Cloud API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Clever-Cloud API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-clever-cloud.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-clever-cloud.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.clever-cloud.com/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 324 shown)

- `GET //openapi`
- `GET /application/{appId}/environment`
- `PUT /application/{appId}/environment`
- `postAuthorize` — `POST /authorize`: Handled by our API.
- `GET /events/event-socket`: Retrieve events as they come through a websocket connection.
- `getGithub` — `GET /github`
- `getGithubApplications` — `GET /github/applications`
- `getGithubCallback` — `GET /github/callback`
- `getGithubEmails` — `GET /github/emails`
- `getGithubKeys` — `GET /github/keys`
- `getGithubLink` — `GET /github/link`
- `deleteGithubLink` — `DELETE /github/link`
- `getGithubLogin` — `GET /github/login`
- `postGithubRedeploy` — `POST /github/redeploy`
- `getGithubSignup` — `GET /github/signup`
- `postGithubSignup` — `POST /github/signup`
- `getGithubUsername` — `GET /github/username`
- `GET /logs-socket/{appId}`: WebSocket to get logs for :appID.
- `GET /logs/drains`: Fetch all the logs drains (ccadmin dedicated route)
- `PUT /logs/drains/{drainId}`: Fetch all the logs drains (ccadmin dedicated route)
- `GET /logs/logs-chunked/{appId}`: Retrieve logs as they come through a chunked, never-ending response
- `GET /logs/logs-socket/{appId}`: Retrieve logs as they come through a websocket connection.
- `GET /logs/{appId}`: Fetch the logs for a given application
- `GET /logs/{appId}/drains`: Fetch the logs drains for a given application
- `POST /logs/{appId}/drains`: Add a log drain for a given application

## Verify

Run `bun test` inside `packages/apisguru-apis-clever-cloud.com-1.0.0-openapi/`.
