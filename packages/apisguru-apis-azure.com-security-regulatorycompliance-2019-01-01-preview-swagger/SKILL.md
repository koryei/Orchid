---
name: apisguru-apis-azure-com-security-regulatorycompliance-2019-0a53b
description: Call the Security Center API (version 2019-01-01-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-regulatorycompliance-2019-01-01-preview-swagger. Use when a task mentions Security Center or operations such as RegulatoryComplianceStandardsList, RegulatoryComplianceStandardsGet, RegulatoryComplianceControlsList.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-regulatorycompliance-2019-01-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-regulatorycompliance-2019-01-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `RegulatoryComplianceStandardsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards`: Supported regulatory compliance standards details and state
- `RegulatoryComplianceStandardsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards/{regulatoryComplianceStandardName}`: Supported regulatory compliance details state for selected standard
- `RegulatoryComplianceControlsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards/{regulatoryComplianceStandardName}/regulatoryComplianceControls`: All supported regulatory compliance controls details and state for selected standard
- `RegulatoryComplianceControlsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards/{regulatoryComplianceStandardName}/regulatoryComplianceControls/{regulatoryComplianceControlName}`: Selected regulatory compliance control details and state
- `RegulatoryComplianceAssessmentsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards/{regulatoryComplianceStandardName}/regulatoryComplianceControls/{regulatoryComplianceControlName}/regulatoryComplianceAssessments`: Details and state of assessments mapped to selected regulatory compliance control
- `RegulatoryComplianceAssessmentsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards/{regulatoryComplianceStandardName}/regulatoryComplianceControls/{regulatoryComplianceControlName}/regulatoryComplianceAssessments/{regulatoryComplianceAssessmentName}`: Supported regulatory compliance details and state for selected assessment

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-regulatorycompliance-2019-01-01-preview-swagger/`.
