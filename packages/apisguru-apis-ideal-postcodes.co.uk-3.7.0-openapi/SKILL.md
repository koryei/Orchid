---
name: apisguru-apis-ideal-postcodes-co-uk-3-7-0-openapi
description: Call the API Reference - Ideal Postcodes API (version 3.7.0, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ideal-postcodes.co.uk-3.7.0-openapi. Use when a task mentions API Reference - Ideal Postcodes or operations such as Addresses, AddressAutocomplete, Resolve.
---

# API Reference - Ideal Postcodes

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API Reference - Ideal Postcodes API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ideal-postcodes.co.uk-3.7.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ideal-postcodes.co.uk-3.7.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ideal-postcodes.co.uk/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 26 shown)

- `Addresses` — `GET /addresses`: Extract Addresses
- `AddressAutocomplete` — `GET /autocomplete/addresses`: Find Address
- `Resolve` — `GET /autocomplete/addresses/{address}/gbr`: Resolve Address (GBR)
- `ResolveUsa` — `GET /autocomplete/addresses/{address}/usa`: Resolve Address (USA)
- `AddressCleanse` — `POST /cleanse/addresses`: Cleanse
- `EmailValidation` — `GET /emails`: Email Validation
- `KeyAvailability` — `GET /keys/{key}`: Availability
- `ListConfigs` — `GET /keys/{key}/configs`: List
- `CreateConfig` — `POST /keys/{key}/configs`: Create
- `RetrieveConfig` — `GET /keys/{key}/configs/{config}`: Retrieve
- `UpdateConfig` — `POST /keys/{key}/configs/{config}`: Update
- `DeleteConfig` — `DELETE /keys/{key}/configs/{config}`: Delete
- `KeyDetails` — `GET /keys/{key}/details`: Details
- `ListLicensees` — `GET /keys/{key}/licensees`: List
- `CreateLicensee` — `POST /keys/{key}/licensees`: Create
- `RetrieveLicensee` — `GET /keys/{key}/licensees/{licensee}`: Retrieve
- `UpdateLicensee` — `PUT /keys/{key}/licensees/{licensee}`: Update
- `DeleteLicensee` — `DELETE /keys/{key}/licensees/{licensee}`: Cancel
- `KeyLogs` — `GET /keys/{key}/lookups`: Logs (CSV)
- `KeyUsage` — `GET /keys/{key}/usage`: Usage Stats
- `PhoneNumberValidation` — `GET /phone_numbers`: Phone Number Validation
- `FindPlace` — `GET /places`: Find Place
- `ResolvePlace` — `GET /places/${place}`: Resolve Place
- `Postcodes` — `GET /postcodes/{postcode}`: Lookup Postcode
- `UDPRN` — `GET /udprn/{udprn}`: Retrieve by UDPRN

## Verify

Run `bun test` inside `packages/apisguru-apis-ideal-postcodes.co.uk-3.7.0-openapi/`.
