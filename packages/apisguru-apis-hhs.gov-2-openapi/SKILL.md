---
name: apisguru-apis-hhs-gov-2-openapi
description: Call the HHS Media Services API API (version 2, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hhs.gov-2-openapi. Use when a task mentions HHS Media Services API or operations such as GET /resources.json, GET /resources/campaigns.json, GET /resources/campaigns/{id}.json.
---

# HHS Media Services API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the HHS Media Services API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hhs.gov-2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hhs.gov-2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 31 shown)

- `GET /resources.json`: Get Resources by search query
- `GET /resources/campaigns.json`: Get Campaigns
- `GET /resources/campaigns/{id}.json`: Get Campaign by ID
- `GET /resources/campaigns/{id}/media.json`: Get MediaItems by Campaign ID
- `GET /resources/campaigns/{id}/syndicate.{format}`: Get MediaItems for Campaign
- `GET /resources/languages.json`: Get Languages
- `GET /resources/languages/{id}.json`: Get Language by ID
- `GET /resources/media.json`: Get MediaItems
- `GET /resources/media/featured.json`: Get the list of featured content in the syndication system
- `GET /resources/media/mostPopularMedia.{format}`: Get MediaItems by popularity
- `GET /resources/media/searchResults.json`: Get MediaItems by search query
- `GET /resources/media/{id}.json`: Get MediaItem by ID
- `GET /resources/media/{id}/content`: Get content for MediaItem
- `GET /resources/media/{id}/embed.json`: Get embed code for MediaItem
- `GET /resources/media/{id}/preview.jpg`: Get Tag by ID
- `GET /resources/media/{id}/relatedMedia.{format}`: Get related MediaItems by ID
- `GET /resources/media/{id}/syndicate.{format}`: Get syndicated content for MediaItem
- `GET /resources/media/{id}/thumbnail.jpg`: Get JPG thumbnail for MediaItem
- `GET /resources/media/{id}/youtubeMetaData.json`: Get Youtube metadata for MediaItem
- `GET /resources/mediaTypes.{format}`: Get MediaTypes
- `GET /resources/sources.json`: Get Sources
- `GET /resources/sources/{id}.json`: Get Source by ID
- `GET /resources/sources/{id}/syndicate.{format}`: Get MediaItems for Source
- `GET /resources/tags.{format}`: Get Tags
- `GET /resources/tags/tagLanguages.{format}`: Get TagLanguages

## Verify

Run `bun test` inside `packages/apisguru-apis-hhs.gov-2-openapi/`.
