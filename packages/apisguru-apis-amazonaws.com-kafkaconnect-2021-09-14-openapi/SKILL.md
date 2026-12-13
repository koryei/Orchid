---
name: apisguru-apis-amazonaws-com-kafkaconnect-2021-09-14-openapi
description: Call the Managed Streaming for Kafka Connect API (version 2021-09-14, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-kafkaconnect-2021-09-14-openapi. Use when a task mentions Managed Streaming for Kafka Connect or operations such as ListConnectors, CreateConnector, ListCustomPlugins.
---

# Managed Streaming for Kafka Connect

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Managed Streaming for Kafka Connect API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-kafkaconnect-2021-09-14-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-kafkaconnect-2021-09-14-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://kafkaconnect.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (12)

- `ListConnectors` — `GET /v1/connectors`: Returns a list of all the connectors in this account and Region.
- `CreateConnector` — `POST /v1/connectors`: Creates a connector using the specified properties.
- `ListCustomPlugins` — `GET /v1/custom-plugins`: Returns a list of all of the custom plugins in this account and Region.
- `CreateCustomPlugin` — `POST /v1/custom-plugins`: Creates a custom plugin using the specified properties.
- `ListWorkerConfigurations` — `GET /v1/worker-configurations`: Returns a list of all of the worker configurations in this account and Region.
- `CreateWorkerConfiguration` — `POST /v1/worker-configurations`: Creates a worker configuration using the specified properties.
- `DescribeConnector` — `GET /v1/connectors/{connectorArn}`: Returns summary information about the connector.
- `DeleteConnector` — `DELETE /v1/connectors/{connectorArn}`: Deletes the specified connector.
- `DescribeCustomPlugin` — `GET /v1/custom-plugins/{customPluginArn}`: A summary description of the custom plugin.
- `DeleteCustomPlugin` — `DELETE /v1/custom-plugins/{customPluginArn}`: Deletes a custom plugin.
- `DescribeWorkerConfiguration` — `GET /v1/worker-configurations/{workerConfigurationArn}`: Returns information about a worker configuration.
- `UpdateConnector` — `PUT /v1/connectors/{connectorArn}#currentVersion`: Updates the specified connector.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-kafkaconnect-2021-09-14-openapi/`.
