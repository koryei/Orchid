---
name: apisguru-apis-amazonaws-com-account-2021-02-01-openapi
description: Call the AWS Account API (version 2021-02-01, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-account-2021-02-01-openapi. Use when a task mentions AWS Account or operations such as DeleteAlternateContact, DisableRegion, EnableRegion.
---

# AWS Account

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Account API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-account-2021-02-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-account-2021-02-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://account.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (9)

- `DeleteAlternateContact` — `POST /deleteAlternateContact`: Deletes the specified alternate contact from an Amazon Web Services account.
- `DisableRegion` — `POST /disableRegion`: Disables (opts-out) a particular Region for an account.
- `EnableRegion` — `POST /enableRegion`: Enables (opts-in) a particular Region for an account.
- `GetAlternateContact` — `POST /getAlternateContact`: Retrieves the specified alternate contact attached to an Amazon Web Services account.
- `GetContactInformation` — `POST /getContactInformation`: Retrieves the primary contact information of an Amazon Web Services account.
- `GetRegionOptStatus` — `POST /getRegionOptStatus`: Retrieves the opt-in status of a particular Region.
- `ListRegions` — `POST /listRegions`: Lists all the Regions for a given account and their respective opt-in statuses.
- `PutAlternateContact` — `POST /putAlternateContact`: Modifies the specified alternate contact attached to an Amazon Web Services account.
- `PutContactInformation` — `POST /putContactInformation`: Updates the primary contact information of an Amazon Web Services account.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-account-2021-02-01-openapi/`.
