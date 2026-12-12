---
name: apisguru-apis-amazonaws-com-autoscaling-plans-2018-01-06-openapi
description: Call the AWS Auto Scaling Plans API (version 2018-01-06, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-autoscaling-plans-2018-01-06-openapi. Use when a task mentions AWS Auto Scaling Plans or operations such as CreateScalingPlan, DeleteScalingPlan, DescribeScalingPlanResources.
---

# AWS Auto Scaling Plans

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Auto Scaling Plans API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-autoscaling-plans-2018-01-06-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-autoscaling-plans-2018-01-06-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://autoscaling-plans.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (6)

- `CreateScalingPlan` — `POST /#X-Amz-Target=AnyScaleScalingPlannerFrontendService.CreateScalingPlan`: Creates a scaling plan.
- `DeleteScalingPlan` — `POST /#X-Amz-Target=AnyScaleScalingPlannerFrontendService.DeleteScalingPlan`: Deletes the specified scaling plan.
- `DescribeScalingPlanResources` — `POST /#X-Amz-Target=AnyScaleScalingPlannerFrontendService.DescribeScalingPlanResources`: Describes the scalable resources in the specified scaling plan.
- `DescribeScalingPlans` — `POST /#X-Amz-Target=AnyScaleScalingPlannerFrontendService.DescribeScalingPlans`: Describes one or more of your scaling plans.
- `GetScalingPlanResourceForecastData` — `POST /#X-Amz-Target=AnyScaleScalingPlannerFrontendService.GetScalingPlanResourceForecastData`: Retrieves the forecast data for a scalable resource.
- `UpdateScalingPlan` — `POST /#X-Amz-Target=AnyScaleScalingPlannerFrontendService.UpdateScalingPlan`: Updates the specified scaling plan.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-autoscaling-plans-2018-01-06-openapi/`.
