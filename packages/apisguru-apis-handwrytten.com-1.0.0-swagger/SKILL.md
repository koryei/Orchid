---
name: apisguru-apis-handwrytten-com-1-0-0-swagger
description: Call the Handwrytten API API (version 1.0.0, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-handwrytten.com-1.0.0-swagger. Use when a task mentions Handwrytten API or operations such as login, changePassword, logout.
---

# Handwrytten API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Handwrytten API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-handwrytten.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-handwrytten.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.handwrytten.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 30 shown)

- `login` — `POST /auth/authorization`: Logs in to an existing account
- `changePassword` — `POST /auth/changePassword`: changes a user's password
- `logout` — `POST /auth/logout`: logs out a session uid
- `register` — `POST /auth/register`: Registers a new account
- `resetPasswordRequest` — `POST /auth/resetPasswordRequest`: resets a user's password
- `CreateCustomCard` — `POST /cards/createCustomCard`: Create a new custom card
- `simpleListCards` — `GET /cards/list`: Lists information on cards
- `listCards` — `POST /cards/list`: Lists information on cards
- `uploadCustomLogo` — `POST /cards/uploadCustomLogo`: upload logo or cover image for card
- `filterableCardDetails` — `POST /cards/view`: Provides full information on a specific card
- `GET /countries/list`: Lists the countries to which Handwritten can mail, their associated country ID and any costs
- `fontsList` — `GET /fonts/list`: Lists Handwryting styles available for use
- `fontsListForCustomizer` — `GET /fonts/listForCustomizer`: Lists fonts available for use with the card customizer
- `getGiftCardDetails` — `GET /giftCards/view`: Lists information on gift cards
- `giftCardDetails` — `POST /giftCards/view`: Lists information on gift cards
- `singleStepOrder` — `POST /orders/singleStepOrder`: sends an order in a single step. This is much easier than using other order commands
- `userAddress` — `POST /profile/address`: gets the user's return address information
- `deleteRecipient` — `POST /profile/deleteRecipient`: deletes an existing recipient address
- `addRecipientAddress` — `POST /profile/profileAddRecipient`: add a new recipient address
- `recipientsList` — `POST /profile/recipientsList`: list the addresses in the user's account
- `updateUserAddress` — `POST /profile/updateAddress`: update the user's return address information
- `updateRecipient` — `POST /profile/updateRecipient`: updates an existing new recipient address
- `getTemplateCategories` — `GET /templateCategories/list`: List template categories
- `getTemplateCategoriesAuthorized` — `POST /templateCategories/list`: List template categories
- `createTemplate` — `POST /templates/create`: Creates a New Template in the User’s Account

## Verify

Run `bun test` inside `packages/apisguru-apis-handwrytten.com-1.0.0-swagger/`.
