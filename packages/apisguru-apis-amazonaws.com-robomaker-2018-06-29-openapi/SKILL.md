---
name: apisguru-apis-amazonaws-com-robomaker-2018-06-29-openapi
description: Call the AWS RoboMaker API (version 2018-06-29, 57 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-robomaker-2018-06-29-openapi. Use when a task mentions AWS RoboMaker, robot or simulation applications, simulation jobs or batches, or world templates, generation and export.
---

# AWS RoboMaker

<!-- orchid-docs: polished -->

A TypeScript client and an MCP (Model Context Protocol) server for the AWS RoboMaker API, version 2018-06-29. RoboMaker is an AWS service for robot and simulation workloads.

## When to use this

Reach for this package when the request is about one of these things:

- **Simulation jobs**: "start a simulation job", "check why my simulation job failed", "cancel simulation job sim-abc", "restart a running simulation job", "list simulation jobs with status Running".
- **Simulation batches**: "run 20 simulation jobs as one batch", "describe the simulation job batch", "cancel the batch".
- **Robot and simulation applications**: "create a robot application from these S3 sources", "publish a new version of the simulation application", "update the application's software suite", "list robot applications".
- **Worlds and world templates**: "generate worlds from this template", "export these worlds to S3", "get the template body", "list generated worlds", "create or update a world template".
- **Fleets, robots and deployments** (deprecated by AWS): "create a fleet", "register a robot with a fleet", "sync a fleet deployment".
- **Tags**: "tag this RoboMaker resource", "list its tags", "remove two tag keys".

Do not use it for other AWS services, or for signing requests: the client sends plain HTTP and does not add AWS Signature Version 4 credentials.

## How to use it

1. **SDK**: `src/client.ts` exports `RoboMakerClient` and the `createClient(config)` factory. Every operation is a method named after its operation id with a lowercase first letter, for example `describeSimulationJob({ job })`. `SDK_ENDPOINTS` lists every operation as `{ method, path, operationId }`.
2. **MCP**: `src/mcp.ts` exports `MCP_TOOLS`, one tool per operation with a strict Zod input schema and a handler wired to the SDK, plus `callTool(name, input, client?)`, `findTool(name)` and `listTools()`.
3. **Base URL**: the client defaults to `https://robomaker.us-east-1.amazonaws.com`. Set `region` or `baseUrl` in the config to change it. The OpenAPI document lists `http://robomaker.{region}.amazonaws.com`.
4. **Authentication**: the API uses an `Authorization` header (AWS Signature Version 4, described as an `hmac` API key in the spec). Pass signed headers yourself through `config.headers` or per-call `options.headers`.
5. **Pagination**: list operations take the body first and the query second, for example `listWorlds({}, { maxResults: "10", nextToken })`.
6. **Errors**: non-2xx responses throw `RoboMakerApiError` with `status` and `body`. Status 429, 500, 502, 503 and 504 are retried with backoff, honouring `Retry-After`.

## Operations

All 57 operations of the API are available. Some examples:

- `CreateSimulationJob` - `POST /createSimulationJob`: creates a simulation job.
- `DescribeSimulationJob` - `POST /describeSimulationJob`: describes a simulation job.
- `CancelSimulationJob` - `POST /cancelSimulationJob`: cancels a simulation job.
- `RestartSimulationJob` - `POST /restartSimulationJob`: restarts a running simulation job.
- `ListSimulationJobs` - `POST /listSimulationJobs`: lists simulation jobs.
- `StartSimulationJobBatch` - `POST /startSimulationJobBatch`: starts a simulation job batch.
- `DescribeSimulationJobBatch` - `POST /describeSimulationJobBatch`: describes a batch.
- `CreateRobotApplication` - `POST /createRobotApplication`: creates a robot application.
- `CreateSimulationApplication` - `POST /createSimulationApplication`: creates a simulation application.
- `CreateWorldGenerationJob` - `POST /createWorldGenerationJob`: creates worlds from a template.
- `CreateWorldExportJob` - `POST /createWorldExportJob`: exports worlds to S3.
- `ListWorlds` - `POST /listWorlds`: lists worlds.
- `ListTagsForResource` - `GET /tags/{resourceArn}`: lists the tags of a resource.
- `TagResource` - `POST /tags/{resourceArn}`: adds or edits tags.
- `UntagResource` - `DELETE /tags/{resourceArn}#tagKeys`: removes tag keys.

The full list is in `SDK_ENDPOINTS` in `src/client.ts` and in `MCP_TOOLS` in `src/mcp.ts`.

Operations for fleets, robots and deployments are marked deprecated in the OpenAPI document, because AWS has ended support for the RoboMaker deployment feature.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-robomaker-2018-06-29-openapi/`.
