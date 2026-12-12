---
name: apisguru-apis-unicourt-com-1-0-0-openapi
description: Call the UniCourt Enterprise APIs API (version 1.0.0, 158 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-unicourt.com-1.0.0-openapi. Use when a task mentions UniCourt Enterprise APIs or operations such as getAttorneyById, getAttorneyAssociatedParties, getBillingUsageByBillingCycle.
---

# UniCourt Enterprise APIs

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the UniCourt Enterprise APIs API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-unicourt.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-unicourt.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://enterpriseapi.unicourt.com/`.
4. Authentication: HTTP Bearer (`bearerAuth`).

## Operations (25 of 158 shown)

- `getAttorneyById` — `GET /attorney/{attorneyId}`: Gets details for a requested Attorney ID.
- `getAttorneyAssociatedParties` — `GET /attorney/{attorneyId}/associatedParties`: Gets Associated Party details for a requested Attorney ID.
- `getBillingUsageByBillingCycle` — `GET /billingCycleUsage/{billingCycle}`: Specify the billing cycle to know the API usage.
- `getBillingCycles` — `GET /billingCycles`: Get all the previous 12 billing cycles.
- `getCallbacks` — `GET /callbacks`: Get list of callback types with count for a requested Date.
- `getCase` — `GET /case/{caseId}`: Gets case information for a requested Case ID.
- `getCaseAttorneys` — `GET /case/{caseId}/attorneys`: Gets Attorneys for a requested Case ID.
- `getCaseDocketEntries` — `GET /case/{caseId}/docketEntries`: Gets Docket Entries for a requested Case ID.
- `getPrimaryDocumentsForDocketEntries` — `GET /case/{caseId}/docketEntries/primaryDocuments`: Gets Primary Documents of Docket Entries.
- `getSecondaryDocumentsForDocketEntries` — `GET /case/{caseId}/docketEntries/secondaryDocuments`: Gets Secondary Documents of Docket Entries.
- `getCaseDocuments` — `GET /case/{caseId}/documents`: Gets Documents for a requested Case ID.
- `getCaseHearings` — `GET /case/{caseId}/hearings`: Gets Hearings for a requested Case ID.
- `getCaseJudges` — `GET /case/{caseId}/judges`: Gets Judges for a requested Case ID.
- `getCaseParties` — `GET /case/{caseId}/parties`: Gets Parties for a requested Case ID.
- `getCaseRelatedCases` — `GET /case/{caseId}/relatedCases`: Gets Related Cases for a requested Case ID.
- `getCaseCountAnalyticsByAreaOfLaw` — `GET /caseCountAnalyticsByAreaOfLaw`: Case Count Analytics by Area Of Law.
- `getCaseCountAnalyticsByCaseClass` — `GET /caseCountAnalyticsByCaseClass`: Case Count Analytics by Case Class.
- `getCaseCountAnalyticsByCaseFiledDate` — `GET /caseCountAnalyticsByCaseFiledDate`: Case Count Analytics by Case Filed Date.
- `getCaseCountAnalyticsByCaseType` — `GET /caseCountAnalyticsByCaseType`: Case Count Analytics by Case Type.
- `getCaseCountAnalyticsByCaseTypeGroup` — `GET /caseCountAnalyticsByCaseTypeGroup`: Case Count Analytics by Case Type Group.
- `getCaseCountAnalyticsByCourt` — `GET /caseCountAnalyticsByCourt`: Case Count Analytics by Court.
- `getCaseCountAnalyticsByCourtLocation` — `GET /caseCountAnalyticsByCourtLocation`: Case Count Analytics by Court Location.
- `getCaseCountAnalyticsByCourtSystem` — `GET /caseCountAnalyticsByCourtSystem`: Case Count Analytics by Court System.
- `getCaseCountAnalyticsByCourtType` — `GET /caseCountAnalyticsByCourtType`: Case Count Analytics by CourtType.
- `getCaseCountAnalyticsByJurisdictionGeo` — `GET /caseCountAnalyticsByJurisdictionGeo`: Case Count Analytics by Jurisdiction Geo.

## Verify

Run `bun test` inside `packages/apisguru-apis-unicourt.com-1.0.0-openapi/`.
