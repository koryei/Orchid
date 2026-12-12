---
name: apisguru-apis-naviplancentral-com-factfinder-v1-swagger
description: Call the Advicent.FactFinderService API (version v1, 151 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-naviplancentral.com-factfinder-v1-swagger. Use when a task mentions Advicent.FactFinderService or operations such as AccountTypesGetByCountry, AccountTypesGetById, AccountsGetAccountsByFactFinderIdByFactfinderidExternalsourceid.
---

# Advicent.FactFinderService

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Advicent.FactFinderService API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-naviplancentral.com-factfinder-v1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-naviplancentral.com-factfinder-v1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://demo.uat.naviplancentral.com/factfinder`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 151 shown)

- `AccountTypesGetByCountry` — `GET /api/AccountTypes`: Description: This operation retrieves all Account Types for the specified country.
- `AccountTypesGetById` — `GET /api/AccountTypes/{id}`: Description: This operation retrieves all Account Types for the specified id.
- `AccountsGetAccountsByFactFinderIdByFactfinderidExternalsourceid` — `GET /api/Accounts`: Description: This operation retrieves all Accounts for the specified Fact Finder ID and/or…
- `AccountsPostByModel` — `POST /api/Accounts`: Description: The operation creates an Account.
- `AccountsGetAccountHoldingsByAccountid` — `GET /api/Accounts/{accountId}/Holdings`: Retrieves all holdings in the specified Account.
- `AccountsPutHoldingsByAccountidHoldings` — `PUT /api/Accounts/{accountId}/Holdings`: Updates all holdings associated with an account
- `AccountsPostAccountHoldingByAccountidModel` — `POST /api/Accounts/{accountId}/Holdings`: Creates a holding and adds it to an existing Account.
- `AccountsGetAccountHoldingByAccountidId` — `GET /api/Accounts/{accountId}/Holdings/{id}`: Description: This operation retrieves a single Account Holding for the specified Account Holding…
- `AccountsPutByAccountidIdHolding` — `PUT /api/Accounts/{accountId}/Holdings/{id}`: Updates a holding associated with an account
- `AccountsDeleteAccountHoldingByAccountidId` — `DELETE /api/Accounts/{accountId}/Holdings/{id}`: Description: This operation deletes a single Account Holding for the specified Account Holding ID…
- `AccountsGetSavingsStrategiesByAccountIdByAccountid` — `GET /api/Accounts/{accountId}/SavingsStrategies`: Get all of the savings strategies for a specific account
- `AccountsPostSavingsStrategyByAccountidSavingsstrategy` — `POST /api/Accounts/{accountId}/SavingsStrategies`: Creates a savings strategy on a specific account
- `AccountsDeleteSavingsStrategiesByAccountid` — `DELETE /api/Accounts/{accountId}/SavingsStrategies`: Deletes all savings strategies tied to an account
- `AccountsGetSavingsStrategiesByAccountIdAndSavingsStrategyIdByAccountidId` — `GET /api/Accounts/{accountId}/SavingsStrategies/{id}`: Get a specific savings strategy for an account
- `AccountsPutSavingsStrategyByAccountidIdSavingsstrategy` — `PUT /api/Accounts/{accountId}/SavingsStrategies/{id}`: Updates a specific savings strategy
- `AccountsDeleteSavingsStrategyByAccountidId` — `DELETE /api/Accounts/{accountId}/SavingsStrategies/{id}`: Deletes a specific savings strategy
- `AccountsGetById` — `GET /api/Accounts/{id}`: Description: This operation retrieves a single Account for the specified Account ID.
- `AccountsPutByIdModel` — `PUT /api/Accounts/{id}`: Description: The operation updates an Account, deletes associated saving strategies if the account…
- `AccountsDeleteAccountById` — `DELETE /api/Accounts/{id}`: Description: The operation removes an Account tied to a Fact Finder.
- `ClientsPostByModel` — `POST /api/Clients`: Description: This operation submits the Fact Finder data to an external system.
- `CriticalIllnessInsurancePoliciesGetCriticalIllnessInsurancePoliciesByFactFinderIdByFactfinderid` — `GET /api/CriticalIllnessInsurancePolicies`: Description: This operation retrieves all Critical Illness Insurance Policies for the specified…
- `CriticalIllnessInsurancePoliciesPostByModel` — `POST /api/CriticalIllnessInsurancePolicies`: Description: The operation creates a Critical Illness Insurance Policy.
- `CriticalIllnessInsurancePoliciesGetById` — `GET /api/CriticalIllnessInsurancePolicies/{id}`: Description: This operation retrieves a single Critical Illness Insurance Policy for the specified…
- `CriticalIllnessInsurancePoliciesPutByIdModel` — `PUT /api/CriticalIllnessInsurancePolicies/{id}`: Description: The operation updates a Critical Illness Insurance Policy.
- `CriticalIllnessInsurancePoliciesDeleteById` — `DELETE /api/CriticalIllnessInsurancePolicies/{id}`: Description: The operation removes a Critical Illness Insurance Policy tied to a Fact Finder.

## Verify

Run `bun test` inside `packages/apisguru-apis-naviplancentral.com-factfinder-v1-swagger/`.
