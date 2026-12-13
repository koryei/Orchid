---
name: apisguru-apis-credas-co-uk-pi-v1-openapi
description: Call the Credas API (identity verification, version v1, 37 operations) from TypeScript or through MCP tools, using the zero-dependency Orchid package apisguru-apis-credas.co.uk-pi-v1-openapi. Use it when a task mentions Credas identity checks or operations such as addRegistration, addIdDocumentImage, checkCreditStatus or getRegistrationSummary.
---

# Credas API

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task needs the Credas PI identity verification API: creating a registration for a person, uploading ID document, selfie or liveness images, running AML, PEP and sanctions, credit status, property register or bank account checks, or exporting a registration as a PDF.

Typical trigger phrases:

- "Create a Credas registration for this applicant and send me the web journey link." → `addRegistration`
- "Verify this passport image against registration …" → `addIdDocumentImage`
- "Check whether the selfie matches, and is the person really there?" → `addSelfieImage`, `addLivenessImage`
- "Run a PEP and sanctions check on this person." → `addDataCheck` (check type `3` is International PEP and Sanctions)
- "Do an AML check on this person and address." → `addDataCheck` (check type `1` is Standard AML)
- "Has this person been bankrupt, insolvent, or had a county court judgement?" → `checkCreditStatus`
- "Does this person own the property at this address?" → `addPropertyRegisterCheck`
- "Verify this bank account (sort code, account number, name, address)." → `verifyBankAccount`
- "Who are the directors and owners of this company?" → `searchCompany`, then `getCompany`
- "Show me the status of registration …" → `getRegistrationSummary`, `getRegistrationSummaryByRegCode`
- "Find every registration with reference id …" → `getRegistrationSummariesByReferenceId`
- "List the latest registrations for surname …" → `getRegistrationSearch`
- "Send the invitation again." → `resendInvitation`
- "Export the registration as a PDF, or just the sanctions section." → `getRegistrationPdfExport`, `getRegistrationPdfExportSections`, `getShareCodePdfExport`
- "Give me a secure link so a colleague can view this case." → `getReportViewByRegistrationId`, `getWebVerificationsByRegistrationId`

Do not use it for unrelated identity providers. This package talks only to the Credas API.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-credas.co.uk-pi-v1-openapi/src/client.ts`. `createClient({ apiKey })` returns a `CredasClient`. `SDK_ENDPOINTS` lists every operation as method, path and operation id.
2. MCP: the tools live in `packages/apisguru-apis-credas.co.uk-pi-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation, each with a strict Zod input schema and a handler wired to the SDK. `findTool("add_registration")` returns a single tool.
3. Base URL: not declared in the OpenAPI document. The client defaults to `https://pi-api.credas.co.uk`; pass `baseUrl` to change it.
4. Authentication: the API expects an `apikey` header on every operation. Pass it as `apiKey`; the client adds the header.

A first call:

```ts
import { createClient } from "@orchid/apisguru-credas-pi";

const client = createClient({ apiKey: process.env.CREDAS_API_KEY });
const types = await client.getAllRegTypes();
```

## What is worth knowing

- Most identifiers are UUIDs: registration ids, `regTypeId`, `regEntryId`, company ids and scan ids. The MCP schemas reject a value that is not a UUID.
- A registration has a long `id` and a short `regCode`. Either can be used to look one up.
- Numeric fields are enums. For example `checkType` is `0` None, `1` StandardAml, `2` EnhancedAml, `3` InternationalPepSanctions, and a registration `status` is `0` Unknown, `1` Submitted, `2` Approved, `3` Rejected, `4` Exported, `6` Invited.
- The client retries `429` and `502`–`504` responses, and throws `ApiError` (with `status` and `body`) for other failures.
- There is no endpoint to delete a registration or an image. Some `PUT` operations return an empty `200` body, so their promise resolves to `undefined`.

## Verify

Run `bun test` inside `packages/apisguru-apis-credas.co.uk-pi-v1-openapi/`. It covers the endpoint manifest, the MCP tool schemas, retries, header injection and path encoding.
