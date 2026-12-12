---
name: apisguru-apis-googleapis-com-displayvideo-v1-openapi
description: Call the Display & Video 360 API API (version v1, 140 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-displayvideo-v1-openapi. Use when a task mentions Display & Video 360 API or operations such as displayvideo.media.download, displayvideo.media.upload, displayvideo.advertisers.list.
---

# Display & Video 360 API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Display & Video 360 API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-displayvideo-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-displayvideo-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://displayvideo.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 140 shown)

- `displayvideo.media.download` — `GET /download/{resourceName}`: Downloads media.
- `displayvideo.media.upload` — `POST /media/{resourceName}`: Uploads media.
- `displayvideo.advertisers.list` — `GET /v1/advertisers`: Lists advertisers that are accessible to the current user.
- `displayvideo.advertisers.create` — `POST /v1/advertisers`: Creates a new advertiser.
- `displayvideo.advertisers.get` — `GET /v1/advertisers/{advertiserId}`: Gets an advertiser.
- `displayvideo.advertisers.delete` — `DELETE /v1/advertisers/{advertiserId}`: Deletes an advertiser.
- `displayvideo.advertisers.patch` — `PATCH /v1/advertisers/{advertiserId}`: Updates an existing advertiser.
- `displayvideo.advertisers.assets.upload` — `POST /v1/advertisers/{advertiserId}/assets`: Uploads an asset.
- `displayvideo.advertisers.campaigns.list` — `GET /v1/advertisers/{advertiserId}/campaigns`: Lists campaigns in an advertiser.
- `displayvideo.advertisers.campaigns.create` — `POST /v1/advertisers/{advertiserId}/campaigns`: Creates a new campaign.
- `displayvideo.advertisers.campaigns.get` — `GET /v1/advertisers/{advertiserId}/campaigns/{campaignId}`: Gets a campaign.
- `displayvideo.advertisers.campaigns.delete` — `DELETE /v1/advertisers/{advertiserId}/campaigns/{campaignId}`: Permanently deletes a campaign.
- `displayvideo.advertisers.campaigns.patch` — `PATCH /v1/advertisers/{advertiserId}/campaigns/{campaignId}`: Updates an existing campaign.
- `displayvideo.advertisers.campaigns.targetingTypes.assignedTargetingOptions.list` — `GET /v1/advertisers/{advertiserId}/campaigns/{campaignId}/targetingTypes/{targetingType}/assignedTargetingOptions`: Lists the targeting options assigned to a campaign for a specified targeting type.
- `displayvideo.advertisers.campaigns.targetingTypes.assignedTargetingOptions.get` — `GET /v1/advertisers/{advertiserId}/campaigns/{campaignId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}`: Gets a single targeting option assigned to a campaign.
- `displayvideo.advertisers.campaigns.bulkListCampaignAssignedTargetingOptions` — `GET /v1/advertisers/{advertiserId}/campaigns/{campaignId}:bulkListCampaignAssignedTargetingOptions`: Lists assigned targeting options of a campaign across targeting types.
- `displayvideo.advertisers.channels.list` — `GET /v1/advertisers/{advertiserId}/channels`: Lists channels for a partner or advertiser.
- `displayvideo.advertisers.channels.create` — `POST /v1/advertisers/{advertiserId}/channels`: Creates a new channel.
- `displayvideo.advertisers.channels.patch` — `PATCH /v1/advertisers/{advertiserId}/channels/{channelId}`: Updates a channel.
- `displayvideo.advertisers.channels.sites.list` — `GET /v1/advertisers/{advertiserId}/channels/{channelId}/sites`: Lists sites in a channel.
- `displayvideo.advertisers.channels.sites.delete` — `DELETE /v1/advertisers/{advertiserId}/channels/{channelId}/sites/{urlOrAppId}`: Deletes a site from a channel.
- `displayvideo.advertisers.channels.sites.bulkEdit` — `POST /v1/advertisers/{advertiserId}/channels/{channelId}/sites:bulkEdit`: Bulk edits sites under a single channel.
- `displayvideo.advertisers.channels.sites.replace` — `POST /v1/advertisers/{advertiserId}/channels/{channelId}/sites:replace`: Replaces all of the sites under a single channel.
- `displayvideo.advertisers.creatives.list` — `GET /v1/advertisers/{advertiserId}/creatives`: Lists creatives in an advertiser.
- `displayvideo.advertisers.creatives.create` — `POST /v1/advertisers/{advertiserId}/creatives`: Creates a new creative.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-displayvideo-v1-openapi/`.
