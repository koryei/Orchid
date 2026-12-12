---
name: apisguru-apis-ote-godaddy-com-domains-1-0-0-openapi
description: Call the API API (version 1.0.0, 53 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ote-godaddy.com-domains-1.0.0-openapi. Use when a task mentions API or operations such as list, getAgreement, available.
---

# API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ote-godaddy.com-domains-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ote-godaddy.com-domains-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//api.ote-godaddy.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 53 shown)

- `list` — `GET /v1/domains`: Retrieve a list of Domains for the specified Shopper
- `getAgreement` — `GET /v1/domains/agreements`: Retrieve the legal agreement(s) required to purchase the specified TLD and add-ons
- `available` — `GET /v1/domains/available`: Determine whether or not the specified domain is available for purchase
- `availableBulk` — `POST /v1/domains/available`: Determine whether or not the specified domains are available for purchase
- `ContactsValidate` — `POST /v1/domains/contacts/validate`: Validate the request body using the Domain Contact Validation Schema for specified domains.
- `purchase` — `POST /v1/domains/purchase`: Purchase and register the specified Domain
- `schema` — `GET /v1/domains/purchase/schema/{tld}`: Retrieve the schema to be submitted when registering a Domain for the specified TLD
- `validate` — `POST /v1/domains/purchase/validate`: Validate the request body using the Domain Purchase Schema for the specified TLD
- `suggest` — `GET /v1/domains/suggest`: Suggest alternate Domain names based on a seed Domain, a set of keywords, or the shopper's…
- `tlds` — `GET /v1/domains/tlds`: Retrieves a list of TLDs supported and enabled for sale
- `get` — `GET /v1/domains/{domain}`: Retrieve details for the specified Domain
- `cancel` — `DELETE /v1/domains/{domain}`: Cancel a purchased domain
- `update` — `PATCH /v1/domains/{domain}`: Update details for the specified Domain
- `updateContacts` — `PATCH /v1/domains/{domain}/contacts`: Update domain
- `cancelPrivacy` — `DELETE /v1/domains/{domain}/privacy`: Submit a privacy cancellation request for the given domain
- `purchasePrivacy` — `POST /v1/domains/{domain}/privacy/purchase`: Purchase privacy for a specified domain
- `recordReplace` — `PUT /v1/domains/{domain}/records`: Replace all DNS Records for the specified Domain
- `recordAdd` — `PATCH /v1/domains/{domain}/records`: Add the specified DNS Records to the specified Domain
- `recordReplaceType` — `PUT /v1/domains/{domain}/records/{type}`: Replace all DNS Records for the specified Domain with the specified Type
- `recordGet` — `GET /v1/domains/{domain}/records/{type}/{name}`: Retrieve DNS Records for the specified Domain, optionally with the specified Type and/or Name
- `recordReplaceTypeName` — `PUT /v1/domains/{domain}/records/{type}/{name}`: Replace all DNS Records for the specified Domain with the specified Type and Name
- `recordDeleteTypeName` — `DELETE /v1/domains/{domain}/records/{type}/{name}`: Delete all DNS Records for the specified Domain with the specified Type and Name
- `renew` — `POST /v1/domains/{domain}/renew`: Renew the specified Domain
- `transferIn` — `POST /v1/domains/{domain}/transfer`: Purchase and start or restart transfer process
- `verifyEmail` — `POST /v1/domains/{domain}/verifyRegistrantEmail`: Re-send Contact E-mail Verification for specified Domain

## Verify

Run `bun test` inside `packages/apisguru-apis-ote-godaddy.com-domains-1.0.0-openapi/`.
