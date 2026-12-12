---
name: apisguru-apis-meraki-com-1-32-0-openapi
description: Call the Meraki Dashboard API API (version 1.32.0, 616 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-meraki.com-1.32.0-openapi. Use when a task mentions Meraki Dashboard API or operations such as getAdministeredIdentitiesMe, getDevice, updateDevice.
---

# Meraki Dashboard API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Meraki Dashboard API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-meraki.com-1.32.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-meraki.com-1.32.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.meraki.com/api/v1`.
4. Authentication: API key (`merakiapikey`).

## Operations (25 of 616 shown)

- `getAdministeredIdentitiesMe` — `GET /administered/identities/me`: Returns the identity of the current user.
- `getDevice` — `GET /devices/{serial}`: Return a single device
- `updateDevice` — `PUT /devices/{serial}`: Update the attributes of a device
- `getDeviceApplianceDhcpSubnets` — `GET /devices/{serial}/appliance/dhcp/subnets`: Return the DHCP subnet information for an appliance
- `getDeviceAppliancePerformance` — `GET /devices/{serial}/appliance/performance`: Return the performance score for a single MX
- `getDeviceAppliancePrefixesDelegated` — `GET /devices/{serial}/appliance/prefixes/delegated`: Return current delegated IPv6 prefixes on an appliance.
- `getDeviceAppliancePrefixesDelegatedVlanAssignments` — `GET /devices/{serial}/appliance/prefixes/delegated/vlanAssignments`: Return prefixes assigned to all IPv6 enabled VLANs on an appliance.
- `getDeviceApplianceUplinksSettings` — `GET /devices/{serial}/appliance/uplinks/settings`: Return the uplink settings for an MX appliance
- `updateDeviceApplianceUplinksSettings` — `PUT /devices/{serial}/appliance/uplinks/settings`: Update the uplink settings for an MX appliance
- `createDeviceApplianceVmxAuthenticationToken` — `POST /devices/{serial}/appliance/vmx/authenticationToken`: Generate a new vMX authentication token
- `blinkDeviceLeds` — `POST /devices/{serial}/blinkLeds`: Blink the LEDs on a device
- `getDeviceCameraAnalyticsLive` — `GET /devices/{serial}/camera/analytics/live`: Returns live state from camera of analytics zones
- `getDeviceCameraAnalyticsOverview` — `GET /devices/{serial}/camera/analytics/overview`: Returns an overview of aggregate analytics data for a timespan
- `getDeviceCameraAnalyticsRecent` — `GET /devices/{serial}/camera/analytics/recent`: Returns most recent record for analytics zones
- `getDeviceCameraAnalyticsZones` — `GET /devices/{serial}/camera/analytics/zones`: Returns all configured analytic zones for this camera
- `getDeviceCameraAnalyticsZoneHistory` — `GET /devices/{serial}/camera/analytics/zones/{zoneId}/history`: Return historical records for analytic zones
- `getDeviceCameraCustomAnalytics` — `GET /devices/{serial}/camera/customAnalytics`: Return custom analytics settings for a camera
- `updateDeviceCameraCustomAnalytics` — `PUT /devices/{serial}/camera/customAnalytics`: Update custom analytics settings for a camera
- `generateDeviceCameraSnapshot` — `POST /devices/{serial}/camera/generateSnapshot`: Generate a snapshot of what the camera sees at the specified time and return a link to that image.
- `getDeviceCameraQualityAndRetention` — `GET /devices/{serial}/camera/qualityAndRetention`: Returns quality and retention settings for the given camera
- `updateDeviceCameraQualityAndRetention` — `PUT /devices/{serial}/camera/qualityAndRetention`: Update quality and retention settings for the given camera
- `getDeviceCameraSense` — `GET /devices/{serial}/camera/sense`: Returns sense settings for a given camera
- `updateDeviceCameraSense` — `PUT /devices/{serial}/camera/sense`: Update sense settings for the given camera
- `getDeviceCameraSenseObjectDetectionModels` — `GET /devices/{serial}/camera/sense/objectDetectionModels`: Returns the MV Sense object detection model list for the given camera
- `getDeviceCameraVideoSettings` — `GET /devices/{serial}/camera/video/settings`: Returns video settings for the given camera

## Verify

Run `bun test` inside `packages/apisguru-apis-meraki.com-1.32.0-openapi/`.
