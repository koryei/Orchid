---
name: apisguru-apis-googleapis-com-youtube-v3-openapi
description: Call the YouTube Data API v3 API (version v3, 80 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-youtube-v3-openapi. Use when a task mentions YouTube Data API v3 or operations such as youtube.abuseReports.insert, youtube.activities.list, youtube.captions.list.
---

# YouTube Data API v3

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the YouTube Data API v3 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-youtube-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-youtube-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://youtube.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 80 shown)

- `youtube.abuseReports.insert` — `POST /youtube/v3/abuseReports`: Inserts a new resource into this collection.
- `youtube.activities.list` — `GET /youtube/v3/activities`: Retrieves a list of resources, possibly filtered.
- `youtube.captions.list` — `GET /youtube/v3/captions`: Retrieves a list of resources, possibly filtered.
- `youtube.captions.update` — `PUT /youtube/v3/captions`: Updates an existing resource.
- `youtube.captions.insert` — `POST /youtube/v3/captions`: Inserts a new resource into this collection.
- `youtube.captions.delete` — `DELETE /youtube/v3/captions`: Deletes a resource.
- `youtube.captions.download` — `GET /youtube/v3/captions/{id}`: Downloads a caption track.
- `youtube.channelBanners.insert` — `POST /youtube/v3/channelBanners/insert`: Inserts a new resource into this collection.
- `youtube.channelSections.list` — `GET /youtube/v3/channelSections`: Retrieves a list of resources, possibly filtered.
- `youtube.channelSections.update` — `PUT /youtube/v3/channelSections`: Updates an existing resource.
- `youtube.channelSections.insert` — `POST /youtube/v3/channelSections`: Inserts a new resource into this collection.
- `youtube.channelSections.delete` — `DELETE /youtube/v3/channelSections`: Deletes a resource.
- `youtube.channels.list` — `GET /youtube/v3/channels`: Retrieves a list of resources, possibly filtered.
- `youtube.channels.update` — `PUT /youtube/v3/channels`: Updates an existing resource.
- `youtube.commentThreads.list` — `GET /youtube/v3/commentThreads`: Retrieves a list of resources, possibly filtered.
- `youtube.youtube.v3.updateCommentThreads` — `PUT /youtube/v3/commentThreads`: Updates an existing resource.
- `youtube.commentThreads.insert` — `POST /youtube/v3/commentThreads`: Inserts a new resource into this collection.
- `youtube.comments.list` — `GET /youtube/v3/comments`: Retrieves a list of resources, possibly filtered.
- `youtube.comments.update` — `PUT /youtube/v3/comments`: Updates an existing resource.
- `youtube.comments.insert` — `POST /youtube/v3/comments`: Inserts a new resource into this collection.
- `youtube.comments.delete` — `DELETE /youtube/v3/comments`: Deletes a resource.
- `youtube.comments.markAsSpam` — `POST /youtube/v3/comments/markAsSpam`: Expresses the caller's opinion that one or more comments should be flagged as spam.
- `youtube.comments.setModerationStatus` — `POST /youtube/v3/comments/setModerationStatus`: Sets the moderation status of one or more comments.
- `youtube.i18nLanguages.list` — `GET /youtube/v3/i18nLanguages`: Retrieves a list of resources, possibly filtered.
- `youtube.i18nRegions.list` — `GET /youtube/v3/i18nRegions`: Retrieves a list of resources, possibly filtered.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-youtube-v3-openapi/`.
