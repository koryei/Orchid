---
name: apisguru-apis-ebay-com-sell-account-v1-9-0-openapi
description: Call the Account API API (version v1.9.0, 36 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ebay.com-sell-account-v1.9.0-openapi. Use when a task mentions Account API or operations such as getAdvertisingEligibility, getCustomPolicies, createCustomPolicy.
---

# Account API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Account API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ebay.com-sell-account-v1.9.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ebay.com-sell-account-v1.9.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ebay.com{basePath}`.
4. Authentication: OAuth 2.0 (`apiauth`).

## Operations (25 of 36 shown)

- `getAdvertisingEligibility` — `GET /advertising_eligibility`: This method allows developers to check the seller eligibility status for eBay advertising programs.
- `getCustomPolicies` — `GET /custom_policy/`: This method retrieves the list of custom policies specified by the policytypes query parameter for…
- `createCustomPolicy` — `POST /custom_policy/`: This method creates a new custom policy in which a seller specifies their terms for complying with…
- `getCustomPolicy` — `GET /custom_policy/{custom_policy_id}`: This method retrieves the custom policy specified by the custompolicyid path parameter for the…
- `updateCustomPolicy` — `PUT /custom_policy/{custom_policy_id}`: This method updates an existing custom policy specified by the custompolicyid path parameter for…
- `getFulfillmentPolicies` — `GET /fulfillment_policy`: This method retrieves all the fulfillment policies configured for the marketplace you specify…
- `createFulfillmentPolicy` — `POST /fulfillment_policy/`: This method creates a new fulfillment policy where the policy encapsulates seller's terms for…
- `getFulfillmentPolicyByName` — `GET /fulfillment_policy/get_by_policy_name`: This method retrieves the details for a specific fulfillment policy.
- `getFulfillmentPolicy` — `GET /fulfillment_policy/{fulfillmentPolicyId}`: This method retrieves the complete details of a fulfillment policy.
- `updateFulfillmentPolicy` — `PUT /fulfillment_policy/{fulfillmentPolicyId}`: This method updates an existing fulfillment policy.
- `deleteFulfillmentPolicy` — `DELETE /fulfillment_policy/{fulfillmentPolicyId}`: This method deletes a fulfillment policy.
- `getKYC` — `GET /kyc`: Note: This method was originally created to see which onboarding requirements were still pending…
- `getPaymentPolicies` — `GET /payment_policy`: This method retrieves all the payment policies configured for the marketplace you specify using…
- `createPaymentPolicy` — `POST /payment_policy`: This method creates a new payment policy where the policy encapsulates seller's terms for order…
- `getPaymentPolicyByName` — `GET /payment_policy/get_by_policy_name`: This method retrieves the details of a specific payment policy.
- `getPaymentPolicy` — `GET /payment_policy/{payment_policy_id}`: This method retrieves the complete details of a payment policy.
- `updatePaymentPolicy` — `PUT /payment_policy/{payment_policy_id}`: This method updates an existing payment policy.
- `deletePaymentPolicy` — `DELETE /payment_policy/{payment_policy_id}`: This method deletes a payment policy.
- `getPaymentsProgram` — `GET /payments_program/{marketplace_id}/{payments_program_type}`: Note: This method is no longer applicable, as all seller accounts globally have been enabled for…
- `getPaymentsProgramOnboarding` — `GET /payments_program/{marketplace_id}/{payments_program_type}/onboarding`: Note: This method is no longer applicable, as all seller accounts globally have been enabled for…
- `getPrivileges` — `GET /privilege`: This method retrieves the seller's current set of privileges, including whether or not the…
- `getOptedInPrograms` — `GET /program/get_opted_in_programs`: This method gets a list of the seller programs that the seller has opted-in to.
- `optInToProgram` — `POST /program/opt_in`: This method opts the seller in to an eBay seller program.
- `optOutOfProgram` — `POST /program/opt_out`: This method opts the seller out of a seller program to which you have previously opted-in to.
- `getRateTables` — `GET /rate_table`: This method retrieves a seller's shipping rate tables for the country specified in the countrycode…

## Verify

Run `bun test` inside `packages/apisguru-apis-ebay.com-sell-account-v1.9.0-openapi/`.
