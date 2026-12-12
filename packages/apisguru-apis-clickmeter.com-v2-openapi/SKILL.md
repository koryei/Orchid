---
name: apisguru-apis-clickmeter-com-v2-openapi
description: Call the ClickMeter API API (version v2, 104 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-clickmeter.com-v2-openapi. Use when a task mentions ClickMeter API or operations such as AccountGet, AccountPost, AccountGetDomainWhitelist.
---

# ClickMeter API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ClickMeter API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-clickmeter.com-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-clickmeter.com-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://apiv2.clickmeter.com:80`.
4. Authentication: API key (`apikey`).

## Operations (25 of 104 shown)

- `AccountGet` — `GET /account`: Retrieve current account data
- `AccountPost` — `POST /account`: Update current account data
- `AccountGetDomainWhitelist` — `GET /account/domainwhitelist`: Retrieve list of a domains allowed to redirect in DDU mode
- `AccountPutDomainWhitelist` — `POST /account/domainwhitelist`: Create an domain entry
- `AccountDeleteDomainWhitelist` — `DELETE /account/domainwhitelist/{whitelistId}`: Delete an domain entry
- `AccountGetGuests` — `GET /account/guests`: Retrieve list of a guest
- `AccountPutGuest` — `POST /account/guests`: Create a guest
- `AccountGetGuestsCount` — `GET /account/guests/count`: Retrieve count of guests
- `AccountGetGuest` — `GET /account/guests/{guestId}`: Retrieve a guest
- `AccountPostGuest` — `POST /account/guests/{guestId}`: Update a guest
- `AccountDeleteGuest` — `DELETE /account/guests/{guestId}`: Delete a guest
- `AccountGetPermissions` — `GET /account/guests/{guestId}/permissions`: Retrieve permissions for a guest
- `AccountGetPermissionsCount` — `GET /account/guests/{guestId}/permissions/count`: Retrieve count of the permissions for a guest
- `AccountPatchPermissions` — `PUT /account/guests/{guestId}/{type}/permissions/patch`: Change the permission on a shared object
- `POST /account/guests/{guestId}/{type}/permissions/patch`: Change the permission on a shared object
- `AccountGetIpBlacklist` — `GET /account/ipblacklist`: Retrieve list of a ip to exclude from event tracking
- `AccountPutIpBlacklist` — `POST /account/ipblacklist`: Create an ip blacklist entry
- `AccountDeleteIpBlacklist` — `DELETE /account/ipblacklist/{blacklistId}`: Delete an ip blacklist entry
- `AccountGetPlan` — `GET /account/plan`: Retrieve current account plan
- `AggregatedGetStatisticsSingle` — `GET /aggregated`: Retrieve statistics about this customer for a timeframe
- `AggregatedGetStatisticsList` — `GET /aggregated/list`: Retrieve statistics about this customer for a timeframe grouped by some temporal entity…
- `AggregatedGetConversionsSummary` — `GET /aggregated/summary/conversions`: Retrieve statistics about a subset of conversions for a timeframe with conversions data
- `AggregatedGetDatapointsSummary` — `GET /aggregated/summary/datapoints`: Retrieve statistics about a subset of datapoints for a timeframe with datapoints data
- `AggregatedGetGroupsSummary` — `GET /aggregated/summary/groups`: Retrieve statistics about a subset of groups for a timeframe with groups data
- `ClickStreamGet` — `GET /clickstream`: Retrieve the latest list of events of this account. Limited to last 100.

## Verify

Run `bun test` inside `packages/apisguru-apis-clickmeter.com-v2-openapi/`.
