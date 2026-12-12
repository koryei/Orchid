---
name: apisguru-apis-twitter-com-legacy-1-1-swagger
description: Call the Twitter API API (version 1.1, 83 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twitter.com-legacy-1.1-swagger. Use when a task mentions Twitter API or operations such as account.settings.get, account.settings.post, account.updatedeliverydevice.
---

# Twitter API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twitter API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twitter.com-legacy-1.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twitter.com-legacy-1.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.twitter.com/1.1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 83 shown)

- `account.settings.get` — `GET /account/settings.json`: Returns settings (including current trend, geo and sleep time information) for the authenticating…
- `account.settings.post` — `POST /account/settings.json`: Updates the authenticating user's settings.
- `account.updatedeliverydevice` — `POST /account/update_delivery_device.json`: Sets which device Twitter delivers updates to for the authenticating user.
- `account.updateprofile` — `POST /account/update_profile.json`: Sets values that users are able to set under the Account tab of their settings page.
- `accounts.updateprofilebackgroundimage` — `POST /account/update_profile_background_image.json`: Updates the authenticating user's profile background image.
- `accounts.updateprofilecolors` — `POST /account/update_profile_colors.json`: Sets one or more hex values that control the color scheme of the authenticating user's profile…
- `accounts.updateprofileimage` — `POST /account/update_profile_image.json`: Updates the authenticating user's profile image.
- `application.ratelimitstatus` — `GET /application/rate_limit_status.json`: Returns the current rate limits for methods belonging to the specified resource families.
- `blocks.create` — `POST /blocks/create.json`: Blocks the specified user from following the authenticating user.
- `blocks.destroy` — `POST /blocks/destroy.json`: Un-blocks the user specified in the ID parameter for the authenticating user.
- `blocks.ids` — `GET /blocks/ids.json`: Returns an array of numeric user ids the authenticating user is blocking.
- `blocks.list` — `GET /blocks/list.json`: Allows one to enable or disable retweets and device notifications from the specified user.
- `directmessages` — `GET /direct_messages.json`: Returns the 20 most recent direct messages sent to the authenticating user.
- `directmessages.destroy` — `POST /direct_messages/destroy.json`: Destroys the direct message specified in the required ID parameter.
- `directmessages.new` — `POST /direct_messages/new.json`: Sends a new direct message to the specified user from the authenticating user.
- `directmessages.sent` — `GET /direct_messages/sent.json`: Returns the 20 most recent direct messages sent by the authenticating user.
- `directmessages.show` — `GET /direct_messages/show.json`: Returns a single direct message, specified by an id parameter.
- `favorites.create` — `POST /favorites/create.json`: Favorites the status specified in the ID parameter as the authenticating user.
- `favorites.destroy` — `POST /favorites/destroy.json`: Un-favorites the status specified in the ID parameter as the authenticating user.
- `favorites.list` — `GET /favorites/list.json`: Returns the 20 most recent Tweets favorited by the authenticating or specified user.
- `followers.ids` — `GET /followers/ids.json`: Returns a cursored collection of user IDs for every user following the specified user.
- `friends.ids` — `GET /friends/ids.json`: Returns a cursored collection of user IDs for every user the specified user is following…
- `friendships.create` — `POST /friendships/create.json`: Allows the authenticating users to follow the user specified in the ID parameter.
- `friendships.destroy` — `POST /friendships/destroy.json`: Allows the authenticating user to unfollow the user specified in the ID parameter.
- `friendships.incoming` — `GET /friendships/incoming.json`: Returns the relationships of the authenticating user to the comma-separated list of up to 100…

## Verify

Run `bun test` inside `packages/apisguru-apis-twitter.com-legacy-1.1-swagger/`.
