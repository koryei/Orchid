---
name: apisguru-apis-britbox-co-uk-3-730-300-ref-1-39-0-openapi
description: Call the Rocket Services API (version 3.730.300-ref-1-39-0, 121 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-britbox.co.uk-3.730.300-ref-1-39-0-openapi. Use when a task mentions Rocket Services or operations such as getAccount, updateAccount, getPaymentMethods.
---

# Rocket Services

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Rocket Services API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-britbox.co.uk-3.730.300-ref-1-39-0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-britbox.co.uk-3.730.300-ref-1-39-0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api`.
4. Authentication: OAuth 2.0 (`accountAuth`), OAuth 2.0 (`profileAuth`), API key (`resetPasswordAuth`), API key (`verifyEmailAuth`).

## Operations (25 of 121 shown)

- `getAccount` — `GET /account`: Get the details of an account along with the profiles and entitlements under it.
- `updateAccount` — `PATCH /account`: Update the details of an account.
- `getPaymentMethods` — `GET /account/billing/methods`: Get the available payment methods under an account.
- `addPaymentMethod` — `POST /account/billing/methods`: Add a new payment method to an account.
- `getPaymentMethod` — `GET /account/billing/methods/{id}`: Get a payment method under an account.
- `removePaymentMethod` — `DELETE /account/billing/methods/{id}`: Remove a payment method from an account.
- `getPurchases` — `GET /account/billing/purchases`: Get a list of all purchases made under an account.
- `makePurchase` — `POST /account/billing/purchases`: Purchase a plan or item offer.
- `updateSubscription` — `PUT /account/billing/subscriptions/{id}`: Renew a cancelled subscription or switch subscription to a different plan.
- `cancelSubscription` — `DELETE /account/billing/subscriptions/{id}`: Cancel a plan subscription.
- `getDevices` — `GET /account/devices`: Get all devices registered under this account.
- `registerDevice` — `POST /account/devices`: Register a playback device under an account.
- `authorizeDevice` — `POST /account/devices/authorization`: Authorize a device from a generated device authorization code.
- `getDevice` — `GET /account/devices/{id}`: Get a registered device.
- `deregisterDevice` — `DELETE /account/devices/{id}`: Deregister a playback device from an account.
- `renameDevice` — `PUT /account/devices/{id}/name`: Rename a device
- `getEntitlements` — `GET /account/entitlements`: Get all entitlements under the account.
- `getItemMediaFiles` — `GET /account/items/{id}/videos`: Get the video files associated with an item given maximum resolution, device type and one or more…
- `getItemMediaFilesGuarded` — `GET /account/items/{id}/videos-guarded`: Get the video files associated with an item given maximum resolution, device type and one or more…
- `generateNonce` — `GET /account/nonce`: Generate a new account nonce.
- `changePassword` — `PUT /account/password`: Change the password of an account.
- `changePin` — `PUT /account/pin`: Change the pin of an account.
- `getProfile` — `GET /account/profile`: Get the details of the active profile, including watched, bookmarked and rated items.
- `getBookmarks` — `GET /account/profile/bookmarks`: Get the map of bookmarked item ids (itemId = creationDate) under the active profile.
- `getBookmarkList` — `GET /account/profile/bookmarks/list`: Returns the list of bookmarked items under the active profile.

## Verify

Run `bun test` inside `packages/apisguru-apis-britbox.co.uk-3.730.300-ref-1-39-0-openapi/`.
