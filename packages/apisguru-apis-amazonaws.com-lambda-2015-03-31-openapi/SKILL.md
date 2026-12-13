---
name: apisguru-apis-amazonaws-com-lambda-2015-03-31-openapi
description: Call the AWS Lambda API (version 2015-03-31, 66 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-lambda-2015-03-31-openapi. Use when a task mentions AWS Lambda or operations such as GetLayerVersionPolicy, AddLayerVersionPermission, GetPolicy.
---

# AWS Lambda

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Lambda API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-lambda-2015-03-31-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-lambda-2015-03-31-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://lambda.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 66 shown)

- `GetLayerVersionPolicy` — `GET /2018-10-31/layers/{LayerName}/versions/{VersionNumber}/policy`: Returns the permission policy for a version of an Lambda layer .
- `AddLayerVersionPermission` — `POST /2018-10-31/layers/{LayerName}/versions/{VersionNumber}/policy`: Adds permissions to the resource-based policy of a version of an Lambda layer .
- `GetPolicy` — `GET /2015-03-31/functions/{FunctionName}/policy`: Returns the resource-based IAM policy for a function, version, or alias.
- `AddPermission` — `POST /2015-03-31/functions/{FunctionName}/policy`: Grants an Amazon Web Service, Amazon Web Services account, or Amazon Web Services organization…
- `ListAliases` — `GET /2015-03-31/functions/{FunctionName}/aliases`: Returns a list of aliases for a Lambda function.
- `CreateAlias` — `POST /2015-03-31/functions/{FunctionName}/aliases`: Creates an alias for a Lambda function version.
- `ListCodeSigningConfigs` — `GET /2020-04-22/code-signing-configs/`: Returns a list of code signing configurations .
- `CreateCodeSigningConfig` — `POST /2020-04-22/code-signing-configs/`: Creates a code signing configuration.
- `ListEventSourceMappings` — `GET /2015-03-31/event-source-mappings/`: Lists event source mappings.
- `CreateEventSourceMapping` — `POST /2015-03-31/event-source-mappings/`: Creates a mapping between an event source and an Lambda function.
- `CreateFunction` — `POST /2015-03-31/functions`: Creates a Lambda function.
- `GetFunctionUrlConfig` — `GET /2021-10-31/functions/{FunctionName}/url`: Returns details about a Lambda function URL.
- `UpdateFunctionUrlConfig` — `PUT /2021-10-31/functions/{FunctionName}/url`: Updates the configuration for a Lambda function URL.
- `CreateFunctionUrlConfig` — `POST /2021-10-31/functions/{FunctionName}/url`: Creates a Lambda function URL with the specified configuration parameters.
- `DeleteFunctionUrlConfig` — `DELETE /2021-10-31/functions/{FunctionName}/url`: Deletes a Lambda function URL.
- `GetAlias` — `GET /2015-03-31/functions/{FunctionName}/aliases/{Name}`: Returns details about a Lambda function alias .
- `UpdateAlias` — `PUT /2015-03-31/functions/{FunctionName}/aliases/{Name}`: Updates the configuration of a Lambda function alias .
- `DeleteAlias` — `DELETE /2015-03-31/functions/{FunctionName}/aliases/{Name}`: Deletes a Lambda function alias .
- `GetCodeSigningConfig` — `GET /2020-04-22/code-signing-configs/{CodeSigningConfigArn}`: Returns information about the specified code signing configuration.
- `UpdateCodeSigningConfig` — `PUT /2020-04-22/code-signing-configs/{CodeSigningConfigArn}`: Update the code signing configuration.
- `DeleteCodeSigningConfig` — `DELETE /2020-04-22/code-signing-configs/{CodeSigningConfigArn}`: Deletes the code signing configuration.
- `GetEventSourceMapping` — `GET /2015-03-31/event-source-mappings/{UUID}`: Returns details about an event source mapping.
- `UpdateEventSourceMapping` — `PUT /2015-03-31/event-source-mappings/{UUID}`: Updates an event source mapping.
- `DeleteEventSourceMapping` — `DELETE /2015-03-31/event-source-mappings/{UUID}`: Deletes an event source mapping .
- `GetFunction` — `GET /2015-03-31/functions/{FunctionName}`: Returns information about the function or function version, with a link to download the deployment…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-lambda-2015-03-31-openapi/`.
