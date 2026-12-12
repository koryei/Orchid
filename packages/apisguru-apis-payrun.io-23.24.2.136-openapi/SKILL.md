---
name: apisguru-apis-payrun-io-23-24-2-136-openapi
description: Call the PayRun.IO API (version 23.24.2.136, 390 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-payrun.io-23.24.2.136-openapi. Use when a task mentions PayRun.IO or operations such as GetEmployer, PutEmployer, DeleteEmployer.
---

# PayRun.IO

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PayRun.IO API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-payrun.io-23.24.2.136-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-payrun.io-23.24.2.136-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.test.payrun.io`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 390 shown)

- `GetEmployer` — `GET /Employer/{EmployerId}`: Gets the employer
- `PutEmployer` — `PUT /Employer/{EmployerId}`: Updates the Employer
- `DeleteEmployer` — `DELETE /Employer/{EmployerId}`: Delete an Employer
- `PatchEmployer` — `PATCH /Employer/{EmployerId}`: Patches the employer
- `GetCisLineTypeFromEmployer` — `GET /Employer/{EmployerId}/CisLineType/{CisLineTypeId}`: Get CIS line type from employer
- `PutCisLineTypeIntoEmployer` — `PUT /Employer/{EmployerId}/CisLineType/{CisLineTypeId}`: Updates the CIS line type
- `DeleteCisLineType` — `DELETE /Employer/{EmployerId}/CisLineType/{CisLineTypeId}`: Delete an CIS line type
- `GetTagFromCisLineType` — `GET /Employer/{EmployerId}/CisLineType/{CisLineTypeId}/Tag/{TagId}`: Get CIS line type tag
- `PutCisLineTypeTag` — `PUT /Employer/{EmployerId}/CisLineType/{CisLineTypeId}/Tag/{TagId}`: Insert CIS line type tag
- `DeleteCisLineTypeTag` — `DELETE /Employer/{EmployerId}/CisLineType/{CisLineTypeId}/Tag/{TagId}`: Delete CIS line type tag
- `GetTagsFromCisLineType` — `GET /Employer/{EmployerId}/CisLineType/{CisLineTypeId}/Tags`: Get all tags from the CIS line type
- `GetCisLineTypesFromEmployer` — `GET /Employer/{EmployerId}/CisLineTypes`: Get CIS line types from employer.
- `PostCisLineTypeIntoEmployer` — `POST /Employer/{EmployerId}/CisLineTypes`: Create a new CIS line type
- `GetCisLineTypesWithTag` — `GET /Employer/{EmployerId}/CisLineTypes/Tag/{TagId}`: Get CIS line types with tag
- `GetAllCisLineTypeTags` — `GET /Employer/{EmployerId}/CisLineTypes/Tags`: Get all CIS line type tags
- `GetCisTransactionFromEmployer` — `GET /Employer/{EmployerId}/CisTransaction/{CisTransactionId}`: Get the CIS transaction
- `DeleteCisTransaction` — `DELETE /Employer/{EmployerId}/CisTransaction/{CisTransactionId}`: Delete the CIS transaction
- `GetCisTransactionsFromEmployer` — `GET /Employer/{EmployerId}/CisTransactions`: Get all CIS transactions for the employer
- `GetDpsMessageFromEmployer` — `GET /Employer/{EmployerId}/DpsMessage/{DpsMessageId}`: Gets the DPS message
- `PutDpsMessage` — `PUT /Employer/{EmployerId}/DpsMessage/{DpsMessageId}`: Puts the DPS message
- `DeleteDpsMessage` — `DELETE /Employer/{EmployerId}/DpsMessage/{DpsMessageId}`: Deletes the DPS message
- `PatchDpsMessage` — `PATCH /Employer/{EmployerId}/DpsMessage/{DpsMessageId}`: Patches the DPS message
- `GetDpsMessagesFromEmployer` — `GET /Employer/{EmployerId}/DpsMessages`: Gets the DPS messages
- `PostDpsMessage` — `POST /Employer/{EmployerId}/DpsMessages`: Posta the DPS message
- `GetEmployeeFromEmployer` — `GET /Employer/{EmployerId}/Employee/{EmployeeId}`: Get employee from employer

## Verify

Run `bun test` inside `packages/apisguru-apis-payrun.io-23.24.2.136-openapi/`.
