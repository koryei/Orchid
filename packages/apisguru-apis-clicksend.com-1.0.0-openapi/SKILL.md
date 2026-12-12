---
name: apisguru-apis-clicksend-com-1-0-0-openapi
description: Call the ClickSend REST API v3 API (version 1.0.0, 205 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-clicksend.com-1.0.0-openapi. Use when a task mentions ClickSend REST API v3 or operations such as Get account, Update Account, Create a new account.
---

# ClickSend REST API v3

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ClickSend REST API v3 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-clicksend.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-clicksend.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://rest.clicksend.com/v3`.
4. Authentication: HTTP Basic (`basic`).

## Operations (25 of 205 shown)

- `Get account` — `GET /account`: Get account
- `Update Account` — `PUT /account`: Update Account
- `Create a new account` — `POST /account`: Create a new account
- `Send account activation token` — `PUT /account-verify/send`: Send account activation token
- `Verify new account` — `PUT /account-verify/verify/{activation_token}`: Verify new account
- `Account Usage` — `GET /account/usage/{year}/{month}/{type}`: Account Usage
- `GET /automations/email/receipt`: List Rules
- `POST /automations/email/receipt`: Create a New Rule
- `GET /automations/email/receipt/{rule_id}`: Get a Specific Rule
- `PUT /automations/email/receipt/{rule_id}`: Update a Rule
- `DELETE /automations/email/receipt/{rule_id}`: Delete a Rule
- `GET /automations/fax/inbound`: List rules
- `POST /automations/fax/inbound`: Create a new rule
- `GET /automations/fax/inbound/{inbound_rule_id}`: Get a specific rule
- `PUT /automations/fax/inbound/{inbound_rule_id}`: Update a rule
- `DELETE /automations/fax/inbound/{inbound_rule_id}`: Delete a rule
- `List Rules` — `GET /automations/fax/receipts`: List Rules
- `Create a New Rule` — `POST /automations/fax/receipts`: Create a New Rule
- `Get a Specific Rule` — `GET /automations/fax/receipts/{rule_id}`: Get a Specific Rule
- `Update a Rule` — `PUT /automations/fax/receipts/{rule_id}`: Update a Rule
- `Delete a Rule` — `DELETE /automations/fax/receipts/{rule_id}`: Delete a Rule
- `List rules` — `GET /automations/sms/inbound`: List rules
- `Create a new rule` — `POST /automations/sms/inbound/`: Create a new rule
- `Get a specific rule` — `GET /automations/sms/inbound/{inbound_rule_id}`: Get a specific rule
- `Update a rule` — `PUT /automations/sms/inbound/{inbound_rule_id}`: Update a rule

## Verify

Run `bun test` inside `packages/apisguru-apis-clicksend.com-1.0.0-openapi/`.
