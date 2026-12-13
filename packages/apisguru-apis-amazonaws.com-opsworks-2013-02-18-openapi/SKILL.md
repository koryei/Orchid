---
name: apisguru-apis-amazonaws-com-opsworks-2013-02-18-openapi
description: Call the AWS OpsWorks API (version 2013-02-18, 74 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-opsworks-2013-02-18-openapi. Use when a task mentions AWS OpsWorks or operations such as AssignInstance, AssignVolume, AssociateElasticIp.
---

# AWS OpsWorks

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS OpsWorks API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-opsworks-2013-02-18-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-opsworks-2013-02-18-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://opsworks.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 74 shown)

- `AssignInstance` — `POST /#X-Amz-Target=OpsWorks_20130218.AssignInstance`: Assign a registered instance to a layer.
- `AssignVolume` — `POST /#X-Amz-Target=OpsWorks_20130218.AssignVolume`: Assigns one of the stack's registered Amazon EBS volumes to a specified instance.
- `AssociateElasticIp` — `POST /#X-Amz-Target=OpsWorks_20130218.AssociateElasticIp`: Associates one of the stack's registered Elastic IP addresses with a specified instance.
- `AttachElasticLoadBalancer` — `POST /#X-Amz-Target=OpsWorks_20130218.AttachElasticLoadBalancer`: Attaches an Elastic Load Balancing load balancer to a specified layer.
- `CloneStack` — `POST /#X-Amz-Target=OpsWorks_20130218.CloneStack`: Creates a clone of a specified stack.
- `CreateApp` — `POST /#X-Amz-Target=OpsWorks_20130218.CreateApp`: Creates an app for a specified stack.
- `CreateDeployment` — `POST /#X-Amz-Target=OpsWorks_20130218.CreateDeployment`: Runs deployment or stack commands.
- `CreateInstance` — `POST /#X-Amz-Target=OpsWorks_20130218.CreateInstance`: Creates an instance in a specified stack.
- `CreateLayer` — `POST /#X-Amz-Target=OpsWorks_20130218.CreateLayer`: Creates a layer.
- `CreateStack` — `POST /#X-Amz-Target=OpsWorks_20130218.CreateStack`: Creates a new stack.
- `CreateUserProfile` — `POST /#X-Amz-Target=OpsWorks_20130218.CreateUserProfile`: Creates a new user profile.
- `DeleteApp` — `POST /#X-Amz-Target=OpsWorks_20130218.DeleteApp`: Deletes a specified app.
- `DeleteInstance` — `POST /#X-Amz-Target=OpsWorks_20130218.DeleteInstance`: Deletes a specified instance, which terminates the associated Amazon EC2 instance.
- `DeleteLayer` — `POST /#X-Amz-Target=OpsWorks_20130218.DeleteLayer`: Deletes a specified layer.
- `DeleteStack` — `POST /#X-Amz-Target=OpsWorks_20130218.DeleteStack`: Deletes a specified stack.
- `DeleteUserProfile` — `POST /#X-Amz-Target=OpsWorks_20130218.DeleteUserProfile`: Deletes a user profile.
- `DeregisterEcsCluster` — `POST /#X-Amz-Target=OpsWorks_20130218.DeregisterEcsCluster`: Deregisters a specified Amazon ECS cluster from a stack.
- `DeregisterElasticIp` — `POST /#X-Amz-Target=OpsWorks_20130218.DeregisterElasticIp`: Deregisters a specified Elastic IP address.
- `DeregisterInstance` — `POST /#X-Amz-Target=OpsWorks_20130218.DeregisterInstance`: Deregister a registered Amazon EC2 or on-premises instance.
- `DeregisterRdsDbInstance` — `POST /#X-Amz-Target=OpsWorks_20130218.DeregisterRdsDbInstance`: Deregisters an Amazon RDS instance.
- `DeregisterVolume` — `POST /#X-Amz-Target=OpsWorks_20130218.DeregisterVolume`: Deregisters an Amazon EBS volume.
- `DescribeAgentVersions` — `POST /#X-Amz-Target=OpsWorks_20130218.DescribeAgentVersions`: Describes the available AWS OpsWorks Stacks agent versions.
- `DescribeApps` — `POST /#X-Amz-Target=OpsWorks_20130218.DescribeApps`: Requests a description of a specified set of apps.
- `DescribeCommands` — `POST /#X-Amz-Target=OpsWorks_20130218.DescribeCommands`: Describes the results of specified commands.
- `DescribeDeployments` — `POST /#X-Amz-Target=OpsWorks_20130218.DescribeDeployments`: Requests a description of a specified set of deployments.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-opsworks-2013-02-18-openapi/`.
