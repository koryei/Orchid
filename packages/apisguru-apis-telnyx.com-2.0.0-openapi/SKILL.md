---
name: apisguru-apis-telnyx-com-2-0-0-openapi
description: Call the Telnyx API API (version 2.0.0, 361 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-telnyx.com-2.0.0-openapi. Use when a task mentions Telnyx API or operations such as CreateBulkTelephonyCredential, DeleteBulkTelephonyCredential, UpdateBulkTelephonyCredential.
---

# Telnyx API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Telnyx API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-telnyx.com-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-telnyx.com-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.telnyx.com/v2`.
4. Authentication: HTTP Bearer (`BearerAuth`), HTTP Bearer (`bearerAuth`).

## Operations (25 of 361 shown)

- `CreateBulkTelephonyCredential` — `POST /actions/bulk/telephony_credentials`: Creates several credentials
- `DeleteBulkTelephonyCredential` — `DELETE /actions/bulk/telephony_credentials`: Delete several credentials
- `UpdateBulkTelephonyCredential` — `PATCH /actions/bulk/telephony_credentials`: Update several credentials
- `BulkSIMCardNetworkPreferences` — `PUT /actions/network_preferences/sim_cards`: Bulk Network Preferences for SIM cards
- `SimCardRegister` — `POST /actions/register/sim_cards`: Register SIM cards
- `BulkCredentialAction` — `POST /actions/{action}/telephony_credentials`: Perform activate or deactivate action on all credentials filtered by the provided tag.
- `findAddresss` — `GET /addresses`: List all addresses
- `CreateAddress` — `POST /addresses`: Creates an address
- `validateAddress` — `POST /addresses/actions/validate`: Validate an address
- `getAddress` — `GET /addresses/{id}`: Retrieve an address
- `DeleteAddress` — `DELETE /addresses/{id}`: Deletes an address
- `findAuthenticationProviders` — `GET /authentication_providers`: List all SSO authentication providers
- `CreateAuthenticationProvider` — `POST /authentication_providers`: Creates an authentication provider
- `getAuthenticationProvider` — `GET /authentication_providers/{id}`: Retrieve an authentication provider
- `DeleteAuthenticationProvider` — `DELETE /authentication_providers/{id}`: Deletes an authentication provider
- `updateAuthenticationProvider` — `PATCH /authentication_providers/{id}`: Update a authentication provider
- `listAvailablePhoneNumberBlocks` — `GET /available_phone_number_blocks`: List available phone number blocks
- `listAvailablePhoneNumbers` — `GET /available_phone_numbers`: List available phone numbers
- `getUserBalance` — `GET /balance`: Retrieve user balance details
- `listBillingGroups` — `GET /billing_groups`: List all billing groups
- `createBillingGroup` — `POST /billing_groups`: Create a billing group
- `retrieveBillingGroup` — `GET /billing_groups/{id}`: Retrieve a billing group
- `deleteBillingGroup` — `DELETE /billing_groups/{id}`: Delete a billing group
- `updateBillingGroup` — `PATCH /billing_groups/{id}`: Update a billing group
- `listCallControlApplications` — `GET /call_control_applications`: List call control applications

## Verify

Run `bun test` inside `packages/apisguru-apis-telnyx.com-2.0.0-openapi/`.
