---
name: apisguru-apis-amazonaws-com-fis-2020-12-01-openapi
description: Call the AWS Fault Injection Simulator API (version 2020-12-01, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-fis-2020-12-01-openapi. Use when a task mentions AWS Fault Injection Simulator or operations such as ListExperimentTemplates, CreateExperimentTemplate, GetExperimentTemplate.
---

# AWS Fault Injection Simulator

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Fault Injection Simulator API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-fis-2020-12-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-fis-2020-12-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://fis.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (16)

- `ListExperimentTemplates` — `GET /experimentTemplates`: Lists your experiment templates.
- `CreateExperimentTemplate` — `POST /experimentTemplates`: Creates an experiment template.
- `GetExperimentTemplate` — `GET /experimentTemplates/{id}`: Gets information about the specified experiment template.
- `DeleteExperimentTemplate` — `DELETE /experimentTemplates/{id}`: Deletes the specified experiment template.
- `UpdateExperimentTemplate` — `PATCH /experimentTemplates/{id}`: Updates the specified experiment template.
- `GetAction` — `GET /actions/{id}`: Gets information about the specified FIS action.
- `GetExperiment` — `GET /experiments/{id}`: Gets information about the specified experiment.
- `StopExperiment` — `DELETE /experiments/{id}`: Stops the specified experiment.
- `GetTargetResourceType` — `GET /targetResourceTypes/{resourceType}`: Gets information about the specified resource type.
- `ListActions` — `GET /actions`: Lists the available FIS actions.
- `ListExperiments` — `GET /experiments`: Lists your experiments.
- `StartExperiment` — `POST /experiments`: Starts running an experiment from the specified experiment template.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists the tags for the specified resource.
- `TagResource` — `POST /tags/{resourceArn}`: Applies the specified tags to the specified resource.
- `UntagResource` — `DELETE /tags/{resourceArn}`: Removes the specified tags from the specified resource.
- `ListTargetResourceTypes` — `GET /targetResourceTypes`: Lists the target resource types.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-fis-2020-12-01-openapi/`.
