---
name: apisguru-apis-azure-com-mobileengagement-mobile-engagement-2c820
description: Call the Engagement.ManagementClient API (version 2014-12-01, 37 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-mobileengagement-mobile-engagement-2014-12-01-swagger. Use when a task mentions Engagement.ManagementClient or operations such as AppCollectionsList, AppCollectionsCheckNameAvailability, SupportedPlatformsList.
---

# Engagement.ManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Engagement.ManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-mobileengagement-mobile-engagement-2014-12-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-mobileengagement-mobile-engagement-2014-12-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 37 shown)

- `AppCollectionsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MobileEngagement/appCollections`: Lists app collections in a subscription.
- `AppCollectionsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.MobileEngagement/checkAppCollectionNameAvailability`: Checks availability of an app collection name in the Engagement domain.
- `SupportedPlatformsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MobileEngagement/supportedPlatforms`: Lists supported platforms for Engagement applications.
- `AppsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps`: Lists apps in an appCollection.
- `CampaignsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/campaigns/{kind}`: Get the list of campaigns.
- `CampaignsCreate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/campaigns/{kind}`: Create a push campaign (announcement, poll, data push or native push).
- `CampaignsTestNew` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/campaigns/{kind}/test`: Test a new campaign on a set of devices.
- `CampaignsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/campaigns/{kind}/{id}`: The Get campaign operation retrieves information about a previously created campaign.
- `CampaignsUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/campaigns/{kind}/{id}`: Update an existing push campaign (announcement, poll, data push or native push).
- `CampaignsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/campaigns/{kind}/{id}`: Delete a campaign previously created by a call to Create campaign.
- `CampaignsActivate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/campaigns/{kind}/{id}/activate`: Activate a campaign previously created by a call to Create campaign.
- `CampaignsFinish` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/campaigns/{kind}/{id}/finish`: Finish a push campaign previously activated by a call to Activate campaign.
- `CampaignsPush` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/campaigns/{kind}/{id}/push`: Push a previously saved campaign (created with Create campaign) to a set of devices.
- `CampaignsGetStatistics` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/campaigns/{kind}/{id}/statistics`: Get all the campaign statistics.
- `CampaignsSuspend` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/campaigns/{kind}/{id}/suspend`: Suspend a push campaign previously activated by a call to Activate campaign.
- `CampaignsTestSaved` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/campaigns/{kind}/{id}/test`: Test an existing campaign (created with Create campaign) on a set of devices.
- `CampaignsGetByName` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/campaignsByName/{kind}/{name}`: The Get campaign operation retrieves information about a previously created campaign.
- `DevicesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/devices`: Query the information associated to the devices running an application.
- `ExportTasksList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/devices/exportTasks`: Get the list of export tasks.
- `ExportTasksCreateActivitiesTask` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/devices/exportTasks/activities`: Creates a task to export activities.
- `ExportTasksCreateCrashesTask` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/devices/exportTasks/crashes`: Creates a task to export crashes.
- `ExportTasksCreateErrorsTask` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/devices/exportTasks/errors`: Creates a task to export errors.
- `ExportTasksCreateEventsTask` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/devices/exportTasks/events`: Creates a task to export events.
- `ExportTasksCreateFeedbackTaskByCampaign` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/devices/exportTasks/feedbackByCampaign`: Creates a task to export push campaign data for a set of campaigns.
- `ExportTasksCreateFeedbackTaskByDateRange` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement/appcollections/{appCollection}/apps/{appName}/devices/exportTasks/feedbackByDate`: Creates a task to export push campaign data for a date range.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-mobileengagement-mobile-engagement-2014-12-01-swagger/`.
