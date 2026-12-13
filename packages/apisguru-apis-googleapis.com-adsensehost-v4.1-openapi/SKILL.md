---
name: apisguru-apis-googleapis-com-adsensehost-v4-1-openapi
description: Call the AdSense Host API API (version v4.1, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-adsensehost-v4.1-openapi. Use when a task mentions AdSense Host API or operations such as adsensehost.accounts.list, adsensehost.accounts.get, adsensehost.accounts.adclients.list.
---

# AdSense Host API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AdSense Host API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-adsensehost-v4.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-adsensehost-v4.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/adsensehost/v4.1`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 26 shown)

- `adsensehost.accounts.list` — `GET /accounts`: List hosted accounts associated with this AdSense account by ad client id.
- `adsensehost.accounts.get` — `GET /accounts/{accountId}`: Get information about the selected associated AdSense account.
- `adsensehost.accounts.adclients.list` — `GET /accounts/{accountId}/adclients`: List all hosted ad clients in the specified hosted account.
- `adsensehost.accounts.adclients.get` — `GET /accounts/{accountId}/adclients/{adClientId}`: Get information about one of the ad clients in the specified publisher's AdSense account.
- `adsensehost.accounts.adunits.list` — `GET /accounts/{accountId}/adclients/{adClientId}/adunits`: List all ad units in the specified publisher's AdSense account.
- `adsensehost.accounts.adunits.update` — `PUT /accounts/{accountId}/adclients/{adClientId}/adunits`: Update the supplied ad unit in the specified publisher AdSense account.
- `adsensehost.accounts.adunits.insert` — `POST /accounts/{accountId}/adclients/{adClientId}/adunits`: Insert the supplied ad unit into the specified publisher AdSense account.
- `adsensehost.accounts.adunits.patch` — `PATCH /accounts/{accountId}/adclients/{adClientId}/adunits`: Update the supplied ad unit in the specified publisher AdSense account.
- `adsensehost.accounts.adunits.get` — `GET /accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}`: Get the specified host ad unit in this AdSense account.
- `adsensehost.accounts.adunits.delete` — `DELETE /accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}`: Delete the specified ad unit from the specified publisher AdSense account.
- `adsensehost.accounts.adunits.getAdCode` — `GET /accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}/adcode`: Get ad code for the specified ad unit, attaching the specified host custom channels.
- `adsensehost.accounts.reports.generate` — `GET /accounts/{accountId}/reports`: Generate an AdSense report based on the report request sent in the query parameters.
- `adsensehost.adclients.list` — `GET /adclients`: List all host ad clients in this AdSense account.
- `adsensehost.adclients.get` — `GET /adclients/{adClientId}`: Get information about one of the ad clients in the Host AdSense account.
- `adsensehost.customchannels.list` — `GET /adclients/{adClientId}/customchannels`: List all host custom channels in this AdSense account.
- `adsensehost.customchannels.update` — `PUT /adclients/{adClientId}/customchannels`: Update a custom channel in the host AdSense account.
- `adsensehost.customchannels.insert` — `POST /adclients/{adClientId}/customchannels`: Add a new custom channel to the host AdSense account.
- `adsensehost.customchannels.patch` — `PATCH /adclients/{adClientId}/customchannels`: Update a custom channel in the host AdSense account.
- `adsensehost.customchannels.get` — `GET /adclients/{adClientId}/customchannels/{customChannelId}`: Get a specific custom channel from the host AdSense account.
- `adsensehost.customchannels.delete` — `DELETE /adclients/{adClientId}/customchannels/{customChannelId}`: Delete a specific custom channel from the host AdSense account.
- `adsensehost.urlchannels.list` — `GET /adclients/{adClientId}/urlchannels`: List all host URL channels in the host AdSense account.
- `adsensehost.urlchannels.insert` — `POST /adclients/{adClientId}/urlchannels`: Add a new URL channel to the host AdSense account.
- `adsensehost.urlchannels.delete` — `DELETE /adclients/{adClientId}/urlchannels/{urlChannelId}`: Delete a URL channel from the host AdSense account.
- `adsensehost.associationsessions.start` — `GET /associationsessions/start`: Create an association session for initiating an association with an AdSense user.
- `adsensehost.associationsessions.verify` — `GET /associationsessions/verify`: Verify an association session after the association callback returns from AdSense signup.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-adsensehost-v4.1-openapi/`.
