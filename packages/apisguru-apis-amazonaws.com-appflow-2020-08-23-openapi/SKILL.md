---
name: apisguru-apis-amazonaws-com-appflow-2020-08-23-openapi
description: Call the Amazon Appflow API (version 2020-08-23, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-appflow-2020-08-23-openapi. Use when a task mentions Amazon Appflow or operations such as CancelFlowExecutions, CreateConnectorProfile, CreateFlow.
---

# Amazon Appflow

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Appflow API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-appflow-2020-08-23-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-appflow-2020-08-23-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://appflow.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25)

- `CancelFlowExecutions` — `POST /cancel-flow-executions`: Cancels active runs for a flow.
- `CreateConnectorProfile` — `POST /create-connector-profile`: Creates a new connector profile associated with your Amazon Web Services account.
- `CreateFlow` — `POST /create-flow`: Enables your application to create a new flow using Amazon AppFlow.
- `DeleteConnectorProfile` — `POST /delete-connector-profile`: Enables you to delete an existing connector profile.
- `DeleteFlow` — `POST /delete-flow`: Enables your application to delete an existing flow.
- `DescribeConnector` — `POST /describe-connector`: Describes the given custom connector registered in your Amazon Web Services account.
- `DescribeConnectorEntity` — `POST /describe-connector-entity`: Provides details regarding the entity used with the connector, with a description of the data…
- `DescribeConnectorProfiles` — `POST /describe-connector-profiles`: Returns a list of connector-profile details matching the provided connector-profile names and…
- `DescribeConnectors` — `POST /describe-connectors`: Describes the connectors vended by Amazon AppFlow for specified connector types.
- `DescribeFlow` — `POST /describe-flow`: Provides a description of the specified flow.
- `DescribeFlowExecutionRecords` — `POST /describe-flow-execution-records`: Fetches the execution history of the flow.
- `ListConnectorEntities` — `POST /list-connector-entities`: Returns the list of available connector entities supported by Amazon AppFlow.
- `ListConnectors` — `POST /list-connectors`: Returns the list of all registered custom connectors in your Amazon Web Services account.
- `ListFlows` — `POST /list-flows`: Lists all of the flows associated with your account.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Retrieves the tags that are associated with a specified flow.
- `TagResource` — `POST /tags/{resourceArn}`: Applies a tag to the specified flow.
- `RegisterConnector` — `POST /register-connector`: Registers a new custom connector with your Amazon Web Services account.
- `ResetConnectorMetadataCache` — `POST /reset-connector-metadata-cache`: Resets metadata about your connector entities that Amazon AppFlow stored in its cache.
- `StartFlow` — `POST /start-flow`: Activates an existing flow.
- `StopFlow` — `POST /stop-flow`: Deactivates the existing flow.
- `UnregisterConnector` — `POST /unregister-connector`: Unregisters the custom connector registered in your account that matches the connector label…
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes a tag from the specified flow.
- `UpdateConnectorProfile` — `POST /update-connector-profile`: Updates a given connector profile associated with your account.
- `UpdateConnectorRegistration` — `POST /update-connector-registration`: Updates a custom connector that you've previously registered.
- `UpdateFlow` — `POST /update-flow`: Updates an existing flow.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-appflow-2020-08-23-openapi/`.
