---
name: apisguru-apis-googleapis-com-dfareporting-v3-4-openapi
description: Call the Campaign Manager 360 API API (version v3.4, 205 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-dfareporting-v3.4-openapi. Use when a task mentions Campaign Manager 360 API or operations such as dfareporting.files.get, dfareporting.userProfiles.list, dfareporting.userProfiles.get.
---

# Campaign Manager 360 API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Campaign Manager 360 API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-dfareporting-v3.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-dfareporting-v3.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dfareporting.googleapis.com/dfareporting/v3.4`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 205 shown)

- `dfareporting.files.get` — `GET /reports/{reportId}/files/{fileId}`: Retrieves a report file by its report ID and file ID.
- `dfareporting.userProfiles.list` — `GET /userprofiles`: Retrieves list of user profiles for a user.
- `dfareporting.userProfiles.get` — `GET /userprofiles/{profileId}`: Gets one user profile by ID.
- `dfareporting.accountActiveAdSummaries.get` — `GET /userprofiles/{profileId}/accountActiveAdSummaries/{summaryAccountId}`: Gets the account's active ad summary by account ID.
- `dfareporting.accountPermissionGroups.list` — `GET /userprofiles/{profileId}/accountPermissionGroups`: Retrieves the list of account permission groups.
- `dfareporting.accountPermissionGroups.get` — `GET /userprofiles/{profileId}/accountPermissionGroups/{id}`: Gets one account permission group by ID.
- `dfareporting.accountPermissions.list` — `GET /userprofiles/{profileId}/accountPermissions`: Retrieves the list of account permissions.
- `dfareporting.accountPermissions.get` — `GET /userprofiles/{profileId}/accountPermissions/{id}`: Gets one account permission by ID.
- `dfareporting.accountUserProfiles.list` — `GET /userprofiles/{profileId}/accountUserProfiles`: Retrieves a list of account user profiles, possibly filtered.
- `dfareporting.accountUserProfiles.update` — `PUT /userprofiles/{profileId}/accountUserProfiles`: Updates an existing account user profile.
- `dfareporting.accountUserProfiles.insert` — `POST /userprofiles/{profileId}/accountUserProfiles`: Inserts a new account user profile.
- `dfareporting.accountUserProfiles.patch` — `PATCH /userprofiles/{profileId}/accountUserProfiles`: Updates an existing account user profile.
- `dfareporting.accountUserProfiles.get` — `GET /userprofiles/{profileId}/accountUserProfiles/{id}`: Gets one account user profile by ID.
- `dfareporting.accounts.list` — `GET /userprofiles/{profileId}/accounts`: Retrieves the list of accounts, possibly filtered.
- `dfareporting.accounts.update` — `PUT /userprofiles/{profileId}/accounts`: Updates an existing account.
- `dfareporting.accounts.patch` — `PATCH /userprofiles/{profileId}/accounts`: Updates an existing account.
- `dfareporting.accounts.get` — `GET /userprofiles/{profileId}/accounts/{id}`: Gets one account by ID.
- `dfareporting.ads.list` — `GET /userprofiles/{profileId}/ads`: Retrieves a list of ads, possibly filtered.
- `dfareporting.ads.update` — `PUT /userprofiles/{profileId}/ads`: Updates an existing ad.
- `dfareporting.ads.insert` — `POST /userprofiles/{profileId}/ads`: Inserts a new ad.
- `dfareporting.ads.patch` — `PATCH /userprofiles/{profileId}/ads`: Updates an existing ad.
- `dfareporting.ads.get` — `GET /userprofiles/{profileId}/ads/{id}`: Gets one ad by ID.
- `dfareporting.advertiserGroups.list` — `GET /userprofiles/{profileId}/advertiserGroups`: Retrieves a list of advertiser groups, possibly filtered.
- `dfareporting.advertiserGroups.update` — `PUT /userprofiles/{profileId}/advertiserGroups`: Updates an existing advertiser group.
- `dfareporting.advertiserGroups.insert` — `POST /userprofiles/{profileId}/advertiserGroups`: Inserts a new advertiser group.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-dfareporting-v3.4-openapi/`.
