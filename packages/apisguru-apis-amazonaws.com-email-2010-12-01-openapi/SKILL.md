---
name: apisguru-apis-amazonaws-com-email-2010-12-01-openapi
description: Call the Amazon Simple Email Service API (version 2010-12-01, 142 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-email-2010-12-01-openapi. Use when a task mentions Amazon Simple Email Service or operations such as GETCloneReceiptRuleSet, POSTCloneReceiptRuleSet, GETCreateConfigurationSet.
---

# Amazon Simple Email Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Simple Email Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-email-2010-12-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-email-2010-12-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://email.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 142 shown)

- `GETCloneReceiptRuleSet` — `GET /#Action=CloneReceiptRuleSet`: Creates a receipt rule set by cloning an existing one.
- `POSTCloneReceiptRuleSet` — `POST /#Action=CloneReceiptRuleSet`: Creates a receipt rule set by cloning an existing one.
- `GETCreateConfigurationSet` — `GET /#Action=CreateConfigurationSet`: Creates a configuration set.
- `POSTCreateConfigurationSet` — `POST /#Action=CreateConfigurationSet`: Creates a configuration set.
- `GETCreateConfigurationSetEventDestination` — `GET /#Action=CreateConfigurationSetEventDestination`: Creates a configuration set event destination.
- `POSTCreateConfigurationSetEventDestination` — `POST /#Action=CreateConfigurationSetEventDestination`: Creates a configuration set event destination.
- `GETCreateConfigurationSetTrackingOptions` — `GET /#Action=CreateConfigurationSetTrackingOptions`: Creates an association between a configuration set and a custom domain for open and click event…
- `POSTCreateConfigurationSetTrackingOptions` — `POST /#Action=CreateConfigurationSetTrackingOptions`: Creates an association between a configuration set and a custom domain for open and click event…
- `GETCreateCustomVerificationEmailTemplate` — `GET /#Action=CreateCustomVerificationEmailTemplate`: Creates a new custom verification email template.
- `POSTCreateCustomVerificationEmailTemplate` — `POST /#Action=CreateCustomVerificationEmailTemplate`: Creates a new custom verification email template.
- `GETCreateReceiptFilter` — `GET /#Action=CreateReceiptFilter`: Creates a new IP address filter.
- `POSTCreateReceiptFilter` — `POST /#Action=CreateReceiptFilter`: Creates a new IP address filter.
- `GETCreateReceiptRule` — `GET /#Action=CreateReceiptRule`: Creates a receipt rule.
- `POSTCreateReceiptRule` — `POST /#Action=CreateReceiptRule`: Creates a receipt rule.
- `GETCreateReceiptRuleSet` — `GET /#Action=CreateReceiptRuleSet`: Creates an empty receipt rule set.
- `POSTCreateReceiptRuleSet` — `POST /#Action=CreateReceiptRuleSet`: Creates an empty receipt rule set.
- `GETCreateTemplate` — `GET /#Action=CreateTemplate`: Creates an email template.
- `POSTCreateTemplate` — `POST /#Action=CreateTemplate`: Creates an email template.
- `GETDeleteConfigurationSet` — `GET /#Action=DeleteConfigurationSet`: Deletes a configuration set.
- `POSTDeleteConfigurationSet` — `POST /#Action=DeleteConfigurationSet`: Deletes a configuration set.
- `GETDeleteConfigurationSetEventDestination` — `GET /#Action=DeleteConfigurationSetEventDestination`: Deletes a configuration set event destination.
- `POSTDeleteConfigurationSetEventDestination` — `POST /#Action=DeleteConfigurationSetEventDestination`: Deletes a configuration set event destination.
- `GETDeleteConfigurationSetTrackingOptions` — `GET /#Action=DeleteConfigurationSetTrackingOptions`: Deletes an association between a configuration set and a custom domain for open and click event…
- `POSTDeleteConfigurationSetTrackingOptions` — `POST /#Action=DeleteConfigurationSetTrackingOptions`: Deletes an association between a configuration set and a custom domain for open and click event…
- `GETDeleteCustomVerificationEmailTemplate` — `GET /#Action=DeleteCustomVerificationEmailTemplate`: Deletes an existing custom verification email template.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-email-2010-12-01-openapi/`.
