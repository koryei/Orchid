---
name: apisguru-apis-credas-co-uk-pi-v1-openapi
description: Call the Credas API API (version v1, 37 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-credas.co.uk-pi-v1-openapi. Use when a task mentions Credas API or operations such as Verify, SearchCompany, GetCompany.
---

# Credas API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Credas API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-credas.co.uk-pi-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-credas.co.uk-pi-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 37 shown)

- `Verify` — `POST /api/bank-accounts/verify`: Verifies bank account details.
- `SearchCompany` — `POST /api/companies`: Searches for a company based on its Company Number and returns its details.
- `GetCompany` — `GET /api/companies/{companyId}`
- `CheckCreditStatus` — `POST /api/credit-status/perform`: Check includes identifying bankruptcy, insolvency, CCJ's or Company Directorship.
- `AddDataCheck` — `POST /api/datachecks`: Creates new data check against a specified registration.
- `AddIdDocumentImage` — `POST /api/images/id-document`: Add an id document image to the specified registration.
- `GetIdDocumentImages` — `GET /api/images/id-document/{registrationId}`: Get all id document images associated with a registration.
- `AddLivenessImage` — `POST /api/images/liveness`: Add a liveness image (UAP) to the specified registration.
- `GetLivenessPerformedImage` — `GET /api/images/liveness-performed/{registrationId}`: Retrieve the liveness performed image associated with a registration.
- `GetLivenessImage` — `GET /api/images/liveness/{registrationId}`: Retrieve the liveness action image (UAP) associated with a registration.
- `GetScanReportPdf` — `GET /api/images/scan-report-pdf/{scanId}`: Returns a detailed report on the analysis that has taken place of a scanned document
- `AddSelfieImage` — `POST /api/images/selfie`: Add a selfie image to the registration.
- `GetSelfieImage` — `GET /api/images/selfie/{registrationId}`: Retrieve the selfie image associated with a registration.
- `AddPropertyRegisterCheck` — `POST /api/property-register`: Creates new property registry check against the registration.
- `GetPropertyRegisterCheckResult` — `GET /api/property-register/{id}`: Retrieves property registry check associated with the registration.
- `GetAll` — `GET /api/reg-types`: Gets all available RegTypes.
- `AddRegistration` — `POST /api/registrations`: Creates new registration.
- `AddInstantRegistration` — `POST /api/registrations/instant`: Creates new registration record, adds an ID document and optional selfie image in one go.
- `GetRegistrationSummariesByReferenceId` — `GET /api/registrations/referenceid/{referenceId}/summary`: Finds registrations by the ReferenceId.
- `GetRegistrationSummaryByRegCode` — `GET /api/registrations/regcode/{regCode}/summary`: Finds a registration by the RegCode.
- `GetRegistrationSearch` — `GET /api/registrations/search`: Gets paged registration list by search criteria or nothing if there are no matching fields…
- `CheckSubmittedIdDocuments` — `GET /api/registrations/{id}/check-submitted-id-documents`: Checks if submitted documents are sufficient to complete registration.
- `UpdateContactDetails` — `PUT /api/registrations/{id}/contact-details`: Updates a registration's contact details.
- `OverrideCheckStatus` — `PUT /api/registrations/{id}/override-check-status`: Sets an override for a specific check on the registration.
- `GetRegistrationPdfExport` — `GET /api/registrations/{id}/pdf-export`: Returns PDF export for a given registration.

## Verify

Run `bun test` inside `packages/apisguru-apis-credas.co.uk-pi-v1-openapi/`.
