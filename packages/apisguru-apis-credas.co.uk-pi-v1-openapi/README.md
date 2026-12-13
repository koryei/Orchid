# Credas API

<!-- orchid-docs: polished -->

A small TypeScript client and an MCP server for the **Credas PI** identity verification API (version `v1`). You create a registration for a person, upload their ID document, selfie and liveness images, run checks (AML, PEP and sanctions, credit status, property register, bank account) and export the result as a PDF.

The package is `@orchid/apisguru-credas-pi`. It is built from the public OpenAPI document `specs/valid/apisguru-apis-credas.co.uk-pi-v1-openapi.json`.

| | |
|---|---|
| **Package** | `apisguru-apis-credas.co.uk-pi-v1-openapi` (`@orchid/apisguru-credas-pi`) |
| **API version** | v1 |
| **Operations** | 37 |
| **Base URL** | Not declared in the OpenAPI document. The client defaults to `https://pi-api.credas.co.uk`; pass `baseUrl` to use another host. |
| **Authentication** | An `apikey` header, declared as required on every operation. Pass your key as `apiKey`. |

## Quick start

Install the package in your project, then create a client and call an operation:

```ts
import { createClient } from "@orchid/apisguru-credas-pi";

const client = createClient({ apiKey: process.env.CREDAS_API_KEY });

// The registration types your account can create.
const regTypes = await client.getAllRegTypes();

// Create a registration and optionally get a web journey link for the applicant.
const registration = await client.addRegistration({
  forename: "Alan",
  surname: "Harper",
  regTypeId: regTypes[0]?.id ?? "",
  sendSms: false,
  provideWebJourneyLink: true,
});

// Read the registration back by id, or by its short registration code.
const summary = await client.getRegistrationSummary(registration.id);
const byCode = await client.getRegistrationSummaryByRegCode(registration.regCode);

console.log(registration.regCode, summary?.status, byCode?.regCode);
```

`createClient` returns a `CredasClient`. Every SDK method returns a promise of the typed response, and the request types are exported too, for example `AddRegistrationRequest` or `RegistrationSearchQuery`.

## Errors

Failed calls throw an `ApiError`, which carries the HTTP `status` and the parsed `body`:

```ts
import { ApiError, createClient } from "@orchid/apisguru-credas-pi";

const client = createClient({ apiKey: process.env.CREDAS_API_KEY });

try {
  await client.getRegistrationSummary("141dbb24-c4ff-4658-9556-15ea25428d48");
} catch (error) {
  if (error instanceof ApiError) {
    console.error(error.status, error.body);
  }
}
```

The client retries `429` (rate limited) and `502`–`504` (gateway errors) responses. It honours a `Retry-After` header, waiting at most 2 seconds. Defaults are 2 retries, 20 ms base delay and a 15 second timeout per request; all three can be changed with `maxRetries`, `baseDelayMs` and `timeoutMs`. A `4xx` other than `429` is thrown at once.

Header values containing a line break are rejected, so a value cannot inject extra headers. A `baseUrl` must use `http` or `https`, and a request can never leave that origin.

## What is in this package

