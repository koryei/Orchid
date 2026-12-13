---
name: apisguru-apis-amazonaws-com-inspector2-2020-06-08-openapi
description: Call the Inspector2 API (version 2020-06-08, 46 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-inspector2-2020-06-08-openapi. Use when a task mentions Inspector2 or operations such as AssociateMember, BatchGetAccountStatus, BatchGetCodeSnippet.
---

# Inspector2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Inspector2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-inspector2-2020-06-08-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-inspector2-2020-06-08-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://inspector2.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 46 shown)

- `AssociateMember` — `POST /members/associate`: Associates an Amazon Web Services account with an Amazon Inspector delegated administrator.
- `BatchGetAccountStatus` — `POST /status/batch/get`: Retrieves the Amazon Inspector status of multiple Amazon Web Services accounts within your…
- `BatchGetCodeSnippet` — `POST /codesnippet/batchget`: Retrieves code snippets from findings that Amazon Inspector detected code vulnerabilities in.
- `BatchGetFindingDetails` — `POST /findings/details/batch/get`: Gets vulnerability details for findings.
- `BatchGetFreeTrialInfo` — `POST /freetrialinfo/batchget`: Gets free trial status for multiple Amazon Web Services accounts.
- `BatchGetMemberEc2DeepInspectionStatus` — `POST /ec2deepinspectionstatus/member/batch/get`: Retrieves Amazon Inspector deep inspection activation status of multiple member accounts within…
- `BatchUpdateMemberEc2DeepInspectionStatus` — `POST /ec2deepinspectionstatus/member/batch/update`: Activates or deactivates Amazon Inspector deep inspection for the provided member accounts in your…
- `CancelFindingsReport` — `POST /reporting/cancel`: Cancels the given findings report.
- `CancelSbomExport` — `POST /sbomexport/cancel`: Cancels a software bill of materials (SBOM) report.
- `CreateFilter` — `POST /filters/create`: Creates a filter resource using specified filter criteria.
- `CreateFindingsReport` — `POST /reporting/create`: Creates a finding report.
- `CreateSbomExport` — `POST /sbomexport/create`: Creates a software bill of materials (SBOM) report.
- `DeleteFilter` — `POST /filters/delete`: Deletes a filter resource.
- `DescribeOrganizationConfiguration` — `POST /organizationconfiguration/describe`: Describe Amazon Inspector configuration settings for an Amazon Web Services organization.
- `Disable` — `POST /disable`: Disables Amazon Inspector scans for one or more Amazon Web Services accounts.
- `DisableDelegatedAdminAccount` — `POST /delegatedadminaccounts/disable`: Disables the Amazon Inspector delegated administrator for your organization.
- `DisassociateMember` — `POST /members/disassociate`: Disassociates a member account from an Amazon Inspector delegated administrator.
- `Enable` — `POST /enable`: Enables Amazon Inspector scans for one or more Amazon Web Services accounts.
- `EnableDelegatedAdminAccount` — `POST /delegatedadminaccounts/enable`: Enables the Amazon Inspector delegated administrator for your Organizations organization.
- `GetConfiguration` — `POST /configuration/get`: Retrieves setting configurations for Inspector scans.
- `GetDelegatedAdminAccount` — `POST /delegatedadminaccounts/get`: Retrieves information about the Amazon Inspector delegated administrator for your organization.
- `GetEc2DeepInspectionConfiguration` — `POST /ec2deepinspectionconfiguration/get`: Retrieves the activation status of Amazon Inspector deep inspection and custom paths associated…
- `GetEncryptionKey` — `GET /encryptionkey/get#resourceType&scanType`: Gets an encryption key.
- `GetFindingsReportStatus` — `POST /reporting/status/get`: Gets the status of a findings report.
- `GetMember` — `POST /members/get`: Gets member information for your organization.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-inspector2-2020-06-08-openapi/`.
