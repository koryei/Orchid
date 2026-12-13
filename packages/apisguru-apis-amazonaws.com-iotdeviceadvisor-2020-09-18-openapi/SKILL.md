---
name: apisguru-apis-amazonaws-com-iotdeviceadvisor-2020-09-18-openapi
description: Call the AWS IoT Core Device Advisor API (version 2020-09-18, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iotdeviceadvisor-2020-09-18-openapi. Use when a task mentions AWS IoT Core Device Advisor or operations such as ListSuiteDefinitions, CreateSuiteDefinition, GetSuiteDefinition.
---

# AWS IoT Core Device Advisor

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT Core Device Advisor API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iotdeviceadvisor-2020-09-18-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iotdeviceadvisor-2020-09-18-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.iotdeviceadvisor.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (14)

- `ListSuiteDefinitions` — `GET /suiteDefinitions`: Lists the Device Advisor test suites you have created.
- `CreateSuiteDefinition` — `POST /suiteDefinitions`: Creates a Device Advisor test suite.
- `GetSuiteDefinition` — `GET /suiteDefinitions/{suiteDefinitionId}`: Gets information about a Device Advisor test suite.
- `DeleteSuiteDefinition` — `DELETE /suiteDefinitions/{suiteDefinitionId}`: Deletes a Device Advisor test suite.
- `UpdateSuiteDefinition` — `PATCH /suiteDefinitions/{suiteDefinitionId}`: Updates a Device Advisor test suite.
- `GetEndpoint` — `GET /endpoint`: Gets information about an Device Advisor endpoint.
- `GetSuiteRun` — `GET /suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}`: Gets information about a Device Advisor test suite run.
- `GetSuiteRunReport` — `GET /suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}/report`: Gets a report download link for a successful Device Advisor qualifying test suite run.
- `ListSuiteRuns` — `GET /suiteRuns`: Lists runs of the specified Device Advisor test suite.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists the tags attached to an IoT Device Advisor resource.
- `TagResource` — `POST /tags/{resourceArn}`: Adds to and modifies existing tags of an IoT Device Advisor resource.
- `StartSuiteRun` — `POST /suiteDefinitions/{suiteDefinitionId}/suiteRuns`: Starts a Device Advisor test suite run.
- `StopSuiteRun` — `POST /suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}/stop`: Stops a Device Advisor test suite run that is currently running.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes tags from an IoT Device Advisor resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iotdeviceadvisor-2020-09-18-openapi/`.
