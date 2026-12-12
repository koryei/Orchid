---
name: apisguru-apis-adyen-com-legalentityservice-2-openapi
description: Call the Legal Entity Management API API (version 2, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-legalentityservice-2-openapi. Use when a task mentions Legal Entity Management API or operations such as post-businessLines, get-businessLines-id, delete-businessLines-id.
---

# Legal Entity Management API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Legal Entity Management API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-legalentityservice-2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-legalentityservice-2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://kyc-test.adyen.com/lem/v2`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (27)

- `post-businessLines` — `POST /businessLines`: Create a business line
- `get-businessLines-id` — `GET /businessLines/{id}`: Get a business line
- `delete-businessLines-id` — `DELETE /businessLines/{id}`: Delete a business line
- `patch-businessLines-id` — `PATCH /businessLines/{id}`: Update a business line
- `post-documents` — `POST /documents`: Upload a document for verification checks
- `get-documents-id` — `GET /documents/{id}`: Get a document
- `delete-documents-id` — `DELETE /documents/{id}`: Delete a document
- `patch-documents-id` — `PATCH /documents/{id}`: Update a document
- `post-legalEntities` — `POST /legalEntities`: Create a legal entity
- `get-legalEntities-id` — `GET /legalEntities/{id}`: Get a legal entity
- `patch-legalEntities-id` — `PATCH /legalEntities/{id}`: Update a legal entity
- `get-legalEntities-id-businessLines` — `GET /legalEntities/{id}/businessLines`: Get all business lines under a legal entity
- `post-legalEntities-id-onboardingLinks` — `POST /legalEntities/{id}/onboardingLinks`: Get a link to an Adyen-hosted onboarding page
- `get-legalEntities-id-pciQuestionnaires` — `GET /legalEntities/{id}/pciQuestionnaires`: Get PCI questionnaire details
- `post-legalEntities-id-pciQuestionnaires-generatePciTemplates` — `POST /legalEntities/{id}/pciQuestionnaires/generatePciTemplates`: Generate PCI questionnaire
- `post-legalEntities-id-pciQuestionnaires-signPciTemplates` — `POST /legalEntities/{id}/pciQuestionnaires/signPciTemplates`: Sign PCI questionnaire
- `get-legalEntities-id-pciQuestionnaires-pciid` — `GET /legalEntities/{id}/pciQuestionnaires/{pciid}`: Get PCI questionnaire
- `post-legalEntities-id-termsOfService` — `POST /legalEntities/{id}/termsOfService`: Get Terms of Service document
- `patch-legalEntities-id-termsOfService-termsofservicedocumentid` — `PATCH /legalEntities/{id}/termsOfService/{termsofservicedocumentid}`: Accept Terms of Service
- `get-legalEntities-id-termsOfServiceAcceptanceInfos` — `GET /legalEntities/{id}/termsOfServiceAcceptanceInfos`: Get Terms of Service information for a legal entity
- `get-legalEntities-id-termsOfServiceStatus` — `GET /legalEntities/{id}/termsOfServiceStatus`: Get Terms of Service status
- `get-themes` — `GET /themes`: Get a list of hosted onboarding page themes
- `get-themes-id` — `GET /themes/{id}`: Get an onboarding link theme
- `post-transferInstruments` — `POST /transferInstruments`: Create a transfer instrument
- `get-transferInstruments-id` — `GET /transferInstruments/{id}`: Get a transfer instrument
- `delete-transferInstruments-id` — `DELETE /transferInstruments/{id}`: Delete a transfer instrument
- `patch-transferInstruments-id` — `PATCH /transferInstruments/{id}`: Update a transfer instrument

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-legalentityservice-2-openapi/`.
