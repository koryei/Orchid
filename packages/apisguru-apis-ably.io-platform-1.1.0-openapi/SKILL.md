---
name: apisguru-apis-ably-io-platform-1-1-0-openapi
description: Call the Platform API API (version 1.1.0, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ably.io-platform-1.1.0-openapi. Use when a task mentions Platform API or operations such as getMetadataOfAllChannels, getMetadataOfChannel, getMessagesByChannel.
---

# Platform API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Platform API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ably.io-platform-1.1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ably.io-platform-1.1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://rest.ably.io`.
4. Authentication: HTTP Basic (`basicAuth`), HTTP Bearer (`bearerAuth`).

## Operations (22)

- `getMetadataOfAllChannels` — `GET /channels`: Enumerate all active channels of the application
- `getMetadataOfChannel` — `GET /channels/{channel_id}`: Get metadata of a channel
- `getMessagesByChannel` — `GET /channels/{channel_id}/messages`: Get message history for a channel
- `publishMessagesToChannel` — `POST /channels/{channel_id}/messages`: Publish a message to a channel
- `getPresenceOfChannel` — `GET /channels/{channel_id}/presence`: Get presence of a channel
- `getPresenceHistoryOfChannel` — `GET /channels/{channel_id}/presence/history`: Get presence history of a channel
- `requestAccessToken` — `POST /keys/{keyName}/requestToken`: Request an access token
- `getPushSubscriptionsOnChannels` — `GET /push/channelSubscriptions`: List channel subscriptions
- `subscribePushDeviceToChannel` — `POST /push/channelSubscriptions`: Subscribe a device to a channel
- `deletePushDeviceDetails` — `DELETE /push/channelSubscriptions`: Delete a registered device's update token
- `getChannelsWithPushSubscribers` — `GET /push/channels`: List all channels with at least one subscribed device
- `getRegisteredPushDevices` — `GET /push/deviceRegistrations`: List devices registered for receiving push notifications
- `registerPushDevice` — `POST /push/deviceRegistrations`: Register a device for receiving push notifications
- `unregisterAllPushDevices` — `DELETE /push/deviceRegistrations`: Unregister matching devices for push notifications
- `getPushDeviceDetails` — `GET /push/deviceRegistrations/{device_id}`: Get a device registration
- `putPushDeviceDetails` — `PUT /push/deviceRegistrations/{device_id}`: Update a device registration
- `unregisterPushDevice` — `DELETE /push/deviceRegistrations/{device_id}`: Unregister a single device for push notifications
- `patchPushDeviceDetails` — `PATCH /push/deviceRegistrations/{device_id}`: Update a device registration
- `updatePushDeviceDetails` — `GET /push/deviceRegistrations/{device_id}/resetUpdateToken`: Reset a registered device's update token
- `publishPushNotificationToDevices` — `POST /push/publish`: Publish a push notification to device(s)
- `getStats` — `GET /stats`: Retrieve usage statistics for an application
- `getTime` — `GET /time`: Get the service time

## Verify

Run `bun test` inside `packages/apisguru-apis-ably.io-platform-1.1.0-openapi/`.
