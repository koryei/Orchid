---
name: apisguru-apis-amazonaws-com-support-2013-04-15-openapi
description: Call the AWS Support API (version 2013-04-15, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-support-2013-04-15-openapi. Use when a task mentions AWS Support or operations such as AddAttachmentsToSet, AddCommunicationToCase, CreateCase.
---

# AWS Support

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Support API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-support-2013-04-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-support-2013-04-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://support.us-east-1.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (16)

- `AddAttachmentsToSet` — `POST /#X-Amz-Target=AWSSupport_20130415.AddAttachmentsToSet`: Adds one or more attachments to an attachment set.
- `AddCommunicationToCase` — `POST /#X-Amz-Target=AWSSupport_20130415.AddCommunicationToCase`: Adds additional customer communication to an Amazon Web Services Support case.
- `CreateCase` — `POST /#X-Amz-Target=AWSSupport_20130415.CreateCase`: Creates a case in the Amazon Web Services Support Center.
- `DescribeAttachment` — `POST /#X-Amz-Target=AWSSupport_20130415.DescribeAttachment`: Returns the attachment that has the specified ID.
- `DescribeCases` — `POST /#X-Amz-Target=AWSSupport_20130415.DescribeCases`: Returns a list of cases that you specify by passing one or more case IDs.
- `DescribeCommunications` — `POST /#X-Amz-Target=AWSSupport_20130415.DescribeCommunications`: Returns communications and attachments for one or more support cases.
- `DescribeCreateCaseOptions` — `POST /#X-Amz-Target=AWSSupport_20130415.DescribeCreateCaseOptions`: Returns a list of CreateCaseOption types along with the corresponding supported hours and language…
- `DescribeServices` — `POST /#X-Amz-Target=AWSSupport_20130415.DescribeServices`: Returns the current list of Amazon Web Services services and a list of service categories for each…
- `DescribeSeverityLevels` — `POST /#X-Amz-Target=AWSSupport_20130415.DescribeSeverityLevels`: Returns the list of severity levels that you can assign to a support case.
- `DescribeSupportedLanguages` — `POST /#X-Amz-Target=AWSSupport_20130415.DescribeSupportedLanguages`: Returns a list of supported languages for a specified categoryCode , issueType and serviceCode .
- `DescribeTrustedAdvisorCheckRefreshStatuses` — `POST /#X-Amz-Target=AWSSupport_20130415.DescribeTrustedAdvisorCheckRefreshStatuses`: Returns the refresh status of the Trusted Advisor checks that have the specified check IDs.
- `DescribeTrustedAdvisorCheckResult` — `POST /#X-Amz-Target=AWSSupport_20130415.DescribeTrustedAdvisorCheckResult`: Returns the results of the Trusted Advisor check that has the specified check ID.
- `DescribeTrustedAdvisorCheckSummaries` — `POST /#X-Amz-Target=AWSSupport_20130415.DescribeTrustedAdvisorCheckSummaries`: Returns the results for the Trusted Advisor check summaries for the check IDs that you specified.
- `DescribeTrustedAdvisorChecks` — `POST /#X-Amz-Target=AWSSupport_20130415.DescribeTrustedAdvisorChecks`: Returns information about all available Trusted Advisor checks, including the name, ID, category…
- `RefreshTrustedAdvisorCheck` — `POST /#X-Amz-Target=AWSSupport_20130415.RefreshTrustedAdvisorCheck`: Refreshes the Trusted Advisor check that you specify using the check ID.
- `ResolveCase` — `POST /#X-Amz-Target=AWSSupport_20130415.ResolveCase`: Resolves a support case.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-support-2013-04-15-openapi/`.
