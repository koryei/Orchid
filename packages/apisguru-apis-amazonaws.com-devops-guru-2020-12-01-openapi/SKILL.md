---
name: apisguru-apis-amazonaws-com-devops-guru-2020-12-01-openapi
description: Call the Amazon DevOps Guru API (version 2020-12-01, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-devops-guru-2020-12-01-openapi. Use when a task mentions Amazon DevOps Guru or operations such as AddNotificationChannel, ListNotificationChannels, DescribeInsight.
---

# Amazon DevOps Guru

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon DevOps Guru API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-devops-guru-2020-12-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-devops-guru-2020-12-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://devops-guru.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 31 shown)

- `AddNotificationChannel` — `PUT /channels`: Adds a notification channel to DevOps Guru.
- `ListNotificationChannels` — `POST /channels`: Returns a list of notification channels configured for DevOps Guru.
- `DescribeInsight` — `GET /insights/{Id}`: Returns details about an insight that you specify using its ID.
- `DeleteInsight` — `DELETE /insights/{Id}`: Deletes the insight along with the associated anomalies, events and recommendations.
- `DescribeAccountHealth` — `GET /accounts/health`: Returns the number of open reactive insights, the number of open proactive insights, and the…
- `DescribeAccountOverview` — `POST /accounts/overview`: For the time range passed in, returns the number of open reactive insight that were created, the…
- `DescribeAnomaly` — `GET /anomalies/{Id}`: Returns details about an anomaly that you specify using its ID.
- `UpdateEventSourcesConfig` — `PUT /event-sources`: Enables or disables integration with a service that can be integrated with DevOps Guru.
- `DescribeEventSourcesConfig` — `POST /event-sources`: Returns the integration status of services that are integrated with DevOps Guru as Consumer via…
- `PutFeedback` — `PUT /feedback`: Collects customer feedback about the specified insight.
- `DescribeFeedback` — `POST /feedback`: Returns the most recent feedback submitted in the current Amazon Web Services account and Region.
- `DescribeOrganizationHealth` — `POST /organization/health`: Returns active insights, predictive insights, and resource hours analyzed in last hour.
- `DescribeOrganizationOverview` — `POST /organization/overview`: Returns an overview of your organization's history based on the specified time range.
- `DescribeOrganizationResourceCollectionHealth` — `POST /organization/health/resource-collection`: Provides an overview of your system's health.
- `DescribeResourceCollectionHealth` — `GET /accounts/health/resource-collection/{ResourceCollectionType}`: Returns the number of open proactive insights, open reactive insights, and the Mean Time to…
- `DescribeServiceIntegration` — `GET /service-integrations`: Returns the integration status of services that are integrated with DevOps Guru.
- `UpdateServiceIntegration` — `PUT /service-integrations`: Enables or disables integration with a service that can be integrated with DevOps Guru.
- `GetCostEstimation` — `GET /cost-estimation`: Returns an estimate of the monthly cost for DevOps Guru to analyze your Amazon Web Services…
- `StartCostEstimation` — `PUT /cost-estimation`: Starts the creation of an estimate of the monthly cost to analyze your Amazon Web Services…
- `GetResourceCollection` — `GET /resource-collections/{ResourceCollectionType}`: Returns lists Amazon Web Services resources that are of the specified resource collection type.
- `ListAnomaliesForInsight` — `POST /anomalies/insight/{InsightId}`: Returns a list of the anomalies that belong to an insight that you specify using its ID.
- `ListAnomalousLogGroups` — `POST /list-log-anomalies`: Returns the list of log groups that contain log anomalies.
- `ListEvents` — `POST /events`: Returns a list of the events emitted by the resources that are evaluated by DevOps Guru.
- `ListInsights` — `POST /insights`: Returns a list of insights in your Amazon Web Services account.
- `ListMonitoredResources` — `POST /monitoredResources`: Returns the list of all log groups that are being monitored and tagged by DevOps Guru.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-devops-guru-2020-12-01-openapi/`.
