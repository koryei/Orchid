---
name: apisguru-apis-frankiefinancial-io-1-5-3-swagger
description: Call the Frankie Financial API API (version 1.5.3, 46 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-frankiefinancial.io-1.5.3-swagger. Use when a task mentions Frankie Financial API or operations such as InternationalBusinessProfile, InternationalBusinessSearch, BusinessOwnershipQuery.
---

# Frankie Financial API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Frankie Financial API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-frankiefinancial.io-1.5.3-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-frankiefinancial.io-1.5.3-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.demo.frankiefinancial.io/compliance/v1.2`.
4. Authentication: API key (`apikey`).

## Operations (25 of 46 shown)

- `InternationalBusinessProfile` — `POST /business/international/profile`: Retrieve a business profile from any country (AUS included).
- `InternationalBusinessSearch` — `POST /business/international/search`: Search for a business from any country (AUS included).
- `BusinessOwnershipQuery` — `POST /business/ownership/query`: Create Business Entity and Query UBO (AUS Only)
- `RunBusinessReports` — `POST /business/reports`: Run Report(s) against a new or existing organisation entity (AUS Only).
- `CheckOrganisation` — `POST /business/{entityId}/verify`: Run KYC/AML Checks on Organisation and/or Associated Individuals.
- `CreateDocument` — `POST /document`: Create New Document.
- `CompareDocument` — `POST /document/new/compare`: Create Document and Compare to Original.
- `CreateScanDocument` — `POST /document/new/scan`: Create and OCR Scan Document.
- `CreateProcessIndustryUtilityDocument` — `POST /document/new/utility/process/compare`: Create Document and Run Utility Price Comparison.
- `VerifyDocument` — `POST /document/new/verify`: Create and Verify Document.
- `SearchDocument` — `POST /document/search`: Search For a Document !! EXPERIMENTAL !!
- `QueryDocument` — `GET /document/{documentId}`: Retrieve Document Details
- `UpdateDocument` — `POST /document/{documentId}`: Update Existing Document.
- `DeleteDocument` — `DELETE /document/{documentId}`: Delete Document.
- `QueryDocumentChecks` — `GET /document/{documentId}/checks`: Retrieve Document Verification Check Details.
- `UpdateCompareDocument` — `POST /document/{documentId}/compare`: Update Document and Compare to Original.
- `QueryDocumentFull` — `GET /document/{documentId}/full`: Retrieve Document and Scan Data
- `UpdateScanDocument` — `POST /document/{documentId}/scan`: Update and OCR Scan Document
- `UpdateProcessIndustryUtilityDocument` — `POST /document/{documentId}/utility/process/compare`: Update Document and Run Utility Price Comparison.
- `UpdateProcessIndustryUtilityDocumentConsent` — `POST /document/{documentId}/utility/process/consent`: Provide Explicit Consent to Switch Utility Plans.
- `UpdateProcessIndustryUtilityDocumentSwitch` — `POST /document/{documentId}/utility/process/switch`: Initiate Switching of Utility Plan.
- `UpdateVerifyDocument` — `POST /document/{documentId}/verify`: Update and Verify Document.
- `CreateEntity` — `POST /entity`: Create New Entity.
- `CreateEntityGetIDVToken` — `POST /entity/new/idvalidate/getToken`: Create Entity and Get IDV Token
- `CreateCheckEntityPushToMobile` — `POST /entity/new/verify/pushToMobile`: Create Entity and Push Self-Verification Link

## Verify

Run `bun test` inside `packages/apisguru-apis-frankiefinancial.io-1.5.3-swagger/`.
