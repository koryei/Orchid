---
name: apisguru-apis-amazonaws-com-mediatailor-2018-04-23-openapi
description: Call the AWS MediaTailor API (version 2018-04-23, 44 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-mediatailor-2018-04-23-openapi. Use when a task mentions AWS MediaTailor or operations such as ConfigureLogsForChannel, ConfigureLogsForPlaybackConfiguration, DescribeChannel.
---

# AWS MediaTailor

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS MediaTailor API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-mediatailor-2018-04-23-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-mediatailor-2018-04-23-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.mediatailor.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 44 shown)

- `ConfigureLogsForChannel` — `PUT /configureLogs/channel`: Configures Amazon CloudWatch log settings for a channel.
- `ConfigureLogsForPlaybackConfiguration` — `PUT /configureLogs/playbackConfiguration`: Amazon CloudWatch log settings for a playback configuration.
- `DescribeChannel` — `GET /channel/{ChannelName}`: Describes a channel.
- `UpdateChannel` — `PUT /channel/{ChannelName}`: Updates a channel.
- `CreateChannel` — `POST /channel/{ChannelName}`: Creates a channel.
- `DeleteChannel` — `DELETE /channel/{ChannelName}`: Deletes a channel.
- `DescribeLiveSource` — `GET /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}`: The live source to describe.
- `UpdateLiveSource` — `PUT /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}`: Updates a live source's configuration.
- `CreateLiveSource` — `POST /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}`: The live source configuration.
- `DeleteLiveSource` — `DELETE /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}`: The live source to delete.
- `GetPrefetchSchedule` — `GET /prefetchSchedule/{PlaybackConfigurationName}/{Name}`: Retrieves a prefetch schedule for a playback configuration.
- `CreatePrefetchSchedule` — `POST /prefetchSchedule/{PlaybackConfigurationName}/{Name}`: Creates a prefetch schedule for a playback configuration.
- `DeletePrefetchSchedule` — `DELETE /prefetchSchedule/{PlaybackConfigurationName}/{Name}`: Deletes a prefetch schedule for a specific playback configuration.
- `DescribeProgram` — `GET /channel/{ChannelName}/program/{ProgramName}`: Describes a program within a channel.
- `UpdateProgram` — `PUT /channel/{ChannelName}/program/{ProgramName}`: Updates a program within a channel.
- `CreateProgram` — `POST /channel/{ChannelName}/program/{ProgramName}`: Creates a program within a channel.
- `DeleteProgram` — `DELETE /channel/{ChannelName}/program/{ProgramName}`: Deletes a program within a channel.
- `DescribeSourceLocation` — `GET /sourceLocation/{SourceLocationName}`: Describes a source location.
- `UpdateSourceLocation` — `PUT /sourceLocation/{SourceLocationName}`: Updates a source location.
- `CreateSourceLocation` — `POST /sourceLocation/{SourceLocationName}`: Creates a source location.
- `DeleteSourceLocation` — `DELETE /sourceLocation/{SourceLocationName}`: Deletes a source location.
- `DescribeVodSource` — `GET /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}`: Provides details about a specific video on demand (VOD) source in a specific source location.
- `UpdateVodSource` — `PUT /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}`: Updates a VOD source's configuration.
- `CreateVodSource` — `POST /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}`: The VOD source configuration parameters.
- `DeleteVodSource` — `DELETE /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}`: The video on demand (VOD) source to delete.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-mediatailor-2018-04-23-openapi/`.