- `src/client.ts` — the zero-dependency SDK. It uses only web standards (`fetch`, `URL`, `Headers`, `AbortController`) and exports `CredasClient`, `createClient`, `ApiError`, `SDK_ENDPOINTS` (method, path and operation id for every operation) and the request and response types.
- `src/mcp.ts` — the [Model Context Protocol](https://modelcontextprotocol.io) server, which lets an AI assistant call the API as tools. It exports `MCP_TOOLS` (one tool per operation, each with a strict Zod input schema and a handler wired to the SDK), the per-tool factories such as `createAddRegistrationTool`, the input schemas such as `AddRegistrationInput`, and `findTool(name)`.
- `src/index.ts` — re-exports both.
- `test/sdk.test.ts` — mock-HTTP tests for the SDK methods and the MCP tool handlers, run with `bun test`.

The SDK has no runtime dependencies. The MCP server uses `zod` for its input schemas.

## MCP tools

Each tool has a `name` in snake case, a `description`, the `method` and `path` it calls, an `inputSchema` and a `handler`:

```ts
import { MCP_TOOLS } from "@orchid/apisguru-credas-pi";

for (const tool of MCP_TOOLS) {
  console.log(tool.name, tool.method, tool.path);
}
```

## Operations (37)

The `SDK method` column is the function on `CredasClient`. The spec's own operation id is kept in `SDK_ENDPOINTS`, for example `Verify` for `verifyBankAccount` and `registration_pdf_export_sections` for `getRegistrationPdfExportSections`.

| Method | Path | SDK method | What it does |
|---|---|---|---|
| `POST` | `/api/bank-accounts/verify` | `verifyBankAccount` | Verifies bank account details. |
| `POST` | `/api/companies` | `searchCompany` | Searches for a company by its company number and returns its details. |
| `GET` | `/api/companies/{companyId}` | `getCompany` | Returns the details of a company by its identifier. |
| `POST` | `/api/credit-status/perform` | `checkCreditStatus` | Checks bankruptcy, insolvency, county court judgements and company directorships. |
| `POST` | `/api/datachecks` | `addDataCheck` | Creates an AML, PEP or sanctions data check against a registration. |
| `POST` | `/api/images/id-document` | `addIdDocumentImage` | Adds an ID document image to a registration and returns the analysis result. |
| `GET` | `/api/images/id-document/{registrationId}` | `getIdDocumentImages` | Lists the ID document images of a registration. |
| `POST` | `/api/images/liveness` | `addLivenessImage` | Adds a liveness image (UAP) to a registration. |
| `GET` | `/api/images/liveness-performed/{registrationId}` | `getLivenessPerformedImage` | Returns the liveness performed image of a registration. |
| `GET` | `/api/images/liveness/{registrationId}` | `getLivenessImage` | Returns the liveness action image (UAP) of a registration. |
| `GET` | `/api/images/scan-report-pdf/{scanId}` | `getScanReportPdf` | Returns the analysis of a scanned document as a PDF byte stream. |
| `POST` | `/api/images/selfie` | `addSelfieImage` | Adds a selfie image and reports whether liveness was confirmed. |
| `GET` | `/api/images/selfie/{registrationId}` | `getSelfieImage` | Returns the selfie image of a registration. |
| `POST` | `/api/property-register` | `addPropertyRegisterCheck` | Creates a property register ownership check. |
| `GET` | `/api/property-register/{id}` | `getPropertyRegisterCheckResult` | Returns the property register check of a registration. |
| `GET` | `/api/reg-types` | `getAllRegTypes` | Lists the available registration types. |
| `POST` | `/api/registrations` | `addRegistration` | Creates a registration. |
| `POST` | `/api/registrations/instant` | `addInstantRegistration` | Creates a registration with an ID document and an optional selfie in one call. |
| `GET` | `/api/registrations/referenceid/{referenceId}/summary` | `getRegistrationSummariesByReferenceId` | Finds registrations by your own reference id. |
| `GET` | `/api/registrations/regcode/{regCode}/summary` | `getRegistrationSummaryByRegCode` | Finds a registration by its short registration code. |
| `GET` | `/api/registrations/search` | `getRegistrationSearch` | Lists registrations in pages, filtered by name, email or date of birth. |
| `GET` | `/api/registrations/{id}/check-submitted-id-documents` | `checkSubmittedIdDocuments` | Checks whether the submitted ID documents are enough to complete the registration. |
| `PUT` | `/api/registrations/{id}/contact-details` | `updateContactDetails` | Updates the contact details of a registration. |
| `PUT` | `/api/registrations/{id}/override-check-status` | `overrideCheckStatus` | Overrides the outcome of one check on a registration. |
| `GET` | `/api/registrations/{id}/pdf-export` | `getRegistrationPdfExport` | Returns the registration PDF as a byte stream. |
| `GET` | `/api/registrations/{id}/pdf-export-sections` | `getRegistrationPdfExportSections` | Returns a registration PDF with only the sections you ask for. |
| `GET` | `/api/registrations/{id}/pdf-settlement-status` | `getShareCodePdfExport` | Returns the settlement status (share code) PDF of a registration. |
| `POST` | `/api/registrations/{id}/resend-invitation` | `resendInvitation` | Resends the invitation for a registration. |
| `GET` | `/api/registrations/{id}/settings` | `getRegistrationSettings` | Returns the settings of a registration. |
| `PUT` | `/api/registrations/{id}/settings` | `updateRegistrationSettings` | Updates the settings of a registration. |
| `PUT` | `/api/registrations/{id}/status` | `updateRegistrationStatus` | Updates the status of a registration. |
| `GET` | `/api/registrations/{id}/summary` | `getRegistrationSummary` | Returns the full summary of a registration. |
| `GET` | `/api/registrations/{id}/supported-id-documents` | `getRegistrationSupportedIdDocuments` | Lists the ID document types accepted for a registration. |
| `POST` | `/api/report-view/by-referenceid` | `getReportViewByReferenceId` | Returns secure report view links, searched by reference id. |
| `POST` | `/api/report-view/by-registrationid` | `getReportViewByRegistrationId` | Returns a secure report view link for one registration. |
| `POST` | `/api/web-verifications/by-referenceid` | `getWebVerificationsByReferenceId` | Returns secure web verification links, searched by reference id. |
| `POST` | `/api/web-verifications/by-registrationid` | `getWebVerificationsByRegistrationId` | Returns a secure web verification link for one registration. |

PDF operations return the body as a string, because the API sends the PDF as a base64 byte stream.

## Check it yourself

From this folder, run the tests with `bun test`, and the type check with `tsc --noEmit`. The same checks run for every package before Orchid accepts it.

See also: [`SKILL.md`](SKILL.md) (a short guide for AI assistants) and the [package catalog](../../CATALOG.md).
