---
name: apisguru-apis-stackexchange-com-2-0-openapi
description: Call the StackExchange API (version 2.0, 124 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-stackexchange.com-2.0-openapi. Use when a task mentions StackExchange or operations such as GET /access-tokens/{accessTokens}, GET /access-tokens/{accessTokens}/invalidate, GET /answers.
---

# StackExchange

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the StackExchange API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-stackexchange.com-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-stackexchange.com-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.stackexchange.com/2.0`.
4. Authentication: OAuth 2.0 (`oauth20`).

## Operations (25 of 124 shown)

- `GET /access-tokens/{accessTokens}`: Reads the properties for a set of access tokens.
- `GET /access-tokens/{accessTokens}/invalidate`: Immediately expires the access tokens passed.
- `GET /answers`: Returns all the undeleted answers in the system.
- `GET /answers/{ids}`: Gets the set of answers identified by ids.
- `GET /answers/{ids}/comments`: Gets the comments on a set of answers.
- `GET /apps/{accessTokens}/de-authenticate`: Passing valid accesstokens to this method causes the application that created them to be…
- `GET /badges`: Returns all the badges in the system.
- `GET /badges/name`: Gets all explicitly named badges in the system.
- `GET /badges/recipients`: Returns recently awarded badges in the system.
- `GET /badges/tags`: Returns the badges that are awarded for participation in specific tags.
- `GET /badges/{ids}`: Gets the badges identified in id.
- `GET /badges/{ids}/recipients`: Returns recently awarded badges in the system, constrained to a certain set of badges.
- `GET /comments`: Gets all the comments on the site.
- `GET /comments/{ids}`: Gets the comments identified in id.
- `POST /comments/{id}/delete`: Deletes a comment.
- `POST /comments/{id}/edit`: Edit an existing comment.
- `GET /errors`: Returns the various error codes that can be produced by the API.
- `GET /errors/{id}`: This method allows you to generate an error.
- `GET /events`: Returns a stream of events that have occurred on the site.
- `GET /filters/create`: Creates a new filter given a list of includes, excludes, a base filter, and whether or not this…
- `GET /filters/{filters}`: Returns the fields included by the given filters, and the "safeness" of those filters.
- `GET /inbox`: Returns a user's inbox.
- `GET /inbox/unread`: Returns the unread items in a user's inbox.
- `GET /info`: Returns a collection of statistics about the site.
- `GET /me`: Returns the user associated with the passed accesstoken.

## Verify

Run `bun test` inside `packages/apisguru-apis-stackexchange.com-2.0-openapi/`.
