---
name: apisguru-apis-googleapis-com-cloudchannel-v1-openapi
description: Call the Cloud Channel API API (version v1, 43 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudchannel-v1-openapi. Use when a task mentions Cloud Channel API or operations such as cloudchannel.products.list, cloudchannel.accounts.listSubscribers, cloudchannel.accounts.register.
---

# Cloud Channel API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Channel API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudchannel-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudchannel-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudchannel.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 43 shown)

- `cloudchannel.products.list` — `GET /v1/products`: Lists the Products the reseller is authorized to sell.
- `cloudchannel.accounts.listSubscribers` — `GET /v1/{account}:listSubscribers`: Lists service accounts with subscriber privileges on the Cloud Pub/Sub topic created for this…
- `cloudchannel.accounts.register` — `POST /v1/{account}:register`: Registers a service account with subscriber privileges on the Cloud Pub/Sub topic for this Channel…
- `cloudchannel.accounts.unregister` — `POST /v1/{account}:unregister`: Unregisters a service account with subscriber privileges on the Cloud Pub/Sub topic created for…
- `cloudchannel.accounts.customers.listPurchasableOffers` — `GET /v1/{customer}:listPurchasableOffers`: Lists the following: Offers that you can purchase for a customer.
- `cloudchannel.accounts.customers.listPurchasableSkus` — `GET /v1/{customer}:listPurchasableSkus`: Lists the following: SKUs that you can purchase for a customer SKUs that you can upgrade or…
- `cloudchannel.accounts.customers.provisionCloudIdentity` — `POST /v1/{customer}:provisionCloudIdentity`: Creates a Cloud Identity for the given customer using the customer's information, or the…
- `cloudchannel.accounts.customers.queryEligibleBillingAccounts` — `GET /v1/{customer}:queryEligibleBillingAccounts`: Lists the billing accounts that are eligible to purchase particular SKUs for a given customer.
- `cloudchannel.accounts.customers.entitlements.lookupOffer` — `GET /v1/{entitlement}:lookupOffer`: Returns the requested Offer resource.
- `cloudchannel.operations.list` — `GET /v1/{name}`: Lists operations that match the specified filter in the request.
- `cloudchannel.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `cloudchannel.accounts.customers.customerRepricingConfigs.patch` — `PATCH /v1/{name}`: Updates a CustomerRepricingConfig.
- `cloudchannel.accounts.customers.entitlements.activate` — `POST /v1/{name}:activate`: Activates a previously suspended entitlement.
- `cloudchannel.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `cloudchannel.accounts.customers.entitlements.changeOffer` — `POST /v1/{name}:changeOffer`: Updates the Offer for an existing customer entitlement.
- `cloudchannel.accounts.customers.entitlements.changeParameters` — `POST /v1/{name}:changeParameters`: Change parameters of the entitlement.
- `cloudchannel.accounts.customers.entitlements.changeRenewalSettings` — `POST /v1/{name}:changeRenewalSettings`: Updates the renewal settings for an existing customer entitlement.
- `cloudchannel.accounts.reports.run` — `POST /v1/{name}:run`: Begins generation of data for a given report.
- `cloudchannel.accounts.customers.entitlements.startPaidService` — `POST /v1/{name}:startPaidService`: Starts paid service for a trial entitlement.
- `cloudchannel.accounts.customers.entitlements.suspend` — `POST /v1/{name}:suspend`: Suspends a previously fulfilled entitlement.
- `cloudchannel.accounts.skuGroups.billableSkus.list` — `GET /v1/{parent}/billableSkus`: Lists the Billable SKUs in a given SKU group.
- `cloudchannel.accounts.channelPartnerLinks.list` — `GET /v1/{parent}/channelPartnerLinks`: List ChannelPartnerLinks belonging to a distributor.
- `cloudchannel.accounts.channelPartnerLinks.create` — `POST /v1/{parent}/channelPartnerLinks`: Initiates a channel partner link between a distributor and a reseller, or between resellers in an…
- `cloudchannel.accounts.channelPartnerLinks.channelPartnerRepricingConfigs.list` — `GET /v1/{parent}/channelPartnerRepricingConfigs`: Lists information about how a Reseller modifies their bill before sending it to a ChannelPartner.
- `cloudchannel.accounts.channelPartnerLinks.channelPartnerRepricingConfigs.create` — `POST /v1/{parent}/channelPartnerRepricingConfigs`: Creates a ChannelPartnerRepricingConfig.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudchannel-v1-openapi/`.
