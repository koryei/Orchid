---
name: apisguru-apis-googleapis-com-monitoring-v3-openapi
description: Call the Cloud Monitoring API API (version v3, 32 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-monitoring-v3-openapi. Use when a task mentions Cloud Monitoring API or operations such as monitoring.uptimeCheckIps.list, monitoring.services.serviceLevelObjectives.get, monitoring.projects.groups.update.
---

# Cloud Monitoring API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Monitoring API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-monitoring-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-monitoring-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://monitoring.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 32 shown)

- `monitoring.uptimeCheckIps.list` — `GET /v3/uptimeCheckIps`: Returns the list of IP addresses that checkers run from
- `monitoring.services.serviceLevelObjectives.get` — `GET /v3/{name}`: Get a ServiceLevelObjective by name.
- `monitoring.projects.groups.update` — `PUT /v3/{name}`: Updates an existing group.
- `monitoring.services.serviceLevelObjectives.delete` — `DELETE /v3/{name}`: Delete the given ServiceLevelObjective.
- `monitoring.services.serviceLevelObjectives.patch` — `PATCH /v3/{name}`: Update the given ServiceLevelObjective.
- `monitoring.projects.alertPolicies.list` — `GET /v3/{name}/alertPolicies`: Lists the existing alerting policies for the workspace.
- `monitoring.projects.alertPolicies.create` — `POST /v3/{name}/alertPolicies`: Creates a new alerting policy.Design your application to single-thread API calls that modify the…
- `monitoring.projects.collectdTimeSeries.create` — `POST /v3/{name}/collectdTimeSeries`: Cloud Monitoring Agent only: Creates a new time series.This method is only for use by the Cloud…
- `monitoring.projects.groups.list` — `GET /v3/{name}/groups`: Lists the existing groups.
- `monitoring.projects.groups.create` — `POST /v3/{name}/groups`: Creates a new group.
- `monitoring.projects.groups.members.list` — `GET /v3/{name}/members`: Lists the monitored resources that are members of a group.
- `monitoring.projects.metricDescriptors.list` — `GET /v3/{name}/metricDescriptors`: Lists metric descriptors that match a filter.
- `monitoring.projects.metricDescriptors.create` — `POST /v3/{name}/metricDescriptors`: Creates a new metric descriptor.
- `monitoring.projects.monitoredResourceDescriptors.list` — `GET /v3/{name}/monitoredResourceDescriptors`: Lists monitored resource descriptors that match a filter.
- `monitoring.projects.notificationChannelDescriptors.list` — `GET /v3/{name}/notificationChannelDescriptors`: Lists the descriptors for supported channel types.
- `monitoring.projects.notificationChannels.list` — `GET /v3/{name}/notificationChannels`: Lists the notification channels that have been created for the project.
- `monitoring.projects.notificationChannels.create` — `POST /v3/{name}/notificationChannels`: Creates a new notification channel, representing a single notification endpoint such as an email…
- `monitoring.projects.timeSeries.list` — `GET /v3/{name}/timeSeries`: Lists time series that match a filter.
- `monitoring.projects.timeSeries.create` — `POST /v3/{name}/timeSeries`: Creates or adds data to one or more time series.
- `monitoring.projects.timeSeries.createService` — `POST /v3/{name}/timeSeries:createService`: Creates or adds data to one or more service time series.
- `monitoring.projects.timeSeries.query` — `POST /v3/{name}/timeSeries:query`: Queries time series using Monitoring Query Language.
- `monitoring.projects.notificationChannels.getVerificationCode` — `POST /v3/{name}:getVerificationCode`: Requests a verification code for an already verified channel that can then be used in a call to…
- `monitoring.projects.notificationChannels.sendVerificationCode` — `POST /v3/{name}:sendVerificationCode`: Causes a verification code to be delivered to the channel.
- `monitoring.projects.notificationChannels.verify` — `POST /v3/{name}:verify`: Verifies a NotificationChannel by proving receipt of the code delivered to the channel as a result…
- `monitoring.services.serviceLevelObjectives.list` — `GET /v3/{parent}/serviceLevelObjectives`: List the ServiceLevelObjectives for the given Service.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-monitoring-v3-openapi/`.
