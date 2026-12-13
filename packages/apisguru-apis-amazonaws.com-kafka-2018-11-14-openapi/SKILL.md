---
name: apisguru-apis-amazonaws-com-kafka-2018-11-14-openapi
description: Call the Managed Streaming for Kafka API (version 2018-11-14, 47 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-kafka-2018-11-14-openapi. Use when a task mentions Managed Streaming for Kafka or operations such as ListScramSecrets, BatchAssociateScramSecret, BatchDisassociateScramSecret.
---

# Managed Streaming for Kafka

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Managed Streaming for Kafka API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-kafka-2018-11-14-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-kafka-2018-11-14-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://kafka.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 47 shown)

- `ListScramSecrets` — `GET /v1/clusters/{clusterArn}/scram-secrets`: Returns a list of the Scram Secrets associated with an Amazon MSK cluster.
- `BatchAssociateScramSecret` — `POST /v1/clusters/{clusterArn}/scram-secrets`: Associates one or more Scram Secrets with an Amazon MSK cluster.
- `BatchDisassociateScramSecret` — `PATCH /v1/clusters/{clusterArn}/scram-secrets`: Disassociates one or more Scram Secrets from an Amazon MSK cluster.
- `ListClusters` — `GET /v1/clusters`: Returns a list of all the MSK clusters in the current Region.
- `CreateCluster` — `POST /v1/clusters`: Creates a new MSK cluster.
- `ListClustersV2` — `GET /api/v2/clusters`: Returns a list of all the MSK clusters in the current Region.
- `CreateClusterV2` — `POST /api/v2/clusters`: Creates a new MSK cluster.
- `ListConfigurations` — `GET /v1/configurations`: Returns a list of all the MSK configurations in this Region.
- `CreateConfiguration` — `POST /v1/configurations`: Creates a new MSK configuration.
- `CreateVpcConnection` — `POST /v1/vpc-connection`: Creates a new MSK VPC connection.
- `DescribeCluster` — `GET /v1/clusters/{clusterArn}`: Returns a description of the MSK cluster whose Amazon Resource Name (ARN) is specified in the…
- `DeleteCluster` — `DELETE /v1/clusters/{clusterArn}`: Deletes the MSK cluster specified by the Amazon Resource Name (ARN) in the request.
- `GetClusterPolicy` — `GET /v1/clusters/{clusterArn}/policy`: Get the MSK cluster policy specified by the Amazon Resource Name (ARN) in the request.
- `PutClusterPolicy` — `PUT /v1/clusters/{clusterArn}/policy`: Creates or updates the MSK cluster policy specified by the cluster Amazon Resource Name (ARN) in…
- `DeleteClusterPolicy` — `DELETE /v1/clusters/{clusterArn}/policy`: Deletes the MSK cluster policy specified by the Amazon Resource Name (ARN) in the request.
- `DescribeConfiguration` — `GET /v1/configurations/{arn}`: Returns a description of this MSK configuration.
- `UpdateConfiguration` — `PUT /v1/configurations/{arn}`: Updates an MSK configuration.
- `DeleteConfiguration` — `DELETE /v1/configurations/{arn}`: Deletes an MSK Configuration.
- `DescribeVpcConnection` — `GET /v1/vpc-connection/{arn}`: Returns a description of this MSK VPC connection.
- `DeleteVpcConnection` — `DELETE /v1/vpc-connection/{arn}`: Deletes a MSK VPC connection.
- `DescribeClusterV2` — `GET /api/v2/clusters/{clusterArn}`: Returns a description of the MSK cluster whose Amazon Resource Name (ARN) is specified in the…
- `DescribeClusterOperation` — `GET /v1/operations/{clusterOperationArn}`: Returns a description of the cluster operation specified by the ARN.
- `DescribeClusterOperationV2` — `GET /api/v2/operations/{clusterOperationArn}`: Returns a description of the cluster operation specified by the ARN.
- `DescribeConfigurationRevision` — `GET /v1/configurations/{arn}/revisions/{revision}`: Returns a description of this revision of the configuration.
- `GetBootstrapBrokers` — `GET /v1/clusters/{clusterArn}/bootstrap-brokers`: A list of brokers that a client application can use to bootstrap.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-kafka-2018-11-14-openapi/`.
