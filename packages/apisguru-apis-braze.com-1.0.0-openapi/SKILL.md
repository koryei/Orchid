---
name: apisguru-apis-braze-com-1-0-0-openapi
description: Call the Braze Endpoints API (version 1.0.0, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-braze.com-1.0.0-openapi. Use when a task mentions Braze Endpoints or operations such as campaignAnalytics, campaignDetails, campaignList.
---

# Braze Endpoints

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Braze Endpoints API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-braze.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-braze.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://rest.iad-01.braze.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 31 shown)

- `campaignAnalytics` — `GET /campaigns/data_series`: Campaign Analytics
- `campaignDetails` — `GET /campaigns/details`: Campaign Details
- `campaignList` — `GET /campaigns/list`: Campaign List
- `canvasDataSeriesAnalytics` — `GET /canvas/data_series`: Canvas Data Series Analytics
- `canvasDataAnalyticsSummary` — `GET /canvas/data_summary`: Canvas Data Analytics Summary
- `canvasDetails` — `GET /canvas/details`: Canvas Details
- `canvasList` — `GET /canvas/list`: Canvas List
- `scheduleApiTriggeredCanvases` — `POST /canvas/trigger/schedule/create`: Schedule API Triggered Canvases
- `seeContentBlockInformation` — `GET /content_blocks/info`: See Content Block Information
- `listAvailableContentBlocks` — `GET /content_blocks/list`: List Available Content Blocks
- `queryHardBouncedEmails` — `GET /email/hard_bounces`: Query Hard Bounced Emails
- `queryListOfUnsubscribedEmailAddresses` — `GET /email/unsubscribes`: Query List of Unsubscribed Email Addresses
- `customEventsAnalytics` — `GET /events/data_series`: Custom Events Analytics
- `customEventsList` — `GET /events/list`: Custom Events List
- `newsFeedCardAnalytics` — `GET /feed/data_series`: News Feed Card Analytics
- `newsFeedCardsDetails` — `GET /feed/details`: News Feed Cards Details
- `newsFeedCardsList` — `GET /feed/list`: News Feed Cards List
- `dailyActiveUsersByDate` — `GET /kpi/dau/data_series`: Daily Active Users by Date
- `monthlyActiveUsersForLast30Days` — `GET /kpi/mau/data_series`: Monthly Active Users for Last 30 Days
- `dailyNewUsersByDate` — `GET /kpi/new_users/data_series`: Daily New Users by Date
- `kpIsForDailyAppUninstallsByDate` — `GET /kpi/uninstalls/data_series`: KPIs for Daily App Uninstalls by Date
- `getUpcomingScheduledCampaignsAndCanvases` — `GET /messages/scheduled_broadcasts`: Get Upcoming Scheduled Campaigns and Canvases
- `segmentAnalytics` — `GET /segments/data_series`: Segment Analytics
- `segmentDetails` — `GET /segments/details`: Segment Details
- `segmentList` — `GET /segments/list`: Segment List

## Verify

Run `bun test` inside `packages/apisguru-apis-braze.com-1.0.0-openapi/`.
