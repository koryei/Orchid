---
name: apisguru-apis-slideroom-com-v2-swagger
description: Call the SlideRoom API V2 API (version v2, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-slideroom.com-v2-swagger. Use when a task mentions SlideRoom API V2 or operations such as ApplicantGetAttributesV2, ApplicantPostAttributesV2, ApplicantDeleteAttributesV2.
---

# SlideRoom API V2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SlideRoom API V2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-slideroom.com-v2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-slideroom.com-v2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.slideroom.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (11)

- `ApplicantGetAttributesV2` — `GET /api/v2/applicant/attributes`: Gets the custom attributes for an applicant.
- `ApplicantPostAttributesV2` — `POST /api/v2/applicant/attributes`: Updates the custom attributes for an applicant.
- `ApplicantDeleteAttributesV2` — `DELETE /api/v2/applicant/attributes`: Deletes a custom attribute for an applicant.
- `ApplicantGetAttributeNamesV2` — `GET /api/v2/applicant/attributes/names`: Gets the custom applicant attributes used by the organization.
- `ApplicationGetAttributeNamesV2` — `GET /api/v2/application/attributes/names`: Gets the custom application attributes used by the organization.
- `ApplicationRequestExportV2` — `POST /api/v2/application/request-export`: Requests the generation of application export files (tabular, pdf, zip).
- `ApplicationGetAttributesV2` — `GET /api/v2/application/{applicationId}/attributes`: Gets the custom attributes for an application.
- `ApplicationPostAttributesV2` — `POST /api/v2/application/{applicationId}/attributes`: Updates the custom attributes for an application. API Import is available in the Advanced Plan.
- `ApplicationDeleteAttributesV2` — `DELETE /api/v2/application/{applicationId}/attributes`: Deletes a custom attribute for an application.
- `ApplicationRequestExportByApplicationIdV2` — `POST /api/v2/application/{applicationId}/request-export`: Requests the generation of a single application export file (tabular, pdf, zip).
- `ExportGetV2` — `GET /api/v2/export/{token}`: Gets the status/result of a requested export.

## Verify

Run `bun test` inside `packages/apisguru-apis-slideroom.com-v2-swagger/`.
