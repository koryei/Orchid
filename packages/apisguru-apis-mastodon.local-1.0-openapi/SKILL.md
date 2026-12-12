---
name: apisguru-apis-mastodon-local-1-0-openapi
description: Call the Mastodon API Specification (https://github.com/mastodon/mastodon) API (version 1.0, 127 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mastodon.local-1.0-openapi. Use when a task mentions Mastodon API Specification (https://github.com/mastodon/mastodon) or operations such as GET /api/oembed, GET /api/proofs, POST /api/v1/accounts.
---

# Mastodon API Specification (https://github.com/mastodon/mastodon)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Mastodon API Specification (https://github.com/mastodon/mastodon) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mastodon.local-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mastodon.local-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://mastodon.local`.
4. Authentication: HTTP Bearer (`bearerAuth`), OAuth 2.0 (`oauth`).

## Operations (25 of 127 shown)

- `GET /api/oembed`: OEmbed as JSON
- `GET /api/proofs`: View identity proof
- `POST /api/v1/accounts`: Creates a user and account records.
- `GET /api/v1/accounts/relationships`: Sets a private note on a user.
- `GET /api/v1/accounts/search`: Search for matching accounts by username or display name.
- `PATCH /api/v1/accounts/update_credentials`: Update the user's display and preferences.
- `GET /api/v1/accounts/verify_credentials`: Test to make sure that the user token works.
- `GET /api/v1/accounts/{id}`
- `POST /api/v1/accounts/{id}/block`: Block the given account.
- `GET /api/v1/accounts/{id}/featured_tags`: Tags featured by this account.
- `POST /api/v1/accounts/{id}/follow`: Follow the given account.
- `GET /api/v1/accounts/{id}/followers`: Accounts which follow the given account, if network is not hidden by the account owner.
- `GET /api/v1/accounts/{id}/following`: Accounts which the given account is following, if network is not hidden by the account owner.
- `GET /api/v1/accounts/{id}/identity_proofs`: Array of IdentityProof
- `GET /api/v1/accounts/{id}/lists`: User lists that you have added this account to.
- `POST /api/v1/accounts/{id}/mute`: Mute the given account.
- `POST /api/v1/accounts/{id}/note`: Sets a private note on a user.
- `POST /api/v1/accounts/{id}/pin`: Add the given account to the user's featured profiles.
- `GET /api/v1/accounts/{id}/statuses`: Statuses posted to the given account.
- `POST /api/v1/accounts/{id}/unblock`: Block the given account.
- `POST /api/v1/accounts/{id}/unfollow`: Unfollow the given account.
- `POST /api/v1/accounts/{id}/unmute`: Unmute the given account.
- `POST /api/v1/accounts/{id}/unpin`: Remove the given account from the user's featured profiles.
- `GET /api/v1/admin/accounts`: View accounts matching certain criteria for filtering, up to 100 at a time.
- `GET /api/v1/admin/accounts/{id}`: View admin-level information about the given account.

## Verify

Run `bun test` inside `packages/apisguru-apis-mastodon.local-1.0-openapi/`.
