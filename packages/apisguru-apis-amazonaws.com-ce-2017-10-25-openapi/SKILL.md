---
name: apisguru-apis-amazonaws-com-ce-2017-10-25-openapi
description: Call the AWS Cost Explorer Service API (version 2017-10-25, 38 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-ce-2017-10-25-openapi. Use when a task mentions AWS Cost Explorer Service or operations such as CreateAnomalyMonitor, CreateAnomalySubscription, CreateCostCategoryDefinition.
---

# AWS Cost Explorer Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Cost Explorer Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-ce-2017-10-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-ce-2017-10-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://ce.us-east-1.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 38 shown)

- `CreateAnomalyMonitor` — `POST /#X-Amz-Target=AWSInsightsIndexService.CreateAnomalyMonitor`: Creates a new cost anomaly detection monitor with the requested type and monitor specification.
- `CreateAnomalySubscription` — `POST /#X-Amz-Target=AWSInsightsIndexService.CreateAnomalySubscription`: Adds an alert subscription to a cost anomaly detection monitor.
- `CreateCostCategoryDefinition` — `POST /#X-Amz-Target=AWSInsightsIndexService.CreateCostCategoryDefinition`: Creates a new Cost Category with the requested name and rules.
- `DeleteAnomalyMonitor` — `POST /#X-Amz-Target=AWSInsightsIndexService.DeleteAnomalyMonitor`: Deletes a cost anomaly monitor.
- `DeleteAnomalySubscription` — `POST /#X-Amz-Target=AWSInsightsIndexService.DeleteAnomalySubscription`: Deletes a cost anomaly subscription.
- `DeleteCostCategoryDefinition` — `POST /#X-Amz-Target=AWSInsightsIndexService.DeleteCostCategoryDefinition`: Deletes a Cost Category.
- `DescribeCostCategoryDefinition` — `POST /#X-Amz-Target=AWSInsightsIndexService.DescribeCostCategoryDefinition`: Returns the name, Amazon Resource Name (ARN), rules, definition, and effective dates of a Cost…
- `GetAnomalies` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetAnomalies`: Retrieves all of the cost anomalies detected on your account during the time period that's…
- `GetAnomalyMonitors` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetAnomalyMonitors`: Retrieves the cost anomaly monitor definitions for your account.
- `GetAnomalySubscriptions` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetAnomalySubscriptions`: Retrieves the cost anomaly subscription objects for your account.
- `GetCostAndUsage` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetCostAndUsage`: Retrieves cost and usage metrics for your account.
- `GetCostAndUsageWithResources` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetCostAndUsageWithResources`: Retrieves cost and usage metrics with resources for your account.
- `GetCostCategories` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetCostCategories`: Retrieves an array of Cost Category names and values incurred cost.
- `GetCostForecast` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetCostForecast`: Retrieves a forecast for how much Amazon Web Services predicts that you will spend over the…
- `GetDimensionValues` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetDimensionValues`: Retrieves all available filter values for a specified filter over a period of time.
- `GetReservationCoverage` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetReservationCoverage`: Retrieves the reservation coverage for your account, which you can use to see how much of your…
- `GetReservationPurchaseRecommendation` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetReservationPurchaseRecommendation`: Gets recommendations for reservation purchases.
- `GetReservationUtilization` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetReservationUtilization`: Retrieves the reservation utilization for your account.
- `GetRightsizingRecommendation` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetRightsizingRecommendation`: Creates recommendations that help you save cost by identifying idle and underutilized Amazon EC2…
- `GetSavingsPlanPurchaseRecommendationDetails` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetSavingsPlanPurchaseRecommendationDetails`: Retrieves the details for a Savings Plan recommendation.
- `GetSavingsPlansCoverage` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetSavingsPlansCoverage`: Retrieves the Savings Plans covered for your account.
- `GetSavingsPlansPurchaseRecommendation` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetSavingsPlansPurchaseRecommendation`: Retrieves the Savings Plans recommendations for your account.
- `GetSavingsPlansUtilization` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetSavingsPlansUtilization`: Retrieves the Savings Plans utilization for your account across date ranges with daily or monthly…
- `GetSavingsPlansUtilizationDetails` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetSavingsPlansUtilizationDetails`: Retrieves attribute data along with aggregate utilization and savings data for a given time period.
- `GetTags` — `POST /#X-Amz-Target=AWSInsightsIndexService.GetTags`: Queries for available tag keys and tag values for a specified period.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-ce-2017-10-25-openapi/`.
