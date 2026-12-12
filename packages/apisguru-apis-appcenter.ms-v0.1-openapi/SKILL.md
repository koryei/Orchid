---
name: apisguru-apis-appcenter-ms-v0-1-openapi
description: Call the App Center Client API (version v0.1, 352 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-appcenter.ms-v0.1-openapi. Use when a task mentions App Center Client or operations such as testgdprExportAccounts, testgdprExportAccount, testgdprExportFeatureFlag.
---

# App Center Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the App Center Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-appcenter.ms-v0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-appcenter.ms-v0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.appcenter.ms`.
4. Authentication: API key (`APIToken`), HTTP Basic (`Basic`).

## Operations (25 of 352 shown)

- `testgdprExportAccounts` — `GET /v0.1/account/test/export`: Lists all the endpoints available for Test accounts data
- `testgdprExportAccount` — `GET /v0.1/account/test/export/accounts`: Lists account data
- `testgdprExportFeatureFlag` — `GET /v0.1/account/test/export/featureFlags`: Lists feature flag data
- `organizationslistAdministered` — `GET /v0.1/administeredOrgs`: Returns a list organizations in which the requesting user is an admin
- `userApiTokenslist` — `GET /v0.1/api_tokens`: Returns api tokens for the authenticated user
- `userApiTokensnew` — `POST /v0.1/api_tokens`: Creates a new User API token
- `userApiTokensdelete` — `DELETE /v0.1/api_tokens/{api_token_id}`: Delete the user apitoken object with the specific id
- `appslist` — `GET /v0.1/apps`: Returns a list of apps
- `appscreate` — `POST /v0.1/apps`: Creates a new app and returns it to the caller
- `appsget` — `GET /v0.1/apps/{owner_name}/{app_name}`: Return a specific app with the given app name which belongs to the given owner.
- `appsdelete` — `DELETE /v0.1/apps/{owner_name}/{app_name}`: Delete an app
- `appsupdate` — `PATCH /v0.1/apps/{owner_name}/{app_name}`: Partially updates a single app
- `AnalyticsDeviceCounts` — `GET /v0.1/apps/{owner_name}/{app_name}/analytics/active_device_counts`: Count of active devices by interval in the time range.
- `AnalyticsListAudiences` — `GET /v0.1/apps/{owner_name}/{app_name}/analytics/audiences`: Get list of audiences.
- `AnalyticsTestAudience` — `POST /v0.1/apps/{owner_name}/{app_name}/analytics/audiences/definition/test`: Tests audience definition.
- `AnalyticsListCustomProperties` — `GET /v0.1/apps/{owner_name}/{app_name}/analytics/audiences/metadata/custom_properties`: Get list of custom properties.
- `AnalyticsListDeviceProperties` — `GET /v0.1/apps/{owner_name}/{app_name}/analytics/audiences/metadata/device_properties`: Get list of device properties.
- `AnalyticsListDevicePropertyValues` — `GET /v0.1/apps/{owner_name}/{app_name}/analytics/audiences/metadata/device_properties/{property_name}/values`: Get list of device property values.
- `AnalyticsGetAudience` — `GET /v0.1/apps/{owner_name}/{app_name}/analytics/audiences/{audience_name}`: Gets audience definition.
- `AnalyticsCreateOrUpdateAudience` — `PUT /v0.1/apps/{owner_name}/{app_name}/analytics/audiences/{audience_name}`: Creates or updates audience definition.
- `AnalyticsDeleteAudience` — `DELETE /v0.1/apps/{owner_name}/{app_name}/analytics/audiences/{audience_name}`: Deletes audience definition.
- `AnalyticsAudienceNameExists` — `HEAD /v0.1/apps/{owner_name}/{app_name}/analytics/audiences/{audience_name}`: Returns whether audience definition exists.
- `AnalyticsCrashCounts` — `GET /v0.1/apps/{owner_name}/{app_name}/analytics/crash_counts`: Available for UWP apps only.
- `AnalyticsCrashGroupsTotals` — `POST /v0.1/apps/{owner_name}/{app_name}/analytics/crash_groups`: Overall crashes and affected users count of the selected crash groups with selected versions.
- `AnalyticsCrashGroupCounts` — `GET /v0.1/apps/{owner_name}/{app_name}/analytics/crash_groups/{crash_group_id}/crash_counts`: Available for UWP apps only.

## Verify

Run `bun test` inside `packages/apisguru-apis-appcenter.ms-v0.1-openapi/`.
