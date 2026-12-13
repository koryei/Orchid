---
name: apisguru-apis-amazonaws-com-mediapackagev2-2022-12-25-openapi
description: Call the AWS Elemental MediaPackage v2 API (version 2022-12-25, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-mediapackagev2-2022-12-25-openapi. Use when a task mentions AWS Elemental MediaPackage v2 or operations such as ListChannels, CreateChannel, ListChannelGroups.
---

# AWS Elemental MediaPackage v2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Elemental MediaPackage v2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-mediapackagev2-2022-12-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-mediapackagev2-2022-12-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://mediapackagev2.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (24)

- `ListChannels` — `GET /channelGroup/{ChannelGroupName}/channel`: Retrieves all channels in a specific channel group that are configured in AWS Elemental…
- `CreateChannel` — `POST /channelGroup/{ChannelGroupName}/channel`: Create a channel to start receiving content streams.
- `ListChannelGroups` — `GET /channelGroup`: Retrieves all channel groups that are configured in AWS Elemental MediaPackage, including the…
- `CreateChannelGroup` — `POST /channelGroup`: Create a channel group to group your channels and origin endpoints.
- `ListOriginEndpoints` — `GET /channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint`: Retrieves all origin endpoints in a specific channel that are configured in AWS Elemental…
- `CreateOriginEndpoint` — `POST /channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint`: The endpoint is attached to a channel, and represents the output of the live content.
- `GetChannel` — `GET /channelGroup/{ChannelGroupName}/channel/{ChannelName}/`: Retrieves the specified channel that's configured in AWS Elemental MediaPackage, including the…
- `UpdateChannel` — `PUT /channelGroup/{ChannelGroupName}/channel/{ChannelName}/`: Update the specified channel.
- `DeleteChannel` — `DELETE /channelGroup/{ChannelGroupName}/channel/{ChannelName}/`: Delete a channel to stop AWS Elemental MediaPackage from receiving further content.
- `GetChannelGroup` — `GET /channelGroup/{ChannelGroupName}`: Retrieves the specified channel group that's configured in AWS Elemental MediaPackage, including…
- `UpdateChannelGroup` — `PUT /channelGroup/{ChannelGroupName}`: Update the specified channel group.
- `DeleteChannelGroup` — `DELETE /channelGroup/{ChannelGroupName}`: Delete a channel group.
- `GetChannelPolicy` — `GET /channelGroup/{ChannelGroupName}/channel/{ChannelName}/policy`: Retrieves the specified channel policy that's configured in AWS Elemental MediaPackage.
- `PutChannelPolicy` — `PUT /channelGroup/{ChannelGroupName}/channel/{ChannelName}/policy`: Attaches an IAM policy to the specified channel.
- `DeleteChannelPolicy` — `DELETE /channelGroup/{ChannelGroupName}/channel/{ChannelName}/policy`: Delete a channel policy.
- `GetOriginEndpoint` — `GET /channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}`: Retrieves the specified origin endpoint that's configured in AWS Elemental MediaPackage to obtain…
- `UpdateOriginEndpoint` — `PUT /channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}`: Update the specified origin endpoint.
- `DeleteOriginEndpoint` — `DELETE /channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}`: Origin endpoints can serve content until they're deleted.
- `GetOriginEndpointPolicy` — `GET /channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}/policy`: Retrieves the specified origin endpoint policy that's configured in AWS Elemental MediaPackage.
- `PutOriginEndpointPolicy` — `POST /channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}/policy`: Attaches an IAM policy to the specified origin endpoint.
- `DeleteOriginEndpointPolicy` — `DELETE /channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}/policy`: Delete an origin endpoint policy.
- `ListTagsForResource` — `GET /tags/{ResourceArn}`: Lists the tags assigned to a resource.
- `TagResource` — `POST /tags/{ResourceArn}`: Assigns one of more tags (key-value pairs) to the specified MediaPackage resource.
- `UntagResource` — `DELETE /tags/{ResourceArn}#tagKeys`: Removes one or more tags from the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-mediapackagev2-2022-12-25-openapi/`.
