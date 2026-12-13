---
name: apisguru-apis-amazonaws-com-ecs-2014-11-13-openapi
description: Call the Amazon EC2 Container Service API (version 2014-11-13, 56 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-ecs-2014-11-13-openapi. Use when a task mentions Amazon EC2 Container Service or operations such as CreateCapacityProvider, CreateCluster, CreateService.
---

# Amazon EC2 Container Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon EC2 Container Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-ecs-2014-11-13-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-ecs-2014-11-13-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://ecs.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 56 shown)

- `CreateCapacityProvider` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.CreateCapacityProvider`: Creates a new capacity provider.
- `CreateCluster` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.CreateCluster`: Creates a new Amazon ECS cluster.
- `CreateService` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.CreateService`: Runs and maintains your desired number of tasks from a specified task definition.
- `CreateTaskSet` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.CreateTaskSet`: Create a task set in the specified cluster and service.
- `DeleteAccountSetting` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeleteAccountSetting`: Disables an account setting for a specified user, role, or the root user for an account.
- `DeleteAttributes` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeleteAttributes`: Deletes one or more custom attributes from an Amazon ECS resource.
- `DeleteCapacityProvider` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeleteCapacityProvider`: Deletes the specified capacity provider.
- `DeleteCluster` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeleteCluster`: Deletes the specified cluster.
- `DeleteService` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeleteService`: Deletes a specified service within a cluster.
- `DeleteTaskDefinitions` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeleteTaskDefinitions`: Deletes one or more task definitions.
- `DeleteTaskSet` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeleteTaskSet`: Deletes a specified task set within a service.
- `DeregisterContainerInstance` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeregisterContainerInstance`: Deregisters an Amazon ECS container instance from the specified cluster.
- `DeregisterTaskDefinition` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeregisterTaskDefinition`: Deregisters the specified task definition by family and revision.
- `DescribeCapacityProviders` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DescribeCapacityProviders`: Describes one or more of your capacity providers.
- `DescribeClusters` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DescribeClusters`: Describes one or more of your clusters.
- `DescribeContainerInstances` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DescribeContainerInstances`: Describes one or more container instances.
- `DescribeServices` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DescribeServices`: Describes the specified services running in your cluster.
- `DescribeTaskDefinition` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DescribeTaskDefinition`: Describes a task definition.
- `DescribeTaskSets` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DescribeTaskSets`: Describes the task sets in the specified cluster and service.
- `DescribeTasks` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DescribeTasks`: Describes a specified task or tasks.
- `DiscoverPollEndpoint` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DiscoverPollEndpoint`: This action is only used by the Amazon ECS agent, and it is not intended for use outside of the…
- `ExecuteCommand` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.ExecuteCommand`: Runs a command remotely on a container within a task.
- `GetTaskProtection` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.GetTaskProtection`: Retrieves the protection status of tasks in an Amazon ECS service.
- `ListAccountSettings` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.ListAccountSettings`: Lists the account settings for a specified principal.
- `ListAttributes` — `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.ListAttributes`: Lists the attributes for Amazon ECS resources within a specified target type and cluster.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-ecs-2014-11-13-openapi/`.
