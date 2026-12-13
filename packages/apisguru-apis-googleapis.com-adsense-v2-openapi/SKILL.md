---
name: apisguru-apis-googleapis-com-adsense-v2-openapi
description: Call the AdSense Management API API (version v2, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-adsense-v2-openapi. Use when a task mentions AdSense Management API or operations such as adsense.accounts.list, adsense.accounts.reports.generate, adsense.accounts.reports.generateCsv.
---

# AdSense Management API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AdSense Management API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-adsense-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-adsense-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adsense.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (24)

- `adsense.accounts.list` — `GET /v2/accounts`: Lists all accounts available to this user.
- `adsense.accounts.reports.generate` — `GET /v2/{account}/reports:generate`: Generates an ad hoc report.
- `adsense.accounts.reports.generateCsv` — `GET /v2/{account}/reports:generateCsv`: Generates a csv formatted ad hoc report.
- `adsense.accounts.sites.get` — `GET /v2/{name}`: Gets information about the selected site.
- `adsense.accounts.adclients.customchannels.delete` — `DELETE /v2/{name}`: Deletes a custom channel.
- `adsense.accounts.adclients.customchannels.patch` — `PATCH /v2/{name}`: Updates a custom channel.
- `adsense.accounts.getAdBlockingRecoveryTag` — `GET /v2/{name}/adBlockingRecoveryTag`: Gets the ad blocking recovery tag of an account.
- `adsense.accounts.adclients.adunits.getAdcode` — `GET /v2/{name}/adcode`: Gets the ad unit code for a given ad unit.
- `adsense.accounts.reports.getSaved` — `GET /v2/{name}/saved`: Gets the saved report from the given resource name.
- `adsense.accounts.reports.saved.generate` — `GET /v2/{name}/saved:generate`: Generates a saved report.
- `adsense.accounts.reports.saved.generateCsv` — `GET /v2/{name}/saved:generateCsv`: Generates a csv formatted saved report.
- `adsense.accounts.adclients.list` — `GET /v2/{parent}/adclients`: Lists all the ad clients available in an account.
- `adsense.accounts.adclients.adunits.list` — `GET /v2/{parent}/adunits`: Lists all ad units under a specified account and ad client.
- `adsense.accounts.adclients.adunits.create` — `POST /v2/{parent}/adunits`: Creates an ad unit.
- `adsense.accounts.alerts.list` — `GET /v2/{parent}/alerts`: Lists all the alerts available in an account.
- `adsense.accounts.adclients.customchannels.list` — `GET /v2/{parent}/customchannels`: Lists all the custom channels available in an ad client.
- `adsense.accounts.adclients.customchannels.create` — `POST /v2/{parent}/customchannels`: Creates a custom channel.
- `adsense.accounts.payments.list` — `GET /v2/{parent}/payments`: Lists all the payments available for an account.
- `adsense.accounts.reports.saved.list` — `GET /v2/{parent}/reports/saved`: Lists saved reports.
- `adsense.accounts.sites.list` — `GET /v2/{parent}/sites`: Lists all the sites available in an account.
- `adsense.accounts.adclients.urlchannels.list` — `GET /v2/{parent}/urlchannels`: Lists active url channels.
- `adsense.accounts.listChildAccounts` — `GET /v2/{parent}:listChildAccounts`: Lists all accounts directly managed by the given AdSense account.
- `adsense.accounts.adclients.customchannels.listLinkedAdUnits` — `GET /v2/{parent}:listLinkedAdUnits`: Lists all the ad units available for a custom channel.
- `adsense.accounts.adclients.adunits.listLinkedCustomChannels` — `GET /v2/{parent}:listLinkedCustomChannels`: Lists all the custom channels available for an ad unit.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-adsense-v2-openapi/`.
