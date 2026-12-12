---
name: apisguru-apis-mastercard-com-mdes-2-0-7-swagger
description: Call the MDES Customer Service API (version 2.0.7, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mastercard.com-mdes-2.0.7-swagger. Use when a task mentions MDES Customer Service or operations such as POST /accountholdermessaging, POST /search, GET /systemstatus.
---

# MDES Customer Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MDES Customer Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mastercard.com-mdes-2.0.7-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mastercard.com-mdes-2.0.7-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mastercard.com/mdes/csapi/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (15)

- `POST /accountholdermessaging`: Allows issuers to display customized messages per token within the Apple Pay wallet, below the…
- `POST /search`: Provides the ability to search for tokens based on Account PAN, Alternate Account Identifier…
- `GET /systemstatus`: Returns the overall system status of the Mastercard Digital Enablement Service.
- `POST /token/activate`: Used to activate a token for a digitization that has been approved and provisioned, but requires…
- `POST /token/activationmethods`: Used to retrieve the available Activation Methods for a token that is awaiting activation.
- `POST /token/comments`: Used to retrieve all comments associated with a token.
- `POST /token/delete`: Used to delete a token so that it may not initiate any new transactions.
- `POST /token/resendactivationcode`: Used to trigger the process of generating and sending a new Activation Code (for a specific token)…
- `POST /token/resetmobilepin`: Used to request that the Mobile PIN for a Mastercard Cloud-Based Payment token in a single issuer…
- `POST /token/statushistory`: Used to retrieve the historical statuses and lifecycle events for a token, such as when it was…
- `POST /token/suspend`: Used to suspend an active token so that it may not initiate any new transactions.
- `POST /token/unsuspend`: Used to unsuspend or resume a suspended token and return it to the active state where it may…
- `POST /token/update`: Used to update Account PAN Mapping Information or Issuer Product Configuration ID associated to a…
- `POST /transactions`: Used to retrieve transactions performed by a token.
- `POST /updatetokenassurance`: Used after an issuer has performed additional cardholder authentication to indicate an increased…

## Verify

Run `bun test` inside `packages/apisguru-apis-mastercard.com-mdes-2.0.7-swagger/`.
