---
name: apisguru-apis-googleapis-com-displayvideo-v3-openapi
description: Call the Display & Video 360 API API (version v3, 151 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-displayvideo-v3-openapi. Use when a task mentions Display & Video 360 API or operations such as displayvideo.media.download, displayvideo.media.upload, displayvideo.advertisers.list.
---

# Display & Video 360 API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Display & Video 360 API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-displayvideo-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-displayvideo-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://displayvideo.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 151 shown)

- `displayvideo.media.download` — `GET /download/{resourceName}`: Downloads media.
- `displayvideo.media.upload` — `POST /media/{resourceName}`: Uploads media.
- `displayvideo.advertisers.list` — `GET /v3/advertisers`: Lists advertisers that are accessible to the current user.
- `displayvideo.advertisers.create` — `POST /v3/advertisers`: Creates a new advertiser.
- `displayvideo.advertisers.get` — `GET /v3/advertisers/{advertiserId}`: Gets an advertiser.
- `displayvideo.advertisers.delete` — `DELETE /v3/advertisers/{advertiserId}`: Deletes an advertiser.
- `displayvideo.advertisers.patch` — `PATCH /v3/advertisers/{advertiserId}`: Updates an existing advertiser.
- `displayvideo.advertisers.adGroupAds.list` — `GET /v3/advertisers/{advertiserId}/adGroupAds`: Lists ad group ads.
- `displayvideo.advertisers.adGroupAds.get` — `GET /v3/advertisers/{advertiserId}/adGroupAds/{adGroupAdId}`: Gets an ad group ad.
- `displayvideo.advertisers.adGroups.list` — `GET /v3/advertisers/{advertiserId}/adGroups`: Lists ad groups.
- `displayvideo.advertisers.adGroups.get` — `GET /v3/advertisers/{advertiserId}/adGroups/{adGroupId}`: Gets an ad group.
- `displayvideo.advertisers.adGroups.targetingTypes.assignedTargetingOptions.list` — `GET /v3/advertisers/{advertiserId}/adGroups/{adGroupId}/targetingTypes/{targetingType}/assignedTargetingOptions`: Lists the targeting options assigned to an ad group.
- `displayvideo.advertisers.adGroups.targetingTypes.assignedTargetingOptions.get` — `GET /v3/advertisers/{advertiserId}/adGroups/{adGroupId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}`: Gets a single targeting option assigned to an ad group.
- `displayvideo.advertisers.adGroups.bulkListAdGroupAssignedTargetingOptions` — `GET /v3/advertisers/{advertiserId}/adGroups:bulkListAdGroupAssignedTargetingOptions`: Lists assigned targeting options for multiple ad groups across targeting types.
- `displayvideo.advertisers.assets.upload` — `POST /v3/advertisers/{advertiserId}/assets`: Uploads an asset.
- `displayvideo.advertisers.campaigns.list` — `GET /v3/advertisers/{advertiserId}/campaigns`: Lists campaigns in an advertiser.
- `displayvideo.advertisers.campaigns.create` — `POST /v3/advertisers/{advertiserId}/campaigns`: Creates a new campaign.
- `displayvideo.advertisers.campaigns.get` — `GET /v3/advertisers/{advertiserId}/campaigns/{campaignId}`: Gets a campaign.
- `displayvideo.advertisers.campaigns.delete` — `DELETE /v3/advertisers/{advertiserId}/campaigns/{campaignId}`: Permanently deletes a campaign.
- `displayvideo.advertisers.campaigns.patch` — `PATCH /v3/advertisers/{advertiserId}/campaigns/{campaignId}`: Updates an existing campaign.
- `displayvideo.advertisers.campaigns.targetingTypes.assignedTargetingOptions.list` — `GET /v3/advertisers/{advertiserId}/campaigns/{campaignId}/targetingTypes/{targetingType}/assignedTargetingOptions`: Lists the targeting options assigned to a campaign for a specified targeting type.
- `displayvideo.advertisers.campaigns.targetingTypes.assignedTargetingOptions.get` — `GET /v3/advertisers/{advertiserId}/campaigns/{campaignId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}`: Gets a single targeting option assigned to a campaign.
- `displayvideo.advertisers.campaigns.listAssignedTargetingOptions` — `GET /v3/advertisers/{advertiserId}/campaigns/{campaignId}:listAssignedTargetingOptions`: Lists assigned targeting options of a campaign across targeting types.
- `displayvideo.advertisers.channels.list` — `GET /v3/advertisers/{advertiserId}/channels`: Lists channels for a partner or advertiser.
- `displayvideo.advertisers.channels.create` — `POST /v3/advertisers/{advertiserId}/channels`: Creates a new channel.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-displayvideo-v3-openapi/`.
