---
name: apisguru-apis-twilio-com-twilio-taskrouter-v1-1-55-0-openapi
description: Call the Twilio - Taskrouter API (version 1.55.0, 60 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliotaskrouterv1-1.55.0-openapi. Use when a task mentions Twilio - Taskrouter or operations such as ListWorkspace, CreateWorkspace, FetchWorkspace.
---

# Twilio - Taskrouter

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Taskrouter API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_taskrouter_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_taskrouter_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://taskrouter.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 60 shown)

- `ListWorkspace` — `GET /v1/Workspaces`
- `CreateWorkspace` — `POST /v1/Workspaces`
- `FetchWorkspace` — `GET /v1/Workspaces/{Sid}`
- `UpdateWorkspace` — `POST /v1/Workspaces/{Sid}`
- `DeleteWorkspace` — `DELETE /v1/Workspaces/{Sid}`
- `ListActivity` — `GET /v1/Workspaces/{WorkspaceSid}/Activities`
- `CreateActivity` — `POST /v1/Workspaces/{WorkspaceSid}/Activities`
- `FetchActivity` — `GET /v1/Workspaces/{WorkspaceSid}/Activities/{Sid}`
- `UpdateActivity` — `POST /v1/Workspaces/{WorkspaceSid}/Activities/{Sid}`
- `DeleteActivity` — `DELETE /v1/Workspaces/{WorkspaceSid}/Activities/{Sid}`
- `FetchWorkspaceCumulativeStatistics` — `GET /v1/Workspaces/{WorkspaceSid}/CumulativeStatistics`
- `ListEvent` — `GET /v1/Workspaces/{WorkspaceSid}/Events`
- `FetchEvent` — `GET /v1/Workspaces/{WorkspaceSid}/Events/{Sid}`
- `FetchWorkspaceRealTimeStatistics` — `GET /v1/Workspaces/{WorkspaceSid}/RealTimeStatistics`
- `FetchWorkspaceStatistics` — `GET /v1/Workspaces/{WorkspaceSid}/Statistics`
- `ListTaskChannel` — `GET /v1/Workspaces/{WorkspaceSid}/TaskChannels`
- `CreateTaskChannel` — `POST /v1/Workspaces/{WorkspaceSid}/TaskChannels`
- `FetchTaskChannel` — `GET /v1/Workspaces/{WorkspaceSid}/TaskChannels/{Sid}`
- `UpdateTaskChannel` — `POST /v1/Workspaces/{WorkspaceSid}/TaskChannels/{Sid}`
- `DeleteTaskChannel` — `DELETE /v1/Workspaces/{WorkspaceSid}/TaskChannels/{Sid}`
- `ListTaskQueue` — `GET /v1/Workspaces/{WorkspaceSid}/TaskQueues`
- `CreateTaskQueue` — `POST /v1/Workspaces/{WorkspaceSid}/TaskQueues`
- `ListTaskQueuesStatistics` — `GET /v1/Workspaces/{WorkspaceSid}/TaskQueues/Statistics`
- `FetchTaskQueue` — `GET /v1/Workspaces/{WorkspaceSid}/TaskQueues/{Sid}`
- `UpdateTaskQueue` — `POST /v1/Workspaces/{WorkspaceSid}/TaskQueues/{Sid}`

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_taskrouter_v1-1.55.0-openapi/`.
