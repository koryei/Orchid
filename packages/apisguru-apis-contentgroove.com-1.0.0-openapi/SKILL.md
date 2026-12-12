---
name: apisguru-apis-contentgroove-com-1-0-0-openapi
description: Call the ContentGroove API API (version 1.0.0, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-contentgroove.com-1.0.0-openapi. Use when a task mentions ContentGroove API or operations such as getClips, createClip, getClipById.
---

# ContentGroove API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ContentGroove API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-contentgroove.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-contentgroove.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.contentgroove.com/api/v1`.
4. Authentication: API key (`BearerHeader`).

## Operations (15)

- `getClips` — `GET /clips`: list clips
- `createClip` — `POST /clips`: create clip
- `getClipById` — `GET /clips/{id}`: show clip
- `updateClipById` — `PUT /clips/{id}`: update clip
- `deleteClipById` — `DELETE /clips/{id}`: delete clip
- `getUploadUrl` — `GET /direct_uploads`: prepare presigned upload url
- `getMedias` — `GET /medias`: list medias
- `createMedia` — `POST /medias`: create media
- `getMediaById` — `GET /medias/{id}`: show media
- `updateMediaById` — `PUT /medias/{id}`: update media
- `deleteMediaById` — `DELETE /medias/{id}`: delete media
- `getWebhookSubscriptions` — `GET /webhook_subscriptions`: list webhook subscriptions
- `createWebhookSubscription` — `POST /webhook_subscriptions`: create webhook subscription
- `getWebhookSubscriptionById` — `GET /webhook_subscriptions/{id}`: show webhook subscription
- `deleteWebhookSubscriptionById` — `DELETE /webhook_subscriptions/{id}`: delete webhook subscription

## Verify

Run `bun test` inside `packages/apisguru-apis-contentgroove.com-1.0.0-openapi/`.
