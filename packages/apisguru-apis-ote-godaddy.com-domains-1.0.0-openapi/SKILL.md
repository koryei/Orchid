---
name: apisguru-apis-ote-godaddy-com-domains-1-0-0-openapi
description: Work with domains through the GoDaddy Domains API (OTE, version 1.0.0, 53 operations) from TypeScript or through MCP tools, using the zero-dependency Orchid package apisguru-apis-ote-godaddy.com-domains-1.0.0-openapi. Use for domain availability checks, purchases, renewals, transfers, DNS records, contacts, privacy, forwarding and notifications.
---

# GoDaddy Domains API (OTE)

<!-- orchid-docs: baseline -->

## When to use this

Use this package when a task is about registering or managing domain names
through GoDaddy's Domains API:

- "Is `example.com` available, and what does it cost?" → `checkAvailability` (`GET /v1/domains/available`).
- "Check these 50 domain names at once." → `checkAvailabilityBulk` (`POST /v1/domains/available`).
- "Which TLDs can I sell?" → `listTlds` (`GET /v1/domains/tlds`).
- "What agreements must a buyer accept for a `.com` purchase?" → `getAgreements` (`GET /v1/domains/agreements`).
- "What does the purchase form for `.io` require?" → `getPurchaseSchema` (`GET /v1/domains/purchase/schema/{tld}`).
- "Buy `example.com` for one year." → `purchaseDomain` (`POST /v1/domains/purchase`) or `registerDomain` (`POST /v2/customers/{customerId}/domains/register`).
- "Renew it for two more years." → `renewDomain` (`POST /v1/domains/{domain}/renew`) or `renewDomainV2` (`POST /v2/customers/{customerId}/domains/{domain}/renew`).
- "Move this domain in from another registrar / accept or cancel the transfer." → `transferIn`, `acceptTransferIn`, `cancelTransferIn`, `restartTransferIn`, `retryTransferIn` (the `/transfer` and `/transferIn*` paths).
- "Point `www.example.com` at another site." → `createForwarding`, `putForwarding`, `getForwarding`, `deleteForwarding` (`/v2/customers/{customerId}/domains/forwards/{fqdn}`).
- "Read or change the DNS records." → `getRecordsByTypeName`, `addRecords`, `replaceRecords`, `replaceRecordsByType`, `replaceRecordsByTypeName`, `deleteRecordsByTypeName` (`/v1/domains/{domain}/records...`).
- "Update the registrant contact, or turn on privacy." → `updateContacts` (`PATCH /v1/domains/{domain}/contacts`), `purchasePrivacy`, `cancelPrivacy`.
- "What is the next notification for this customer, and how do I acknowledge it?" → `getNextNotification`, `acknowledgeNotification`, `optInNotificationTypes`.
- "Suggest names similar to my idea." → `suggestDomains` (`GET /v1/domains/suggest`).
- "Is GoDaddy doing maintenance right now?" → `listMaintenances`, `getMaintenance`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ote-godaddy.com-domains-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and `createClient(config)` returns a `GoDaddyDomainsClient`.
2. MCP: the tools live in `packages/apisguru-apis-ote-godaddy.com-domains-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; call one with `callTool(name, input, context)`.
3. Base URL: `https://api.ote-godaddy.com` (the OpenAPI document lists `//api.ote-godaddy.com`).
4. Authentication: the OpenAPI document declares no security scheme. The client sends `sso-key <apiKey>:<apiSecret>` when you pass `apiKey` and `apiSecret`, or `Bearer <token>` when you pass `accessToken`. Pass `shopperId` for the `X-Shopper-Id` header.
5. Two identifiers are easy to mix up: `shopperId` (up to 10 digits) and `customerId` (a UUID, used by every `/v2/customers/{customerId}/...` path).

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

## Cautions

- Purchases, renewals and transfers cost money and are not reversible by a retry. Validate first with `validatePurchase` or `validateRegistration`, and read the agreements with `getAgreements`.
- Many delete operations (`cancelDomain`, `deleteRecordsByTypeName`, `cancelAction`) cannot be undone.
- The OTE base URL is a test environment; do not assume real registrations happen there.

## Verify

Run `bun test` inside `packages/apisguru-apis-ote-godaddy.com-domains-1.0.0-openapi/`.
