---
name: apisguru-apis-googleapis-com-clouddeploy-v1-openapi
description: Call the Cloud Deploy API API (version v1, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-clouddeploy-v1-openapi. Use when a task mentions Cloud Deploy API or operations such as clouddeploy.projects.locations.targets.get, clouddeploy.projects.locations.targets.delete, clouddeploy.projects.locations.targets.patch.
---

# Cloud Deploy API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Deploy API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://clouddeploy.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 30 shown)

- `clouddeploy.projects.locations.targets.get` — `GET /v1/{name}`: Gets details of a single Target.
- `clouddeploy.projects.locations.targets.delete` — `DELETE /v1/{name}`: Deletes a single Target.
- `clouddeploy.projects.locations.targets.patch` — `PATCH /v1/{name}`: Updates the parameters of a single Target.
- `clouddeploy.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `clouddeploy.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `clouddeploy.projects.locations.deliveryPipelines.releases.abandon` — `POST /v1/{name}:abandon`: Abandons a Release in the Delivery Pipeline.
- `clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.advance` — `POST /v1/{name}:advance`: Advances a Rollout in a given project and location.
- `clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.approve` — `POST /v1/{name}:approve`: Approves a Rollout.
- `clouddeploy.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `clouddeploy.projects.locations.deliveryPipelines.rollbackTarget` — `POST /v1/{name}:rollbackTarget`: Creates a Rollout to roll back the specified target.
- `clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.jobRuns.terminate` — `POST /v1/{name}:terminate`: Terminates a Job Run in a given project and location.
- `clouddeploy.projects.locations.deliveryPipelines.automationRuns.list` — `GET /v1/{parent}/automationRuns`: Lists AutomationRuns in a given project and location.
- `clouddeploy.projects.locations.deliveryPipelines.automations.list` — `GET /v1/{parent}/automations`: Lists Automations in a given project and location.
- `clouddeploy.projects.locations.deliveryPipelines.automations.create` — `POST /v1/{parent}/automations`: Creates a new Automation in a given project and location.
- `clouddeploy.projects.locations.customTargetTypes.list` — `GET /v1/{parent}/customTargetTypes`: Lists CustomTargetTypes in a given project and location.
- `clouddeploy.projects.locations.customTargetTypes.create` — `POST /v1/{parent}/customTargetTypes`: Creates a new CustomTargetType in a given project and location.
- `clouddeploy.projects.locations.deliveryPipelines.list` — `GET /v1/{parent}/deliveryPipelines`: Lists DeliveryPipelines in a given project and location.
- `clouddeploy.projects.locations.deliveryPipelines.create` — `POST /v1/{parent}/deliveryPipelines`: Creates a new DeliveryPipeline in a given project and location.
- `clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.jobRuns.list` — `GET /v1/{parent}/jobRuns`: Lists JobRuns in a given project and location.
- `clouddeploy.projects.locations.deliveryPipelines.releases.list` — `GET /v1/{parent}/releases`: Lists Releases in a given project and location.
- `clouddeploy.projects.locations.deliveryPipelines.releases.create` — `POST /v1/{parent}/releases`: Creates a new Release in a given project and location.
- `clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.list` — `GET /v1/{parent}/rollouts`: Lists Rollouts in a given project and location.
- `clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.create` — `POST /v1/{parent}/rollouts`: Creates a new Rollout in a given project and location.
- `clouddeploy.projects.locations.targets.list` — `GET /v1/{parent}/targets`: Lists Targets in a given project and location.
- `clouddeploy.projects.locations.targets.create` — `POST /v1/{parent}/targets`: Creates a new Target in a given project and location.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/`.
