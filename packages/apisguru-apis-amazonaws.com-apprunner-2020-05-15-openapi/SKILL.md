---
name: apisguru-apis-amazonaws-com-apprunner-2020-05-15-openapi
description: Call the AWS App Runner API (version 2020-05-15, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-apprunner-2020-05-15-openapi. Use when a task mentions AWS App Runner or operations such as AssociateCustomDomain, CreateAutoScalingConfiguration, CreateConnection.
---

# AWS App Runner

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS App Runner API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-apprunner-2020-05-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-apprunner-2020-05-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://apprunner.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 35 shown)

- `AssociateCustomDomain` — `POST /#X-Amz-Target=AppRunner.AssociateCustomDomain`: Associate your own domain name with the App Runner subdomain URL of your App Runner service.
- `CreateAutoScalingConfiguration` — `POST /#X-Amz-Target=AppRunner.CreateAutoScalingConfiguration`: Create an App Runner automatic scaling configuration resource.
- `CreateConnection` — `POST /#X-Amz-Target=AppRunner.CreateConnection`: Create an App Runner connection resource.
- `CreateObservabilityConfiguration` — `POST /#X-Amz-Target=AppRunner.CreateObservabilityConfiguration`: Create an App Runner observability configuration resource.
- `CreateService` — `POST /#X-Amz-Target=AppRunner.CreateService`: Create an App Runner service.
- `CreateVpcConnector` — `POST /#X-Amz-Target=AppRunner.CreateVpcConnector`: Create an App Runner VPC connector resource.
- `CreateVpcIngressConnection` — `POST /#X-Amz-Target=AppRunner.CreateVpcIngressConnection`: Create an App Runner VPC Ingress Connection resource.
- `DeleteAutoScalingConfiguration` — `POST /#X-Amz-Target=AppRunner.DeleteAutoScalingConfiguration`: Delete an App Runner automatic scaling configuration resource.
- `DeleteConnection` — `POST /#X-Amz-Target=AppRunner.DeleteConnection`: Delete an App Runner connection.
- `DeleteObservabilityConfiguration` — `POST /#X-Amz-Target=AppRunner.DeleteObservabilityConfiguration`: Delete an App Runner observability configuration resource.
- `DeleteService` — `POST /#X-Amz-Target=AppRunner.DeleteService`: Delete an App Runner service.
- `DeleteVpcConnector` — `POST /#X-Amz-Target=AppRunner.DeleteVpcConnector`: Delete an App Runner VPC connector resource.
- `DeleteVpcIngressConnection` — `POST /#X-Amz-Target=AppRunner.DeleteVpcIngressConnection`: Delete an App Runner VPC Ingress Connection resource that's associated with an App Runner service.
- `DescribeAutoScalingConfiguration` — `POST /#X-Amz-Target=AppRunner.DescribeAutoScalingConfiguration`: Return a full description of an App Runner automatic scaling configuration resource.
- `DescribeCustomDomains` — `POST /#X-Amz-Target=AppRunner.DescribeCustomDomains`: Return a description of custom domain names that are associated with an App Runner service.
- `DescribeObservabilityConfiguration` — `POST /#X-Amz-Target=AppRunner.DescribeObservabilityConfiguration`: Return a full description of an App Runner observability configuration resource.
- `DescribeService` — `POST /#X-Amz-Target=AppRunner.DescribeService`: Return a full description of an App Runner service.
- `DescribeVpcConnector` — `POST /#X-Amz-Target=AppRunner.DescribeVpcConnector`: Return a description of an App Runner VPC connector resource.
- `DescribeVpcIngressConnection` — `POST /#X-Amz-Target=AppRunner.DescribeVpcIngressConnection`: Return a full description of an App Runner VPC Ingress Connection resource.
- `DisassociateCustomDomain` — `POST /#X-Amz-Target=AppRunner.DisassociateCustomDomain`: Disassociate a custom domain name from an App Runner service.
- `ListAutoScalingConfigurations` — `POST /#X-Amz-Target=AppRunner.ListAutoScalingConfigurations`: Returns a list of active App Runner automatic scaling configurations in your Amazon Web Services…
- `ListConnections` — `POST /#X-Amz-Target=AppRunner.ListConnections`: Returns a list of App Runner connections that are associated with your Amazon Web Services account.
- `ListObservabilityConfigurations` — `POST /#X-Amz-Target=AppRunner.ListObservabilityConfigurations`: Returns a list of active App Runner observability configurations in your Amazon Web Services…
- `ListOperations` — `POST /#X-Amz-Target=AppRunner.ListOperations`: Return a list of operations that occurred on an App Runner service.
- `ListServices` — `POST /#X-Amz-Target=AppRunner.ListServices`: Returns a list of running App Runner services in your Amazon Web Services account.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-apprunner-2020-05-15-openapi/`.
