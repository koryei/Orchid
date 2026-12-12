---
name: apisguru-apis-amazonaws-com-chime-sdk-media-pipelines-2021-b098c
description: Call the Amazon Chime SDK Media Pipelines API (version 2021-07-15, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-chime-sdk-media-pipelines-2021-07-15-openapi. Use when a task mentions Amazon Chime SDK Media Pipelines or operations such as ListMediaCapturePipelines, CreateMediaCapturePipeline, CreateMediaConcatenationPipeline.
---

# Amazon Chime SDK Media Pipelines

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Chime SDK Media Pipelines API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-chime-sdk-media-pipelines-2021-07-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-chime-sdk-media-pipelines-2021-07-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://media-pipelines-chime.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (19)

- `ListMediaCapturePipelines` — `GET /sdk-media-capture-pipelines`: Returns a list of media pipelines.
- `CreateMediaCapturePipeline` — `POST /sdk-media-capture-pipelines`: Creates a media pipeline.
- `CreateMediaConcatenationPipeline` — `POST /sdk-media-concatenation-pipelines`: Creates a media concatenation pipeline.
- `CreateMediaInsightsPipeline` — `POST /media-insights-pipelines`: Creates a media insights pipeline.
- `ListMediaInsightsPipelineConfigurations` — `GET /media-insights-pipeline-configurations`: Lists the available media insights pipeline configurations.
- `CreateMediaInsightsPipelineConfiguration` — `POST /media-insights-pipeline-configurations`: A structure that contains the static configurations for a media insights pipeline.
- `CreateMediaLiveConnectorPipeline` — `POST /sdk-media-live-connector-pipelines`: Creates a media live connector pipeline in an Amazon Chime SDK meeting.
- `GetMediaCapturePipeline` — `GET /sdk-media-capture-pipelines/{mediaPipelineId}`: Gets an existing media pipeline.
- `DeleteMediaCapturePipeline` — `DELETE /sdk-media-capture-pipelines/{mediaPipelineId}`: Deletes the media pipeline.
- `GetMediaInsightsPipelineConfiguration` — `GET /media-insights-pipeline-configurations/{identifier}`: Gets the configuration settings for a media insights pipeline.
- `UpdateMediaInsightsPipelineConfiguration` — `PUT /media-insights-pipeline-configurations/{identifier}`: Updates the media insights pipeline's configuration settings.
- `DeleteMediaInsightsPipelineConfiguration` — `DELETE /media-insights-pipeline-configurations/{identifier}`: Deletes the specified configuration settings.
- `GetMediaPipeline` — `GET /sdk-media-pipelines/{mediaPipelineId}`: Gets an existing media pipeline.
- `DeleteMediaPipeline` — `DELETE /sdk-media-pipelines/{mediaPipelineId}`: Deletes the media pipeline.
- `ListMediaPipelines` — `GET /sdk-media-pipelines`: Returns a list of media pipelines.
- `ListTagsForResource` — `GET /tags#arn`: Lists the tags available for a media pipeline.
- `TagResource` — `POST /tags#operation=tag-resource`: The ARN of the media pipeline that you want to tag.
- `UntagResource` — `POST /tags#operation=untag-resource`: Removes any tags from a media pipeline.
- `UpdateMediaInsightsPipelineStatus` — `PUT /media-insights-pipeline-status/{identifier}`: Updates the status of a media insights pipeline.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-chime-sdk-media-pipelines-2021-07-15-openapi/`.
