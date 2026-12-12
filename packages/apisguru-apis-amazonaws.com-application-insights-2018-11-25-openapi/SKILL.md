---
name: apisguru-apis-amazonaws-com-application-insights-2018-11-2-a80ca
description: Call the Amazon CloudWatch Application Insights API (version 2018-11-25, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-application-insights-2018-11-25-openapi. Use when a task mentions Amazon CloudWatch Application Insights or operations such as AddWorkload, CreateApplication, CreateComponent.
---

# Amazon CloudWatch Application Insights

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CloudWatch Application Insights API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-application-insights-2018-11-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-application-insights-2018-11-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://applicationinsights.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 33 shown)

- `AddWorkload` — `POST /#X-Amz-Target=EC2WindowsBarleyService.AddWorkload`: Adds a workload to a component.
- `CreateApplication` — `POST /#X-Amz-Target=EC2WindowsBarleyService.CreateApplication`: Adds an application that is created from a resource group.
- `CreateComponent` — `POST /#X-Amz-Target=EC2WindowsBarleyService.CreateComponent`: Creates a custom component by grouping similar standalone instances to monitor.
- `CreateLogPattern` — `POST /#X-Amz-Target=EC2WindowsBarleyService.CreateLogPattern`: Adds an log pattern to a LogPatternSet .
- `DeleteApplication` — `POST /#X-Amz-Target=EC2WindowsBarleyService.DeleteApplication`: Removes the specified application from monitoring.
- `DeleteComponent` — `POST /#X-Amz-Target=EC2WindowsBarleyService.DeleteComponent`: Ungroups a custom component.
- `DeleteLogPattern` — `POST /#X-Amz-Target=EC2WindowsBarleyService.DeleteLogPattern`: Removes the specified log pattern from a LogPatternSet .
- `DescribeApplication` — `POST /#X-Amz-Target=EC2WindowsBarleyService.DescribeApplication`: Describes the application.
- `DescribeComponent` — `POST /#X-Amz-Target=EC2WindowsBarleyService.DescribeComponent`: Describes a component and lists the resources that are grouped together in a component.
- `DescribeComponentConfiguration` — `POST /#X-Amz-Target=EC2WindowsBarleyService.DescribeComponentConfiguration`: Describes the monitoring configuration of the component.
- `DescribeComponentConfigurationRecommendation` — `POST /#X-Amz-Target=EC2WindowsBarleyService.DescribeComponentConfigurationRecommendation`: Describes the recommended monitoring configuration of the component.
- `DescribeLogPattern` — `POST /#X-Amz-Target=EC2WindowsBarleyService.DescribeLogPattern`: Describe a specific log pattern from a LogPatternSet .
- `DescribeObservation` — `POST /#X-Amz-Target=EC2WindowsBarleyService.DescribeObservation`: Describes an anomaly or error with the application.
- `DescribeProblem` — `POST /#X-Amz-Target=EC2WindowsBarleyService.DescribeProblem`: Describes an application problem.
- `DescribeProblemObservations` — `POST /#X-Amz-Target=EC2WindowsBarleyService.DescribeProblemObservations`: Describes the anomalies or errors associated with the problem.
- `DescribeWorkload` — `POST /#X-Amz-Target=EC2WindowsBarleyService.DescribeWorkload`: Describes a workload and its configuration.
- `ListApplications` — `POST /#X-Amz-Target=EC2WindowsBarleyService.ListApplications`: Lists the IDs of the applications that you are monitoring.
- `ListComponents` — `POST /#X-Amz-Target=EC2WindowsBarleyService.ListComponents`: Lists the auto-grouped, standalone, and custom components of the application.
- `ListConfigurationHistory` — `POST /#X-Amz-Target=EC2WindowsBarleyService.ListConfigurationHistory`: Lists the INFO, WARN, and ERROR events for periodic configuration updates performed by Application…
- `ListLogPatternSets` — `POST /#X-Amz-Target=EC2WindowsBarleyService.ListLogPatternSets`: Lists the log pattern sets in the specific application.
- `ListLogPatterns` — `POST /#X-Amz-Target=EC2WindowsBarleyService.ListLogPatterns`: Lists the log patterns in the specific log LogPatternSet .
- `ListProblems` — `POST /#X-Amz-Target=EC2WindowsBarleyService.ListProblems`: Lists the problems with your application.
- `ListTagsForResource` — `POST /#X-Amz-Target=EC2WindowsBarleyService.ListTagsForResource`: Retrieve a list of the tags (keys and values) that are associated with a specified application.
- `ListWorkloads` — `POST /#X-Amz-Target=EC2WindowsBarleyService.ListWorkloads`: Lists the workloads that are configured on a given component.
- `RemoveWorkload` — `POST /#X-Amz-Target=EC2WindowsBarleyService.RemoveWorkload`: Remove workload from a component.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-application-insights-2018-11-25-openapi/`.
