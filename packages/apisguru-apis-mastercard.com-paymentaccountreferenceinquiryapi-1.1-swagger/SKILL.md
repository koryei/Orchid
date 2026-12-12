---
name: apisguru-apis-mastercard-com-paymentaccountreferenceinquir-69797
description: Call the Payment Account Reference Inquiry API API (version 1.1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mastercard.com-paymentaccountreferenceinquiryapi-1.1-swagger. Use when a task mentions Payment Account Reference Inquiry API or operations such as POST /par/paymentaccountreference/1/0/getPaymentAccountReference.
---

# Payment Account Reference Inquiry API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Payment Account Reference Inquiry API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mastercard.com-paymentaccountreferenceinquiryapi-1.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mastercard.com-paymentaccountreferenceinquiryapi-1.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sandbox.mastercard.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `POST /par/paymentaccountreference/1/0/getPaymentAccountReference`: Submit an encrypted PAN to obtain the PAR linked to the account.

## Verify

Run `bun test` inside `packages/apisguru-apis-mastercard.com-paymentaccountreferenceinquiryapi-1.1-swagger/`.
