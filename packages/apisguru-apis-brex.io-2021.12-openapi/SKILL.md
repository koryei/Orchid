---
name: apisguru-apis-brex-io-2021-12-openapi
description: Call the KYC API Documentation API (version 2021.12, 54 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-brex.io-2021.12-openapi. Use when a task mentions KYC API Documentation or operations such as CompanyAnnouncement, CompanyDeepsearchISIN, CompanyDeepsearchLEI.
---

# KYC API Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the KYC API Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-brex.io-2021.12-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-brex.io-2021.12-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.kompany.com/`.
4. Authentication: API key (`userkey`).

## Operations (25 of 54 shown)

- `CompanyAnnouncement` — `GET /api/v1/company/announcement/{id}`: Retrieves announcement data
- `CompanyDeepsearchISIN` — `POST /api/v1/company/deepsearch/isin`: Retrieves a list of stock exchange listings
- `CompanyDeepsearchLEI` — `GET /api/v1/company/deepsearch/lei/{number}`: Retrieves a list of companies
- `CompanyDeepsearchName` — `GET /api/v1/company/deepsearch/name/{country}/{name}`: Retrieves a list of companies from the official business register
- `CompanyDeepsearchNumber` — `GET /api/v1/company/deepsearch/number/{country}/{number}`: Retrieves a list of companies from the official business register
- `CompanyMonitorChangeTypesList` — `GET /api/v1/company/monitoring/changeTypes`: Get available ChangeTypes
- `CompanyMonitorList` — `GET /api/v1/company/monitoring/list`: Retrieves a list of registered monitors
- `CompanyMonitorId` — `GET /api/v1/company/monitoring/list/{id}`: Get monitor status for specific company id
- `CompanyMonitorRegister` — `POST /api/v1/company/monitoring/register/{id}`: Register a Company for monitoring
- `CompanyMonitorUnregister` — `POST /api/v1/company/monitoring/unregister/{id}`: Deactivates an active notification
- `CompanyNotificationList` — `GET /api/v1/company/notification/list`: Retrieves a list of registered notifications
- `CompanyNotificationId` — `GET /api/v1/company/notification/list/{id}`: Retrieves a list of registered notifications
- `CompanyNotificationRegister` — `POST /api/v1/company/notification/register/{id}`: Creates a new notification
- `CompanyNotificationUnregister` — `POST /api/v1/company/notification/unregister/{id}`: Unregister a company from Monitoring
- `CompanySearchName` — `GET /api/v1/company/search/name/{country}/{name}`: Retrieves a list of companies from the KYC API company index
- `CompanySearchNumber` — `GET /api/v1/company/search/number/{country}/{number}`: Retrieves a list of companies from the KYC API company index
- `CompanyAlternativeSearch` — `POST /api/v1/company/search/{country}`: Retrieves a list of companies from the KYC API company index
- `CompanyIdAnnouncements` — `GET /api/v1/company/{id}/announcements`: Retrieves company announcements
- `CompanyIdSuper` — `GET /api/v1/company/{id}/super/{country}`: Retrieves structured data extracted from a company document
- `CompanyIdDataset` — `GET /api/v1/company/{id}/{dataset}`: Retrieves company details
- `EinVerificationBasic` — `GET /api/v1/ein-verification/basic-check`: Verifies an EIN number
- `EinVerificationComprehensive` — `GET /api/v1/ein-verification/comprehensive-check`: Verifies EIN number and retrieves company data
- `EinVerificationLookup` — `GET /api/v1/ein-verification/lookup`: Retrieves a list of EIN numbers
- `IbanBasic` — `POST /api/v1/iban-verification/check-iban`: Checks validity of an IBAN number
- `IbanComprehensive` — `POST /api/v1/iban-verification/comprehensive-check-iban`: Checks validity of an IBAN number

## Verify

Run `bun test` inside `packages/apisguru-apis-brex.io-2021.12-openapi/`.
