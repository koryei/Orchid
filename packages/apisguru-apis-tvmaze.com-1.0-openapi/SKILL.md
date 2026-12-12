---
name: apisguru-apis-tvmaze-com-1-0-openapi
description: Call the TVmaze user API API (version 1.0, 42 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-tvmaze.com-1.0-openapi. Use when a task mentions TVmaze user API or operations such as POST /auth/poll, POST /auth/start, GET /auth/validate.
---

# TVmaze user API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the TVmaze user API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-tvmaze.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-tvmaze.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.tvmaze.com/v1`.
4. Authentication: HTTP Basic (`usertoken`).

## Operations (25 of 42 shown)

- `POST /auth/poll`: Poll whether an authentication request was confirmed
- `POST /auth/start`: Start an authentication request
- `GET /auth/validate`: Validate your authentication credentials
- `POST /scrobble/episodes`: Mark episodes as acquired or watched based on their IDs
- `PUT /scrobble/episodes/{episode_id}`: Mark an episode as acquired or watched based on its ID
- `POST /scrobble/shows`: Mark episodes within a show as acquired or watched based on their attributes
- `GET /scrobble/shows/{show_id}`: List watched and acquired episodes for a show
- `GET /user/episodes`: List the marked episodes
- `GET /user/episodes/{episode_id}`: Check if an episode is marked
- `PUT /user/episodes/{episode_id}`: Mark an episode
- `DELETE /user/episodes/{episode_id}`: Unmark an episode
- `GET /user/follows/networks`: List the followed networks
- `GET /user/follows/networks/{network_id}`: Check if a network is followed
- `PUT /user/follows/networks/{network_id}`: Follow a network
- `DELETE /user/follows/networks/{network_id}`: Unfollow a network
- `GET /user/follows/people`: List the followed people
- `GET /user/follows/people/{person_id}`: Check if a person is followed
- `PUT /user/follows/people/{person_id}`: Follow a person
- `DELETE /user/follows/people/{person_id}`: Unfollow a person
- `GET /user/follows/shows`: List the followed shows
- `GET /user/follows/shows/{show_id}`: Check if a show is followed
- `PUT /user/follows/shows/{show_id}`: Follow a show
- `DELETE /user/follows/shows/{show_id}`: Unfollow a show
- `GET /user/follows/webchannels`: List the followed webchannels
- `GET /user/follows/webchannels/{webchannel_id}`: Check if a webchannel is followed

## Verify

Run `bun test` inside `packages/apisguru-apis-tvmaze.com-1.0-openapi/`.
