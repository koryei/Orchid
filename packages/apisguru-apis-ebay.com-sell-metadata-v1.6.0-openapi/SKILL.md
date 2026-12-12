---
name: apisguru-apis-ebay-com-sell-metadata-v1-6-0-openapi
description: Call the Metadata API API (version v1.6.0, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ebay.com-sell-metadata-v1.6.0-openapi. Use when a task mentions Metadata API or operations such as getSalesTaxJurisdictions, getAutomotivePartsCompatibilityPolicies, getExtendedProducerResponsibilityPolicies.
---

# Metadata API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Metadata API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ebay.com-sell-metadata-v1.6.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ebay.com-sell-metadata-v1.6.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ebay.com{basePath}`.
4. Authentication: OAuth 2.0 (`apiauth`).

## Operations (8)

- `getSalesTaxJurisdictions` — `GET /country/{countryCode}/sales_tax_jurisdiction`: This method retrieves all the sales tax jurisdictions for the country that you specify in the…
- `getAutomotivePartsCompatibilityPolicies` — `GET /marketplace/{marketplace_id}/get_automotive_parts_compatibility_policies`: This method returns the eBay policies that define how to list automotive-parts-compatibility items…
- `getExtendedProducerResponsibilityPolicies` — `GET /marketplace/{marketplace_id}/get_extended_producer_responsibility_policies`: This method returns the Extended Producer Responsibility policies for one, multiple, or all eBay…
- `getHazardousMaterialsLabels` — `GET /marketplace/{marketplace_id}/get_hazardous_materials_labels`: This method returns hazardous materials label information for the specified eBay marketplace.
- `getItemConditionPolicies` — `GET /marketplace/{marketplace_id}/get_item_condition_policies`: This method returns item condition metadata on one, multiple, or all eBay categories on an eBay…
- `getListingStructurePolicies` — `GET /marketplace/{marketplace_id}/get_listing_structure_policies`: This method returns the eBay policies that define the allowed listing structures for the…
- `getNegotiatedPricePolicies` — `GET /marketplace/{marketplace_id}/get_negotiated_price_policies`: This method returns the eBay policies that define the supported negotiated price features (like…
- `getReturnPolicies` — `GET /marketplace/{marketplace_id}/get_return_policies`: This method returns the eBay policies that define whether or not you must include a return policy…

## Verify

Run `bun test` inside `packages/apisguru-apis-ebay.com-sell-metadata-v1.6.0-openapi/`.
