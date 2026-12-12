---
name: apisguru-apis-mist-com-0-37-7-openapi
description: Call the Mist API API (version 0.37.7, 779 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mist.com-0.37.7-openapi. Use when a task mentions Mist API or operations such as listAlarmDefinitions, listApChannels, listApLedDefinition.
---

# Mist API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Mist API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mist.com-0.37.7-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mist.com-0.37.7-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mist.com`.
4. Authentication: API key (`apiToken`), HTTP Basic (`basicAuth`).

## Operations (25 of 779 shown)

- `listAlarmDefinitions` — `GET /api/v1/const/alarm_defs`: listAlarmDefinitions
- `listApChannels` — `GET /api/v1/const/ap_channels`: listApChannels
- `listApLedDefinition` — `GET /api/v1/const/ap_led_status`: listApLedDefinition
- `listApplications` — `GET /api/v1/const/applications`: listApplications
- `listCallEventsDefinitions` — `GET /api/v1/const/call_events`: listCallEventsDefinitions
- `listClientEventsDefinitions` — `GET /api/v1/const/client_events`: listClientEventsDefinitions
- `listCountryCodes` — `GET /api/v1/const/countries`: listCountryCodes
- `getGatawayDefaultConfig` — `GET /api/v1/const/default_gateway_config`: getGatawayDefaultConfig
- `listDeviceEventsDefinitions` — `GET /api/v1/const/device_events`: listDeviceEventsDefinitions
- `listDeviceModels` — `GET /api/v1/const/device_models`: listDeviceModels
- `listSiteAvailableInsightMetrics` — `GET /api/v1/const/insight_metrics`: listSiteAvailableInsightMetrics
- `listSiteLanguages` — `GET /api/v1/const/languages`: listSiteLanguages
- `listMxEdgeEventsDefinitions` — `GET /api/v1/const/mxedge_events`: listMxEdgeEventsDefinitions
- `listMxEdgeModels` — `GET /api/v1/const/mxedge_models`: listMxEdgeModels
- `listTrafficTypes` — `GET /api/v1/const/traffic_types`: listTrafficTypes
- `listInstallerAlarmTemplates` — `GET /api/v1/installer/orgs/{org_id}/alarmtemplates`: listInstallerAlarmTemplates
- `listInstallerDeviceProfiles` — `GET /api/v1/installer/orgs/{org_id}/deviceprofiles`: listInstallerDeviceProfiles
- `listInstallerListOfRenctlyClaimedDevices` — `GET /api/v1/installer/orgs/{org_id}/devices`: listInstallerListOfRenctlyClaimedDevices
- `claimInstallerDevices` — `POST /api/v1/installer/orgs/{org_id}/devices`: claimInstallerDevices
- `provisionInstallerDevices` — `PUT /api/v1/installer/orgs/{org_id}/devices/{device_mac}`: provisionInstallerDevices
- `unassignInstallerRecentlyClaimedDevice` — `DELETE /api/v1/installer/orgs/{org_id}/devices/{device_mac}`: unassignInstallerRecentlyClaimedDevice
- `startInstallerLocateDevice` — `POST /api/v1/installer/orgs/{org_id}/devices/{device_mac}/locate`: startInstallerLocateDevice
- `stopInstallerLocateDevice` — `POST /api/v1/installer/orgs/{org_id}/devices/{device_mac}/unlocate`: stopInstallerLocateDevice
- `addInstallerDeviceImage` — `POST /api/v1/installer/orgs/{org_id}/devices/{device_mac}/{image_name}`: addInstallerDeviceImage
- `deleteInstallerDeviceImage` — `DELETE /api/v1/installer/orgs/{org_id}/devices/{device_mac}/{image_name}`: deleteInstallerDeviceImage

## Verify

Run `bun test` inside `packages/apisguru-apis-mist.com-0.37.7-openapi/`.
