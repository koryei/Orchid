---
name: apisguru-apis-clubhouseapi-com-1-openapi
description: Call the Clubhouse API API (version 1, 41 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-clubhouseapi.com-1-openapi. Use when a task mentions Clubhouse API or operations such as POST /callphonenumberauth, GET /checkforupdate, POST /checkwaitliststatus.
---

# Clubhouse API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Clubhouse API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-clubhouseapi.com-1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-clubhouseapi.com-1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.clubhouseapi.com/api/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 41 shown)

- `POST /call_phone_number_auth`: Call phone number auth.
- `GET /check_for_update`: Clubhouse uses this to check for updates when app is not installed from App Store (eg TestFlight)
- `POST /check_waitlist_status`: checks waitlist status.
- `POST /complete_phone_number_auth`: Call phone number auth.
- `POST /create_channel`: creates a channel
- `POST /follow`: follows a user
- `GET /get_actionable_notifications`: get actionable notifications (the bell again)
- `GET /get_all_topics`: gets all topics.
- `GET /get_channels`: get all channels
- `POST /get_club`: gets club by id
- `POST /get_clubs_for_topic`: looks up clubs by topic.
- `POST /get_create_channel_targets`: is fetched when you tap Create Room
- `GET /get_events`: the Upcoming for You page
- `POST /get_following`: get a list of the users and clubs that this user is following. Returned users have bios truncated…
- `GET /get_notifications`: get notifications (the bell icon)
- `POST /get_online_friends`: gets online friends on the app homepage.
- `POST /get_profile`: looks up user profile by ID.
- `POST /get_release_notes`: gets release notes.
- `GET /get_settings`: get notification settings
- `POST /get_suggested_club_invites`: find users to invite to clubs based on phone number
- `GET /get_suggested_follows_all`: gets suggested follows during signup
- `POST /get_suggested_follows_friends_only`: find people to follow by uploading contacts during signup
- `POST /get_suggested_follows_similar`: find similar users. (The Sparkles button on Clubhouse's profile page)
- `POST /get_suggested_invites`: find users to invite based on phone number.
- `POST /get_suggested_speakers`: gets suggested users when you start a private room

## Verify

Run `bun test` inside `packages/apisguru-apis-clubhouseapi.com-1-openapi/`.
