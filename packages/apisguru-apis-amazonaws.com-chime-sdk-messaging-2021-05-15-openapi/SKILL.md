---
name: apisguru-apis-amazonaws-com-chime-sdk-messaging-2021-05-15-595f0
description: Call the Amazon Chime SDK Messaging API (version 2021-05-15, 51 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-chime-sdk-messaging-2021-05-15-openapi. Use when a task mentions Amazon Chime SDK Messaging or operations such as AssociateChannelFlow, BatchCreateChannelMembership, ChannelFlowCallback.
---

# Amazon Chime SDK Messaging

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Chime SDK Messaging API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-chime-sdk-messaging-2021-05-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-chime-sdk-messaging-2021-05-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://messaging-chime.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 51 shown)

- `AssociateChannelFlow` — `PUT /channels/{channelArn}/channel-flow#x-amz-chime-bearer`: Associates a channel flow with a channel.
- `BatchCreateChannelMembership` — `POST /channels/{channelArn}/memberships#operation=batch-create&x-amz-chime-bearer`: Adds a specified number of users and bots to a channel.
- `ChannelFlowCallback` — `POST /channels/{channelArn}#operation=channel-flow-callback`: Calls back Amazon Chime SDK messaging with a processing response message.
- `CreateChannel` — `POST /channels#x-amz-chime-bearer`: Creates a channel to which you can add users and send messages.
- `ListChannelBans` — `GET /channels/{channelArn}/bans#x-amz-chime-bearer`: Lists all the users and bots banned from a particular channel.
- `CreateChannelBan` — `POST /channels/{channelArn}/bans#x-amz-chime-bearer`: Permanently bans a member from a channel.
- `CreateChannelFlow` — `POST /channel-flows`: Creates a channel flow, a container for processors.
- `ListChannelMemberships` — `GET /channels/{channelArn}/memberships#x-amz-chime-bearer`: Lists all channel memberships in a channel.
- `CreateChannelMembership` — `POST /channels/{channelArn}/memberships#x-amz-chime-bearer`: Adds a member to a channel.
- `ListChannelModerators` — `GET /channels/{channelArn}/moderators#x-amz-chime-bearer`: Lists all the moderators for a channel.
- `CreateChannelModerator` — `POST /channels/{channelArn}/moderators#x-amz-chime-bearer`: Creates a new ChannelModerator .
- `DescribeChannel` — `GET /channels/{channelArn}#x-amz-chime-bearer`: Returns the full details of a channel in an Amazon Chime AppInstance .
- `UpdateChannel` — `PUT /channels/{channelArn}#x-amz-chime-bearer`: Update a channel's attributes.
- `DeleteChannel` — `DELETE /channels/{channelArn}#x-amz-chime-bearer`: Immediately makes a channel and its memberships inaccessible and marks them for deletion.
- `DescribeChannelBan` — `GET /channels/{channelArn}/bans/{memberArn}#x-amz-chime-bearer`: Returns the full details of a channel ban.
- `DeleteChannelBan` — `DELETE /channels/{channelArn}/bans/{memberArn}#x-amz-chime-bearer`: Removes a member from a channel's ban list.
- `DescribeChannelFlow` — `GET /channel-flows/{channelFlowArn}`: Returns the full details of a channel flow in an Amazon Chime AppInstance .
- `UpdateChannelFlow` — `PUT /channel-flows/{channelFlowArn}`: Updates channel flow attributes.
- `DeleteChannelFlow` — `DELETE /channel-flows/{channelFlowArn}`: Deletes a channel flow, an irreversible process.
- `DescribeChannelMembership` — `GET /channels/{channelArn}/memberships/{memberArn}#x-amz-chime-bearer`: Returns the full details of a user's channel membership.
- `DeleteChannelMembership` — `DELETE /channels/{channelArn}/memberships/{memberArn}#x-amz-chime-bearer`: Removes a member from a channel.
- `GetChannelMessage` — `GET /channels/{channelArn}/messages/{messageId}#x-amz-chime-bearer`: Gets the full details of a channel message.
- `UpdateChannelMessage` — `PUT /channels/{channelArn}/messages/{messageId}#x-amz-chime-bearer`: Updates the content of a message.
- `DeleteChannelMessage` — `DELETE /channels/{channelArn}/messages/{messageId}#x-amz-chime-bearer`: Deletes a channel message.
- `DescribeChannelModerator` — `GET /channels/{channelArn}/moderators/{channelModeratorArn}#x-amz-chime-bearer`: Returns the full details of a single ChannelModerator.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-chime-sdk-messaging-2021-05-15-openapi/`.
