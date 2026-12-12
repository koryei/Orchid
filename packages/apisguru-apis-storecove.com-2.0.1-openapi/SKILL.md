---
name: apisguru-apis-storecove-com-2-0-1-openapi
description: Call the Storecove API API (version 2.0.1, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-storecove.com-2.0.1-openapi. Use when a task mentions Storecove API or operations such as discoveryexists, discoveryidentifiers, discoveryreceives.
---

# Storecove API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Storecove API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-storecove.com-2.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-storecove.com-2.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.storecove.com/api/v2`.
4. Authentication: API key (`Bearer`).

## Operations (25 of 29 shown)

- `discoveryexists` — `POST /discovery/exists`: Discover Network Participant Existence
- `discoveryidentifiers` — `GET /discovery/identifiers`: Discover Country Identifiers EXPERIMENTAL
- `discoveryreceives` — `POST /discovery/receives`: Disover Network Participant
- `createdocumentsubmission` — `POST /document_submissions`: Submit a new document.
- `showdocumentsubmissionevidence` — `GET /document_submissions/{guid}/evidence/{evidence_type}`: Get DocumentSubmission Evidence
- `createinvoicesubmission` — `POST /invoice_submissions`: Submit a new invoice
- `preflightinvoicerecipient` — `POST /invoice_submissions/preflight`: DEPRECATED. Preflight an invoice recipient
- `showinvoicesubmissionevidence` — `GET /invoice_submissions/{guid}/evidence`: DEPRECATED. Get InvoiceSubmission Evidence
- `createlegalentity` — `POST /legal_entities`: Create a new LegalEntity
- `getlegalentity` — `GET /legal_entities/{id}`: Get LegalEntity
- `deletelegalentity` — `DELETE /legal_entities/{id}`: Delete LegalEntity
- `updatelegalentity` — `PATCH /legal_entities/{id}`: Update LegalEntity
- `createadditionaltaxidentifier` — `POST /legal_entities/{legal_entity_id}/additional_tax_identifiers`: Create a new AdditionalTaxIdentifier
- `getadditionaltaxidentifier` — `GET /legal_entities/{legal_entity_id}/additional_tax_identifiers/{id}`: Get AdditionalTaxIdentifier
- `deleteadditionaltaxidentifier` — `DELETE /legal_entities/{legal_entity_id}/additional_tax_identifiers/{id}`: Delete AdditionalTaxIdentifier
- `updateadditionaltaxidentifier` — `PATCH /legal_entities/{legal_entity_id}/additional_tax_identifiers/{id}`: Update AdditionalTaxIdentifier
- `createadministration` — `POST /legal_entities/{legal_entity_id}/administrations`: Create a new Administration
- `getadministration` — `GET /legal_entities/{legal_entity_id}/administrations/{id}`: Get Administration
- `deleteadministration` — `DELETE /legal_entities/{legal_entity_id}/administrations/{id}`: Delete Administration
- `updateadministration` — `PATCH /legal_entities/{legal_entity_id}/administrations/{id}`: Update Administration
- `createpeppolidentifier` — `POST /legal_entities/{legal_entity_id}/peppol_identifiers`: Create a new PeppolIdentifier
- `deletepeppolidentifier` — `DELETE /legal_entities/{legal_entity_id}/peppol_identifiers/{superscheme}/{scheme}/{identifier}`: Delete PeppolIdentifier
- `receivedocument` — `POST /legal_entities/{legal_entity_id}/received_documents`: Receive a new Document
- `getinvoicejson` — `GET /purchase_invoices/{guid}`: Get Purchase invoice data as JSON
- `getinvoiceubl` — `GET /purchase_invoices/{guid}/{packaging}`: Get Purchase invoice data in a selectable format

## Verify

Run `bun test` inside `packages/apisguru-apis-storecove.com-2.0.1-openapi/`.
