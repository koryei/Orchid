---
name: apisguru-apis-vimeo-com-3-4-openapi
description: Call the Vimeo API (version 3.4, 326 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vimeo.com-3.4-openapi. Use when a task mentions Vimeo or operations such as getendpoints, getcategories, getcategory.
---

# Vimeo

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Vimeo API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vimeo.com-3.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vimeo.com-3.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.vimeo.com`.
4. Authentication: HTTP Bearer (`bearer`), OAuth 2.0 (`oauth2`).

## Operations (25 of 326 shown)

- `getendpoints` — `GET /`: Get an API specification
- `getcategories` — `GET /categories`: Get all categories
- `getcategory` — `GET /categories/{category}`: Get a specific category
- `getcategorychannels` — `GET /categories/{category}/channels`: Get all the channels in a category
- `getcategorygroups` — `GET /categories/{category}/groups`: Get all the groups in a category
- `getcategoryvideos` — `GET /categories/{category}/videos`: Get all the videos in a category
- `checkcategoryforvideo` — `GET /categories/{category}/videos/{video_id}`: Check for a video in a category
- `getchannels` — `GET /channels`: Get all channels
- `createchannel` — `POST /channels`: Create a channel
- `getchannel` — `GET /channels/{channel_id}`: Get a specific channel
- `deletechannel` — `DELETE /channels/{channel_id}`: Delete a channel
- `editchannel` — `PATCH /channels/{channel_id}`: Edit a channel
- `getchannelcategories` — `GET /channels/{channel_id}/categories`: Get all the categories in a channel
- `addchannelcategories` — `PUT /channels/{channel_id}/categories`: Add a list of categories to a channel
- `categorizechannel` — `PUT /channels/{channel_id}/categories/{category}`: Categorize a channel
- `deletechannelcategory` — `DELETE /channels/{channel_id}/categories/{category}`: Remove a category from a channel
- `getchannelmoderators` — `GET /channels/{channel_id}/moderators`: Get all the moderators in a channel
- `addchannelmoderators` — `PUT /channels/{channel_id}/moderators`: Add a list of channel moderators
- `removechannelmoderators` — `DELETE /channels/{channel_id}/moderators`: Remove a list of channel moderators
- `replacechannelmoderators` — `PATCH /channels/{channel_id}/moderators`: Replace the moderators of a channel
- `getchannelmoderator` — `GET /channels/{channel_id}/moderators/{user_id}`: Get a specific channel moderator
- `addchannelmoderator` — `PUT /channels/{channel_id}/moderators/{user_id}`: Add a specific channel moderator
- `removechannelmoderator` — `DELETE /channels/{channel_id}/moderators/{user_id}`: Remove a specific channel moderator
- `getchannelprivacyusers` — `GET /channels/{channel_id}/privacy/users`: Get all the users who can view a private channel
- `setchannelprivacyusers` — `PUT /channels/{channel_id}/privacy/users`: Permit a list of users to view a private channel

## Verify

Run `bun test` inside `packages/apisguru-apis-vimeo.com-3.4-openapi/`.
