---
name: apisguru-apis-amazonaws-com-compute-optimizer-2019-11-01-openapi
description: Call the AWS Compute Optimizer API (version 2019-11-01, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-compute-optimizer-2019-11-01-openapi. Use when a task mentions AWS Compute Optimizer or operations such as DeleteRecommendationPreferences, DescribeRecommendationExportJobs, ExportAutoScalingGroupRecommendations.
---

# AWS Compute Optimizer

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Compute Optimizer API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-compute-optimizer-2019-11-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-compute-optimizer-2019-11-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://compute-optimizer.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (21)

- `DeleteRecommendationPreferences` — `POST /#X-Amz-Target=ComputeOptimizerService.DeleteRecommendationPreferences`: Deletes a recommendation preference, such as enhanced infrastructure metrics.
- `DescribeRecommendationExportJobs` — `POST /#X-Amz-Target=ComputeOptimizerService.DescribeRecommendationExportJobs`: Describes recommendation export jobs created in the last seven days.
- `ExportAutoScalingGroupRecommendations` — `POST /#X-Amz-Target=ComputeOptimizerService.ExportAutoScalingGroupRecommendations`: Exports optimization recommendations for Auto Scaling groups.
- `ExportEBSVolumeRecommendations` — `POST /#X-Amz-Target=ComputeOptimizerService.ExportEBSVolumeRecommendations`: Exports optimization recommendations for Amazon EBS volumes.
- `ExportEC2InstanceRecommendations` — `POST /#X-Amz-Target=ComputeOptimizerService.ExportEC2InstanceRecommendations`: Exports optimization recommendations for Amazon EC2 instances.
- `ExportECSServiceRecommendations` — `POST /#X-Amz-Target=ComputeOptimizerService.ExportECSServiceRecommendations`: Exports optimization recommendations for Amazon ECS services on Fargate.
- `ExportLambdaFunctionRecommendations` — `POST /#X-Amz-Target=ComputeOptimizerService.ExportLambdaFunctionRecommendations`: Exports optimization recommendations for Lambda functions.
- `GetAutoScalingGroupRecommendations` — `POST /#X-Amz-Target=ComputeOptimizerService.GetAutoScalingGroupRecommendations`: Returns Auto Scaling group recommendations.
- `GetEBSVolumeRecommendations` — `POST /#X-Amz-Target=ComputeOptimizerService.GetEBSVolumeRecommendations`: Returns Amazon Elastic Block Store (Amazon EBS) volume recommendations.
- `GetEC2InstanceRecommendations` — `POST /#X-Amz-Target=ComputeOptimizerService.GetEC2InstanceRecommendations`: Returns Amazon EC2 instance recommendations.
- `GetEC2RecommendationProjectedMetrics` — `POST /#X-Amz-Target=ComputeOptimizerService.GetEC2RecommendationProjectedMetrics`: Returns the projected utilization metrics of Amazon EC2 instance recommendations.
- `GetECSServiceRecommendationProjectedMetrics` — `POST /#X-Amz-Target=ComputeOptimizerService.GetECSServiceRecommendationProjectedMetrics`: Returns the projected metrics of Amazon ECS service recommendations.
- `GetECSServiceRecommendations` — `POST /#X-Amz-Target=ComputeOptimizerService.GetECSServiceRecommendations`: Returns Amazon ECS service recommendations.
- `GetEffectiveRecommendationPreferences` — `POST /#X-Amz-Target=ComputeOptimizerService.GetEffectiveRecommendationPreferences`: Returns the recommendation preferences that are in effect for a given resource, such as enhanced…
- `GetEnrollmentStatus` — `POST /#X-Amz-Target=ComputeOptimizerService.GetEnrollmentStatus`: Returns the enrollment (opt in) status of an account to the Compute Optimizer service.
- `GetEnrollmentStatusesForOrganization` — `POST /#X-Amz-Target=ComputeOptimizerService.GetEnrollmentStatusesForOrganization`: Returns the Compute Optimizer enrollment (opt-in) status of organization member accounts, if your…
- `GetLambdaFunctionRecommendations` — `POST /#X-Amz-Target=ComputeOptimizerService.GetLambdaFunctionRecommendations`: Returns Lambda function recommendations.
- `GetRecommendationPreferences` — `POST /#X-Amz-Target=ComputeOptimizerService.GetRecommendationPreferences`: Returns existing recommendation preferences, such as enhanced infrastructure metrics.
- `GetRecommendationSummaries` — `POST /#X-Amz-Target=ComputeOptimizerService.GetRecommendationSummaries`: Returns the optimization findings for an account.
- `PutRecommendationPreferences` — `POST /#X-Amz-Target=ComputeOptimizerService.PutRecommendationPreferences`: Creates a new recommendation preference or updates an existing recommendation preference, such as…
- `UpdateEnrollmentStatus` — `POST /#X-Amz-Target=ComputeOptimizerService.UpdateEnrollmentStatus`: Updates the enrollment (opt in and opt out) status of an account to the Compute Optimizer service.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-compute-optimizer-2019-11-01-openapi/`.
