---
name: apisguru-apis-reversepp-com-1-0-swagger
description: Call the Reverse Planning Permission API API (version 1.0, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-reversepp.com-1.0-swagger. Use when a task mentions Reverse Planning Permission API or operations such as postapplicantsingle/applicantmulti, postapplicantsingle/applicantsingle, postfreeendpoint/free.
---

# Reverse Planning Permission API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Reverse Planning Permission API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-reversepp.com-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-reversepp.com-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (8)

- `postapplicantsingle/applicantmulti` — `POST /applicant_multi`: Retrieve 50 planning applications for an applicant name (example: John Smith).
- `postapplicantsingle/applicantsingle` — `POST /applicant_single`: Retrieve a single planning application for an applicant (example: John Smith).
- `postfreeendpoint/free` — `POST /free`: Retrieve 1 planning application for proposal key word (example: Swimming Pool).
- `postpartialaddressmulti/partialaddressmulti` — `POST /partial_address_multi`: Retrieve 50 planning applications for a partial address (example: Station Road).
- `postpartialaddressingle/partialaddresssingle` — `POST /partial_address_single`: Retrieve a single planning application for a partial address (example: Station Road).
- `postpostcodemulti/postcodemulti` — `POST /postcode_multi`: Retrieve 50 planning applications for a postcode.
- `postpostcodesingle/postcodesingle` — `POST /postcode_single`: Retrieve a single planning application for a postcode.
- `postproposalmulti/proposal` — `POST /proposal`: Retrieve 50 planning applications for proposal key word (example: Swimming Pool).

## Verify

Run `bun test` inside `packages/apisguru-apis-reversepp.com-1.0-swagger/`.
