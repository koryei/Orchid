---
name: apisguru-apis-amazonaws-com-application-autoscaling-2016-0-919e7
description: Call the Application Auto Scaling API (version 2016-02-06, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-application-autoscaling-2016-02-06-openapi. Use when a task mentions Application Auto Scaling or operations such as DeleteScalingPolicy, DeleteScheduledAction, DeregisterScalableTarget.
---

# Application Auto Scaling

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Application Auto Scaling API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-application-autoscaling-2016-02-06-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-application-autoscaling-2016-02-06-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://application-autoscaling.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (13)

- `DeleteScalingPolicy` — `POST /#X-Amz-Target=AnyScaleFrontendService.DeleteScalingPolicy`: Deletes the specified scaling policy for an Application Auto Scaling scalable target.
- `DeleteScheduledAction` — `POST /#X-Amz-Target=AnyScaleFrontendService.DeleteScheduledAction`: Deletes the specified scheduled action for an Application Auto Scaling scalable target.
- `DeregisterScalableTarget` — `POST /#X-Amz-Target=AnyScaleFrontendService.DeregisterScalableTarget`: Deregisters an Application Auto Scaling scalable target when you have finished using it.
- `DescribeScalableTargets` — `POST /#X-Amz-Target=AnyScaleFrontendService.DescribeScalableTargets`: Gets information about the scalable targets in the specified namespace.
- `DescribeScalingActivities` — `POST /#X-Amz-Target=AnyScaleFrontendService.DescribeScalingActivities`: Provides descriptive information about the scaling activities in the specified namespace from the…
- `DescribeScalingPolicies` — `POST /#X-Amz-Target=AnyScaleFrontendService.DescribeScalingPolicies`: Describes the Application Auto Scaling scaling policies for the specified service namespace.
- `DescribeScheduledActions` — `POST /#X-Amz-Target=AnyScaleFrontendService.DescribeScheduledActions`: Describes the Application Auto Scaling scheduled actions for the specified service namespace.
- `ListTagsForResource` — `POST /#X-Amz-Target=AnyScaleFrontendService.ListTagsForResource`: Returns all the tags on the specified Application Auto Scaling scalable target.
- `PutScalingPolicy` — `POST /#X-Amz-Target=AnyScaleFrontendService.PutScalingPolicy`: Creates or updates a scaling policy for an Application Auto Scaling scalable target.
- `PutScheduledAction` — `POST /#X-Amz-Target=AnyScaleFrontendService.PutScheduledAction`: Creates or updates a scheduled action for an Application Auto Scaling scalable target.
- `RegisterScalableTarget` — `POST /#X-Amz-Target=AnyScaleFrontendService.RegisterScalableTarget`: Registers or updates a scalable target, which is the resource that you want to scale.
- `TagResource` — `POST /#X-Amz-Target=AnyScaleFrontendService.TagResource`: Adds or edits tags on an Application Auto Scaling scalable target.
- `UntagResource` — `POST /#X-Amz-Target=AnyScaleFrontendService.UntagResource`: Deletes tags from an Application Auto Scaling scalable target.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-application-autoscaling-2016-02-06-openapi/`.
