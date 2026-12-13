---
name: apisguru-apis-amazonaws-com-lambda-2014-11-11-openapi
description: Call the AWS Lambda API (version 2014-11-11, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-lambda-2014-11-11-openapi. Use when a task mentions AWS Lambda or operations such as ListEventSources, AddEventSource, GetFunction.
---

# AWS Lambda

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Lambda API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-lambda-2014-11-11-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-lambda-2014-11-11-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://lambda.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (11)

- `ListEventSources` — `GET /2014-11-13/event-source-mappings/`: Returns a list of event source mappings you created using the AddEventSource (see AddEventSource…
- `AddEventSource` — `POST /2014-11-13/event-source-mappings/`: Identifies a stream as an event source for an AWS Lambda function.
- `GetFunction` — `GET /2014-11-13/functions/{FunctionName}`: Returns the configuration information of the Lambda function and a presigned URL link to the .zip…
- `DeleteFunction` — `DELETE /2014-11-13/functions/{FunctionName}`: Deletes the specified Lambda function code and configuration.
- `GetEventSource` — `GET /2014-11-13/event-source-mappings/{UUID}`: Returns configuration information for the specified event source mapping (see AddEventSource ).
- `RemoveEventSource` — `DELETE /2014-11-13/event-source-mappings/{UUID}`: Removes an event source mapping.
- `GetFunctionConfiguration` — `GET /2014-11-13/functions/{FunctionName}/configuration`: Returns the configuration information of the Lambda function.
- `UpdateFunctionConfiguration` — `PUT /2014-11-13/functions/{FunctionName}/configuration`: Updates the configuration parameters for the specified Lambda function by using the values…
- `InvokeAsync` — `POST /2014-11-13/functions/{FunctionName}/invoke-async/`: Submits an invocation request to AWS Lambda.
- `ListFunctions` — `GET /2014-11-13/functions/`: Returns a list of your Lambda functions.
- `UploadFunction` — `PUT /2014-11-13/functions/{FunctionName}#Runtime&Role&Handler&Mode`: Creates a new Lambda function or updates an existing function.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-lambda-2014-11-11-openapi/`.
