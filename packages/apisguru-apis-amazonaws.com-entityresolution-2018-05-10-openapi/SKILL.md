---
name: apisguru-apis-amazonaws-com-entityresolution-2018-05-10-openapi
description: Call the AWS EntityResolution API (version 2018-05-10, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-entityresolution-2018-05-10-openapi. Use when a task mentions AWS EntityResolution or operations such as ListMatchingWorkflows, CreateMatchingWorkflow, ListSchemaMappings.
---

# AWS EntityResolution

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS EntityResolution API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-entityresolution-2018-05-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-entityresolution-2018-05-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://entityresolution.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (16)

- `ListMatchingWorkflows` — `GET /matchingworkflows`: Returns a list of all the MatchingWorkflows that have been created for an AWS account.
- `CreateMatchingWorkflow` — `POST /matchingworkflows`: Creates a MatchingWorkflow object which stores the configuration of the data processing job to be…
- `ListSchemaMappings` — `GET /schemas`: Returns a list of all the SchemaMappings that have been created for an AWS account.
- `CreateSchemaMapping` — `POST /schemas`: Creates a schema mapping, which defines the schema of the input customer records table.
- `GetMatchingWorkflow` — `GET /matchingworkflows/{workflowName}`: Returns the MatchingWorkflow with a given name, if it exists.
- `UpdateMatchingWorkflow` — `PUT /matchingworkflows/{workflowName}`: Updates an existing MatchingWorkflow .
- `DeleteMatchingWorkflow` — `DELETE /matchingworkflows/{workflowName}`: Deletes the MatchingWorkflow with a given name.
- `GetSchemaMapping` — `GET /schemas/{schemaName}`: Returns the SchemaMapping of a given name.
- `DeleteSchemaMapping` — `DELETE /schemas/{schemaName}`: Deletes the SchemaMapping with a given name.
- `GetMatchId` — `POST /matchingworkflows/{workflowName}/matches`: Returns the corresponding Match ID of a customer record if the record has been processed.
- `GetMatchingJob` — `GET /matchingworkflows/{workflowName}/jobs/{jobId}`: Gets the status, metrics, and errors (if there are any) that are associated with a job.
- `ListMatchingJobs` — `GET /matchingworkflows/{workflowName}/jobs`: Lists all jobs for a given workflow.
- `StartMatchingJob` — `POST /matchingworkflows/{workflowName}/jobs`: Starts the MatchingJob of a workflow.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Displays the tags associated with an AWS Entity Resolution resource.
- `TagResource` — `POST /tags/{resourceArn}`: Assigns one or more tags (key-value pairs) to the specified AWS Entity Resolution resource.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes one or more tags from the specified AWS Entity Resolution resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-entityresolution-2018-05-10-openapi/`.
