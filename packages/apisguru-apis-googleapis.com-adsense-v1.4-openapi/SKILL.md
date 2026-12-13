---
name: apisguru-apis-googleapis-com-adsense-v1-4-openapi
description: Call the AdSense Management API API (version v1.4, 39 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-adsense-v1.4-openapi. Use when a task mentions AdSense Management API or operations such as adsense.accounts.list, adsense.accounts.get, adsense.accounts.adclients.list.
---

# AdSense Management API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AdSense Management API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-adsense-v1.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-adsense-v1.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/adsense/v1.4`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 39 shown)

- `adsense.accounts.list` — `GET /accounts`: List all accounts available to this AdSense account.
- `adsense.accounts.get` — `GET /accounts/{accountId}`: Get information about the selected AdSense account.
- `adsense.accounts.adclients.list` — `GET /accounts/{accountId}/adclients`: List all ad clients in the specified account.
- `adsense.accounts.adclients.getAdCode` — `GET /accounts/{accountId}/adclients/{adClientId}/adcode`: Get Auto ad code for a given ad client.
- `adsense.accounts.adunits.list` — `GET /accounts/{accountId}/adclients/{adClientId}/adunits`: List all ad units in the specified ad client for the specified account.
- `adsense.accounts.adunits.get` — `GET /accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}`: Gets the specified ad unit in the specified ad client for the specified account.
- `adsense.accounts.adunits.getAdCode` — `GET /accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}/adcode`: Get ad code for the specified ad unit.
- `adsense.accounts.adunits.customchannels.list` — `GET /accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}/customchannels`: List all custom channels which the specified ad unit belongs to.
- `adsense.accounts.customchannels.list` — `GET /accounts/{accountId}/adclients/{adClientId}/customchannels`: List all custom channels in the specified ad client for the specified account.
- `adsense.accounts.customchannels.get` — `GET /accounts/{accountId}/adclients/{adClientId}/customchannels/{customChannelId}`: Get the specified custom channel from the specified ad client for the specified account.
- `adsense.accounts.customchannels.adunits.list` — `GET /accounts/{accountId}/adclients/{adClientId}/customchannels/{customChannelId}/adunits`: List all ad units in the specified custom channel.
- `adsense.accounts.urlchannels.list` — `GET /accounts/{accountId}/adclients/{adClientId}/urlchannels`: List all URL channels in the specified ad client for the specified account.
- `adsense.accounts.alerts.list` — `GET /accounts/{accountId}/alerts`: List the alerts for the specified AdSense account.
- `adsense.accounts.alerts.delete` — `DELETE /accounts/{accountId}/alerts/{alertId}`: Dismiss (delete) the specified alert from the specified publisher AdSense account.
- `adsense.accounts.payments.list` — `GET /accounts/{accountId}/payments`: List the payments for the specified AdSense account.
- `adsense.accounts.reports.generate` — `GET /accounts/{accountId}/reports`: Generate an AdSense report based on the report request sent in the query parameters.
- `adsense.accounts.reports.saved.list` — `GET /accounts/{accountId}/reports/saved`: List all saved reports in the specified AdSense account.
- `adsense.accounts.reports.saved.generate` — `GET /accounts/{accountId}/reports/{savedReportId}`: Generate an AdSense report based on the saved report ID sent in the query parameters.
- `adsense.accounts.savedadstyles.list` — `GET /accounts/{accountId}/savedadstyles`: List all saved ad styles in the specified account.
- `adsense.accounts.savedadstyles.get` — `GET /accounts/{accountId}/savedadstyles/{savedAdStyleId}`: List a specific saved ad style for the specified account.
- `adsense.adclients.list` — `GET /adclients`: List all ad clients in this AdSense account.
- `adsense.adunits.list` — `GET /adclients/{adClientId}/adunits`: List all ad units in the specified ad client for this AdSense account.
- `adsense.adunits.get` — `GET /adclients/{adClientId}/adunits/{adUnitId}`: Gets the specified ad unit in the specified ad client.
- `adsense.adunits.getAdCode` — `GET /adclients/{adClientId}/adunits/{adUnitId}/adcode`: Get ad code for the specified ad unit.
- `adsense.adunits.customchannels.list` — `GET /adclients/{adClientId}/adunits/{adUnitId}/customchannels`: List all custom channels which the specified ad unit belongs to.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-adsense-v1.4-openapi/`.
