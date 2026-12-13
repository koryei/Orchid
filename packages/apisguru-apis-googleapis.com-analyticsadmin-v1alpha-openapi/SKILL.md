---
name: apisguru-apis-googleapis-com-analyticsadmin-v1alpha-openapi
description: Call the Google Analytics Admin API API (version v1alpha, 67 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-analyticsadmin-v1alpha-openapi. Use when a task mentions Google Analytics Admin API or operations such as analyticsadmin.accountSummaries.list, analyticsadmin.accounts.list, analyticsadmin.accounts.provisionAccountTicket.
---

# Google Analytics Admin API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Analytics Admin API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-analyticsadmin-v1alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-analyticsadmin-v1alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://analyticsadmin.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 67 shown)

- `analyticsadmin.accountSummaries.list` — `GET /v1alpha/accountSummaries`: Returns summaries of all accounts accessible by the caller.
- `analyticsadmin.accounts.list` — `GET /v1alpha/accounts`: Returns all accounts accessible by the caller.
- `analyticsadmin.accounts.provisionAccountTicket` — `POST /v1alpha/accounts:provisionAccountTicket`: Requests a ticket for creating an account.
- `analyticsadmin.properties.list` — `GET /v1alpha/properties`: Returns child Properties under the specified parent Account.
- `analyticsadmin.properties.create` — `POST /v1alpha/properties`: Creates an "GA4" property with the specified location and attributes.
- `analyticsadmin.properties.createConnectedSiteTag` — `POST /v1alpha/properties:createConnectedSiteTag`: Creates a connected site tag for a Universal Analytics property.
- `analyticsadmin.properties.createRollupProperty` — `POST /v1alpha/properties:createRollupProperty`: Create a roll-up property and all roll-up property source links.
- `analyticsadmin.properties.createSubproperty` — `POST /v1alpha/properties:createSubproperty`: Create a subproperty and a subproperty event filter that applies to the created subproperty.
- `analyticsadmin.properties.deleteConnectedSiteTag` — `POST /v1alpha/properties:deleteConnectedSiteTag`: Deletes a connected site tag for a Universal Analytics property.
- `analyticsadmin.properties.fetchAutomatedGa4ConfigurationOptOut` — `POST /v1alpha/properties:fetchAutomatedGa4ConfigurationOptOut`: Fetches the opt out status for the automated GA4 setup process for a UA property.
- `analyticsadmin.properties.fetchConnectedGa4Property` — `GET /v1alpha/properties:fetchConnectedGa4Property`: Given a specified UA property, looks up the GA4 property connected to it.
- `analyticsadmin.properties.listConnectedSiteTags` — `POST /v1alpha/properties:listConnectedSiteTags`: Lists the connected site tags for a Universal Analytics property.
- `analyticsadmin.properties.setAutomatedGa4ConfigurationOptOut` — `POST /v1alpha/properties:setAutomatedGa4ConfigurationOptOut`: Sets the opt out status for the automated GA4 setup process for a UA property.
- `analyticsadmin.accounts.searchChangeHistoryEvents` — `POST /v1alpha/{account}:searchChangeHistoryEvents`: Searches through all changes to an account or its children given the specified set of filters.
- `analyticsadmin.properties.runAccessReport` — `POST /v1alpha/{entity}:runAccessReport`: Returns a customized report of data access records.
- `analyticsadmin.properties.subpropertyEventFilters.get` — `GET /v1alpha/{name}`: Lookup for a single subproperty Event Filter.
- `analyticsadmin.properties.subpropertyEventFilters.delete` — `DELETE /v1alpha/{name}`: Deletes a subproperty event filter.
- `analyticsadmin.properties.subpropertyEventFilters.patch` — `PATCH /v1alpha/{name}`: Updates a subproperty Event Filter.
- `analyticsadmin.properties.displayVideo360AdvertiserLinkProposals.approve` — `POST /v1alpha/{name}:approve`: Approves a DisplayVideo360AdvertiserLinkProposal.
- `analyticsadmin.properties.customMetrics.archive` — `POST /v1alpha/{name}:archive`: Archives a CustomMetric on a property.
- `analyticsadmin.properties.displayVideo360AdvertiserLinkProposals.cancel` — `POST /v1alpha/{name}:cancel`: Cancels a DisplayVideo360AdvertiserLinkProposal.
- `analyticsadmin.properties.accessBindings.list` — `GET /v1alpha/{parent}/accessBindings`: Lists all access bindings on an account or property.
- `analyticsadmin.properties.accessBindings.create` — `POST /v1alpha/{parent}/accessBindings`: Creates an access binding on an account or property.
- `analyticsadmin.properties.accessBindings.batchCreate` — `POST /v1alpha/{parent}/accessBindings:batchCreate`: Creates information about multiple access bindings to an account or property.
- `analyticsadmin.properties.accessBindings.batchDelete` — `POST /v1alpha/{parent}/accessBindings:batchDelete`: Deletes information about multiple users' links to an account or property.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-analyticsadmin-v1alpha-openapi/`.
