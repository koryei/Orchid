---
name: apisguru-apis-amazonaws-com-autoscaling-2011-01-01-openapi
description: Call the Auto Scaling API (version 2011-01-01, 130 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-autoscaling-2011-01-01-openapi. Use when a task mentions Auto Scaling or operations such as GETAttachInstances, POSTAttachInstances, GETAttachLoadBalancerTargetGroups.
---

# Auto Scaling

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Auto Scaling API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-autoscaling-2011-01-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-autoscaling-2011-01-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://autoscaling.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 130 shown)

- `GETAttachInstances` — `GET /#Action=AttachInstances`: Attaches one or more EC2 instances to the specified Auto Scaling group.
- `POSTAttachInstances` — `POST /#Action=AttachInstances`: Attaches one or more EC2 instances to the specified Auto Scaling group.
- `GETAttachLoadBalancerTargetGroups` — `GET /#Action=AttachLoadBalancerTargetGroups`: This API operation is superseded by AttachTrafficSources , which can attach multiple traffic…
- `POSTAttachLoadBalancerTargetGroups` — `POST /#Action=AttachLoadBalancerTargetGroups`: This API operation is superseded by AttachTrafficSources , which can attach multiple traffic…
- `GETAttachLoadBalancers` — `GET /#Action=AttachLoadBalancers`: This API operation is superseded by AttachTrafficSources , which can attach multiple traffic…
- `POSTAttachLoadBalancers` — `POST /#Action=AttachLoadBalancers`: This API operation is superseded by AttachTrafficSources , which can attach multiple traffic…
- `GETAttachTrafficSources` — `GET /#Action=AttachTrafficSources`: Attaches one or more traffic sources to the specified Auto Scaling group.
- `POSTAttachTrafficSources` — `POST /#Action=AttachTrafficSources`: Attaches one or more traffic sources to the specified Auto Scaling group.
- `GETBatchDeleteScheduledAction` — `GET /#Action=BatchDeleteScheduledAction`: Deletes one or more scheduled actions for the specified Auto Scaling group.
- `POSTBatchDeleteScheduledAction` — `POST /#Action=BatchDeleteScheduledAction`: Deletes one or more scheduled actions for the specified Auto Scaling group.
- `GETBatchPutScheduledUpdateGroupAction` — `GET /#Action=BatchPutScheduledUpdateGroupAction`: Creates or updates one or more scheduled scaling actions for an Auto Scaling group.
- `POSTBatchPutScheduledUpdateGroupAction` — `POST /#Action=BatchPutScheduledUpdateGroupAction`: Creates or updates one or more scheduled scaling actions for an Auto Scaling group.
- `GETCancelInstanceRefresh` — `GET /#Action=CancelInstanceRefresh`: Cancels an instance refresh or rollback that is in progress.
- `POSTCancelInstanceRefresh` — `POST /#Action=CancelInstanceRefresh`: Cancels an instance refresh or rollback that is in progress.
- `GETCompleteLifecycleAction` — `GET /#Action=CompleteLifecycleAction`: Completes the lifecycle action for the specified token or instance with the specified result.
- `POSTCompleteLifecycleAction` — `POST /#Action=CompleteLifecycleAction`: Completes the lifecycle action for the specified token or instance with the specified result.
- `GETCreateAutoScalingGroup` — `GET /#Action=CreateAutoScalingGroup`: We strongly recommend using a launch template when calling this operation to ensure full…
- `POSTCreateAutoScalingGroup` — `POST /#Action=CreateAutoScalingGroup`: We strongly recommend using a launch template when calling this operation to ensure full…
- `GETCreateLaunchConfiguration` — `GET /#Action=CreateLaunchConfiguration`: Creates a launch configuration.
- `POSTCreateLaunchConfiguration` — `POST /#Action=CreateLaunchConfiguration`: Creates a launch configuration.
- `GETCreateOrUpdateTags` — `GET /#Action=CreateOrUpdateTags`: Creates or updates tags for the specified Auto Scaling group.
- `POSTCreateOrUpdateTags` — `POST /#Action=CreateOrUpdateTags`: Creates or updates tags for the specified Auto Scaling group.
- `GETDeleteAutoScalingGroup` — `GET /#Action=DeleteAutoScalingGroup`: Deletes the specified Auto Scaling group.
- `POSTDeleteAutoScalingGroup` — `POST /#Action=DeleteAutoScalingGroup`: Deletes the specified Auto Scaling group.
- `GETDeleteLaunchConfiguration` — `GET /#Action=DeleteLaunchConfiguration`: Deletes the specified launch configuration.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-autoscaling-2011-01-01-openapi/`.
