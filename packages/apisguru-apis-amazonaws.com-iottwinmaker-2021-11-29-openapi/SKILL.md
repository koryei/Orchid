---
name: apisguru-apis-amazonaws-com-iottwinmaker-2021-11-29-openapi
description: Call the AWS IoT TwinMaker API (version 2021-11-29, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iottwinmaker-2021-11-29-openapi. Use when a task mentions AWS IoT TwinMaker or operations such as BatchPutPropertyValues, GetComponentType, UpdateComponentType.
---

# AWS IoT TwinMaker

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT TwinMaker API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iottwinmaker-2021-11-29-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iottwinmaker-2021-11-29-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://iottwinmaker.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 34 shown)

- `BatchPutPropertyValues` — `POST /workspaces/{workspaceId}/entity-properties`: Sets values for multiple time series properties.
- `GetComponentType` — `GET /workspaces/{workspaceId}/component-types/{componentTypeId}`: Retrieves information about a component type.
- `UpdateComponentType` — `PUT /workspaces/{workspaceId}/component-types/{componentTypeId}`: Updates information in a component type.
- `CreateComponentType` — `POST /workspaces/{workspaceId}/component-types/{componentTypeId}`: Creates a component type.
- `DeleteComponentType` — `DELETE /workspaces/{workspaceId}/component-types/{componentTypeId}`: Deletes a component type.
- `CreateEntity` — `POST /workspaces/{workspaceId}/entities`: Creates an entity.
- `CreateScene` — `POST /workspaces/{workspaceId}/scenes`: Creates a scene.
- `CreateSyncJob` — `POST /workspaces/{workspaceId}/sync-jobs/{syncSource}`: This action creates a SyncJob.
- `DeleteSyncJob` — `DELETE /workspaces/{workspaceId}/sync-jobs/{syncSource}`: Delete the SyncJob.
- `GetWorkspace` — `GET /workspaces/{workspaceId}`: Retrieves information about a workspace.
- `UpdateWorkspace` — `PUT /workspaces/{workspaceId}`: Updates a workspace.
- `CreateWorkspace` — `POST /workspaces/{workspaceId}`: Creates a workplace.
- `DeleteWorkspace` — `DELETE /workspaces/{workspaceId}`: Deletes a workspace.
- `GetEntity` — `GET /workspaces/{workspaceId}/entities/{entityId}`: Retrieves information about an entity.
- `UpdateEntity` — `PUT /workspaces/{workspaceId}/entities/{entityId}`: Updates an entity.
- `DeleteEntity` — `DELETE /workspaces/{workspaceId}/entities/{entityId}`: Deletes an entity.
- `GetScene` — `GET /workspaces/{workspaceId}/scenes/{sceneId}`: Retrieves information about a scene.
- `UpdateScene` — `PUT /workspaces/{workspaceId}/scenes/{sceneId}`: Updates a scene.
- `DeleteScene` — `DELETE /workspaces/{workspaceId}/scenes/{sceneId}`: Deletes a scene.
- `ExecuteQuery` — `POST /queries/execution`: Run queries to access information from your knowledge graph of entities within individual…
- `GetPricingPlan` — `GET /pricingplan`: Gets the pricing plan.
- `UpdatePricingPlan` — `POST /pricingplan`: Update the pricing plan.
- `GetPropertyValue` — `POST /workspaces/{workspaceId}/entity-properties/value`: Gets the property values for a component, component type, entity, or workspace.
- `GetPropertyValueHistory` — `POST /workspaces/{workspaceId}/entity-properties/history`: Retrieves information about the history of a time series property value for a component, component…
- `GetSyncJob` — `GET /sync-jobs/{syncSource}`: Gets the SyncJob.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iottwinmaker-2021-11-29-openapi/`.
