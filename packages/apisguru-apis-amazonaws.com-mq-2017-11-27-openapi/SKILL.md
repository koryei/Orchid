---
name: apisguru-apis-amazonaws-com-mq-2017-11-27-openapi
description: Call the AmazonMQ API (version 2017-11-27, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-mq-2017-11-27-openapi. Use when a task mentions AmazonMQ or operations such as ListBrokers, CreateBroker, ListConfigurations.
---

# AmazonMQ

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AmazonMQ API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-mq-2017-11-27-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-mq-2017-11-27-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://mq.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (23)

- `ListBrokers` — `GET /v1/brokers`: Returns a list of all brokers.
- `CreateBroker` — `POST /v1/brokers`: Creates a broker.
- `ListConfigurations` — `GET /v1/configurations`: Returns a list of all configurations.
- `CreateConfiguration` — `POST /v1/configurations`: Creates a new configuration for the specified configuration name.
- `ListTags` — `GET /v1/tags/{resource-arn}`: Lists tags for a resource.
- `CreateTags` — `POST /v1/tags/{resource-arn}`: Add a tag to a resource.
- `DescribeUser` — `GET /v1/brokers/{broker-id}/users/{username}`: Returns information about an ActiveMQ user.
- `UpdateUser` — `PUT /v1/brokers/{broker-id}/users/{username}`: Updates the information for an ActiveMQ user.
- `CreateUser` — `POST /v1/brokers/{broker-id}/users/{username}`: Creates an ActiveMQ user.
- `DeleteUser` — `DELETE /v1/brokers/{broker-id}/users/{username}`: Deletes an ActiveMQ user.
- `DescribeBroker` — `GET /v1/brokers/{broker-id}`: Returns information about the specified broker.
- `UpdateBroker` — `PUT /v1/brokers/{broker-id}`: Adds a pending configuration change to a broker.
- `DeleteBroker` — `DELETE /v1/brokers/{broker-id}`: Deletes a broker.
- `DeleteTags` — `DELETE /v1/tags/{resource-arn}#tagKeys`: Removes a tag from a resource.
- `DescribeBrokerEngineTypes` — `GET /v1/broker-engine-types`: Describe available engine types and versions.
- `DescribeBrokerInstanceOptions` — `GET /v1/broker-instance-options`: Describe available broker instance options.
- `DescribeConfiguration` — `GET /v1/configurations/{configuration-id}`: Returns information about the specified configuration.
- `UpdateConfiguration` — `PUT /v1/configurations/{configuration-id}`: Updates the specified configuration.
- `DescribeConfigurationRevision` — `GET /v1/configurations/{configuration-id}/revisions/{configuration-revision}`: Returns the specified configuration revision for the specified configuration.
- `ListConfigurationRevisions` — `GET /v1/configurations/{configuration-id}/revisions`: Returns a list of all revisions for the specified configuration.
- `ListUsers` — `GET /v1/brokers/{broker-id}/users`: Returns a list of all ActiveMQ users.
- `Promote` — `POST /v1/brokers/{broker-id}/promote`: Promotes a data replication replica broker to the primary broker role.
- `RebootBroker` — `POST /v1/brokers/{broker-id}/reboot`: Reboots a broker.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-mq-2017-11-27-openapi/`.
