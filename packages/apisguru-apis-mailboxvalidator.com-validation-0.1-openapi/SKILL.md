---
name: apisguru-apis-mailboxvalidator-com-validation-0-1-openapi
description: Call the MailboxValidator Email Validation API (version 0.1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mailboxvalidator.com-validation-0.1-openapi. Use when a task mentions MailboxValidator Email Validation or operations such as GET /v1/validation/single.
---

# MailboxValidator Email Validation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MailboxValidator Email Validation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mailboxvalidator.com-validation-0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mailboxvalidator.com-validation-0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mailboxvalidator.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `GET /v1/validation/single`: The Single Validation API does validation on a single email address and returns all the validation…

## Verify

Run `bun test` inside `packages/apisguru-apis-mailboxvalidator.com-validation-0.1-openapi/`.
