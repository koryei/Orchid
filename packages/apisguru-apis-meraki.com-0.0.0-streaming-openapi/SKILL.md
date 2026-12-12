---
name: apisguru-apis-meraki-com-0-0-0-streaming-openapi
description: Call the Meraki Dashboard API API (version 0.0.0-streaming, 248 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-meraki.com-0.0.0-streaming-openapi. Use when a task mentions Meraki Dashboard API or operations such as getDeviceCameraAnalyticsLive, getDeviceCameraAnalyticsOverview, getDeviceCameraAnalyticsRecent.
---

# Meraki Dashboard API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Meraki Dashboard API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-meraki.com-0.0.0-streaming-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-meraki.com-0.0.0-streaming-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.meraki.com/api/v0`.
4. Authentication: API key (`merakiapikey`).

## Operations (25 of 248 shown)

- `getDeviceCameraAnalyticsLive` — `GET /devices/{serial}/camera/analytics/live`: Returns live state from camera of analytics zones
- `getDeviceCameraAnalyticsOverview` — `GET /devices/{serial}/camera/analytics/overview`: Returns an overview of aggregate analytics data for a timespan
- `getDeviceCameraAnalyticsRecent` — `GET /devices/{serial}/camera/analytics/recent`: Returns most recent record for analytics zones
- `getDeviceCameraAnalyticsZones` — `GET /devices/{serial}/camera/analytics/zones`: Returns all configured analytic zones for this camera
- `getDeviceCameraAnalyticsZoneHistory` — `GET /devices/{serial}/camera/analytics/zones/{zoneId}/history`: Return historical records for analytic zones
- `getDeviceCameraVideoSettings` — `GET /devices/{serial}/camera/video/settings`: Returns video settings for the given camera
- `updateDeviceCameraVideoSettings` — `PUT /devices/{serial}/camera/video/settings`: Update video settings for the given camera
- `getDeviceCellularGatewaySettings` — `GET /devices/{serial}/cellularGateway/settings`: Show the LAN Settings of a MG
- `updateDeviceCellularGatewaySettings` — `PUT /devices/{serial}/cellularGateway/settings`: Update the LAN Settings for a single MG.
- `getDeviceCellularGatewaySettingsPortForwardingRules` — `GET /devices/{serial}/cellularGateway/settings/portForwardingRules`: Returns the port forwarding rules for a single MG.
- `updateDeviceCellularGatewaySettingsPortForwardingRules` — `PUT /devices/{serial}/cellularGateway/settings/portForwardingRules`: Updates the port forwarding rules for a single MG.
- `getDeviceClients` — `GET /devices/{serial}/clients`: List the clients of a device, up to a maximum of a month ago
- `cycleDeviceSwitchPorts` — `POST /devices/{serial}/switch/ports/cycle`: Cycle a set of switch ports
- `getDeviceSwitchPortStatuses` — `GET /devices/{serial}/switchPortStatuses`: Return the status for all the ports of a switch
- `getDeviceSwitchPortStatusesPackets` — `GET /devices/{serial}/switchPortStatuses/packets`: Return the packet counters for all the ports of a switch
- `updateDeviceWirelessBluetoothSettings` — `PUT /devices/{serial}/wireless/bluetooth/settings`: Update the bluetooth settings for a wireless device
- `getNetwork` — `GET /networks/{networkId}`: Return a network
- `updateNetwork` — `PUT /networks/{networkId}`: Update a network
- `deleteNetwork` — `DELETE /networks/{networkId}`: Delete a network
- `getNetworkAccessPolicies` — `GET /networks/{networkId}/accessPolicies`: List the access policies for this network
- `getNetworkAirMarshal` — `GET /networks/{networkId}/airMarshal`: List Air Marshal scan results from a network
- `getNetworkAlertSettings` — `GET /networks/{networkId}/alertSettings`: Return the alert configuration for this network
- `updateNetworkAlertSettings` — `PUT /networks/{networkId}/alertSettings`: Update the alert configuration for this network
- `getNetworkApplianceFirewallInboundFirewallRules` — `GET /networks/{networkId}/appliance/firewall/inboundFirewallRules`: Return the inbound firewall rules for an MX network
- `updateNetworkApplianceFirewallInboundFirewallRules` — `PUT /networks/{networkId}/appliance/firewall/inboundFirewallRules`: Update the inbound firewall rules of an MX network

## Verify

Run `bun test` inside `packages/apisguru-apis-meraki.com-0.0.0-streaming-openapi/`.
