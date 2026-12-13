---
name: apisguru-apis-gsmtasks-com-2-4-13-openapi
description: Call the GSMTasks Project API API (version 2.4.13, 261 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-gsmtasks.com-2.4.13-openapi. Use when a task mentions GSMTasks Project API or operations such as accountroleslist, accountrolescreate, accountrolesretrieve.
---

# GSMTasks Project API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GSMTasks Project API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-gsmtasks.com-2.4.13-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-gsmtasks.com-2.4.13-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: API key (`tokenAuth`).

## Operations (25 of 261 shown)

- `accountroleslist` — `GET /account_roles/`
- `accountrolescreate` — `POST /account_roles/`
- `accountrolesretrieve` — `GET /account_roles/{id}/`
- `accountrolesupdate` — `PUT /account_roles/{id}/`
- `accountrolesdestroy` — `DELETE /account_roles/{id}/`
- `accountrolespartialupdate` — `PATCH /account_roles/{id}/`
- `accountrolesactivatecreate` — `POST /account_roles/{id}/activate/`
- `accountrolesnotifycreate` — `POST /account_roles/{id}/notify/`
- `accountrolestokenretrieve` — `GET /account_roles/{id}/token/`
- `accountslist` — `GET /accounts/`
- `accountsretrieve` — `GET /accounts/{id}/`
- `accountsupdate` — `PUT /accounts/{id}/`
- `accountspartialupdate` — `PATCH /accounts/{id}/`
- `accountsbraintreecustomerretrieve` — `GET /accounts/{id}/braintree_customer/`
- `accountschangeownercreate` — `POST /accounts/{id}/change_owner/`
- `accountsmanagersretrieve` — `GET /accounts/{id}/managers/`
- `accountsmanagerscreate` — `POST /accounts/{id}/managers/`
- `accountsmanagersdestroy` — `DELETE /accounts/{id}/managers/`
- `accountsstripeattachpaymentmethodupdate` — `PUT /accounts/{id}/stripe_attach_payment_method/`: Action to (re)set the account stripe customer and payment method to new values.
- `accountsstripecreatesetupintentupdate` — `PUT /accounts/{id}/stripe_create_setup_intent/`: Action to start a new setup intent.
- `accountsstripecreatesetupintentcreate` — `POST /accounts/{id}/stripe_create_setup_intent/`: Action to start a new setup intent.
- `accountsstripedetachpaymentmethodupdate` — `PUT /accounts/{id}/stripe_detach_payment_method/`: Detached payment method from the customer.
- `accountsstripegetpaymentmethodretrieve` — `GET /accounts/{id}/stripe_get_payment_method/`: Fetch a single payment method from stripe.
- `accountsstripegetsetupattemptretrieve` — `GET /accounts/{id}/stripe_get_setup_attempt/`: Fetch a single setup intent
- `accountsstripegetsetupintentretrieve` — `GET /accounts/{id}/stripe_get_setup_intent/`: Fetch a single setup intent

## Verify

Run `bun test` inside `packages/apisguru-apis-gsmtasks.com-2.4.13-openapi/`.
