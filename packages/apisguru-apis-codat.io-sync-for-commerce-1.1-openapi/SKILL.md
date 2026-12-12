---
name: apisguru-apis-codat-io-sync-for-commerce-1-1-openapi
description: Call the Sync for Commerce API API (version 1.1, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-codat.io-sync-for-commerce-1.1-openapi. Use when a task mentions Sync for Commerce API or operations such as get-visible-accounts, request-sync, get-configuration.
---

# Sync for Commerce API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Sync for Commerce API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-codat.io-sync-for-commerce-1.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-codat.io-sync-for-commerce-1.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.codat.io`.
4. Authentication: API key (`authheader`).

## Operations (17)

- `get-visible-accounts` — `GET /clients/{clientId}/config/ui/accounts/platform/{platformKey}`: List visible accounts
- `request-sync` — `POST /companies/{companyId}/sync/commerce/latest`: Run a Commerce sync from the last successful sync
- `get-configuration` — `GET /config/companies/{companyId}/sync/commerce`: Retrieve config preferences set for a company.
- `set-configuration` — `POST /config/companies/{companyId}/sync/commerce`: Create or update configuration.
- `list-integrations` — `GET /config/integrations`: List information on Codat's supported integrations
- `get-integration-branding` — `GET /config/integrations/{platformKey}/branding`: Get branding for an integration
- `get-sync-flow-url` — `GET /config/sync/commerce/{commerceKey}/{accountingKey}/start`: Retrieve sync flow url
- `list-companies` — `GET /meta/companies`: List companies
- `create-company` — `POST /meta/companies/sync`: Create a sync for commerce company
- `list-connections` — `GET /meta/companies/{companyId}/connections`: List data connections
- `create-connection` — `POST /meta/companies/{companyId}/connections`: Create a data connection
- `update-connection` — `PATCH /meta/companies/{companyId}/connections/{connectionId}`: Update data connection
- `request-sync-for-date-range` — `POST /meta/companies/{companyId}/sync/commerce/historic`: Run a Commerce sync from a given date range
- `get-sync-status` — `GET /meta/companies/{companyId}/sync/commerce/status`: Get status for a company's syncs
- `update-visible-accounts-sync-flow` — `PATCH /sync/commerce/config/ui/accounts/platform/{commerceKey}`: Update the visible accounts on Sync Flow
- `get-config-text-sync-flow` — `GET /sync/commerce/config/ui/text`: Retrieve preferences for text fields on Sync Flow
- `update-config-text-sync-flow` — `PATCH /sync/commerce/config/ui/text`: Update preferences for text fields on sync flow

## Verify

Run `bun test` inside `packages/apisguru-apis-codat.io-sync-for-commerce-1.1-openapi/`.
