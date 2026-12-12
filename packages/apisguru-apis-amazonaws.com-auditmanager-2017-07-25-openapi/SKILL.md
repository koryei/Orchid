---
name: apisguru-apis-amazonaws-com-auditmanager-2017-07-25-openapi
description: Call the AWS Audit Manager API (version 2017-07-25, 62 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-auditmanager-2017-07-25-openapi. Use when a task mentions AWS Audit Manager or operations such as AssociateAssessmentReportEvidenceFolder, BatchAssociateAssessmentReportEvidence, BatchDeleteDelegationByAssessment.
---

# AWS Audit Manager

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Audit Manager API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-auditmanager-2017-07-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-auditmanager-2017-07-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://auditmanager.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 62 shown)

- `AssociateAssessmentReportEvidenceFolder` — `PUT /assessments/{assessmentId}/associateToAssessmentReport`: Associates an evidence folder to an assessment report in an Audit Manager assessment.
- `BatchAssociateAssessmentReportEvidence` — `PUT /assessments/{assessmentId}/batchAssociateToAssessmentReport`: Associates a list of evidence to an assessment report in an Audit Manager assessment.
- `BatchDeleteDelegationByAssessment` — `PUT /assessments/{assessmentId}/delegations`: Deletes a batch of delegations for an assessment in Audit Manager.
- `BatchCreateDelegationByAssessment` — `POST /assessments/{assessmentId}/delegations`: Creates a batch of delegations for an assessment in Audit Manager.
- `BatchDisassociateAssessmentReportEvidence` — `PUT /assessments/{assessmentId}/batchDisassociateFromAssessmentReport`: Disassociates a list of evidence from an assessment report in Audit Manager.
- `BatchImportEvidenceToAssessmentControl` — `POST /assessments/{assessmentId}/controlSets/{controlSetId}/controls/{controlId}/evidence`: Adds one or more pieces of evidence to a control in an Audit Manager assessment.
- `ListAssessments` — `GET /assessments`: Returns a list of current and past assessments from Audit Manager.
- `CreateAssessment` — `POST /assessments`: Creates an assessment in Audit Manager.
- `CreateAssessmentFramework` — `POST /assessmentFrameworks`: Creates a custom framework in Audit Manager.
- `CreateAssessmentReport` — `POST /assessments/{assessmentId}/reports`: Creates an assessment report for the specified assessment.
- `CreateControl` — `POST /controls`: Creates a new custom control in Audit Manager.
- `GetAssessment` — `GET /assessments/{assessmentId}`: Gets information about a specified assessment.
- `UpdateAssessment` — `PUT /assessments/{assessmentId}`: Edits an Audit Manager assessment.
- `DeleteAssessment` — `DELETE /assessments/{assessmentId}`: Deletes an assessment in Audit Manager.
- `GetAssessmentFramework` — `GET /assessmentFrameworks/{frameworkId}`: Gets information about a specified framework.
- `UpdateAssessmentFramework` — `PUT /assessmentFrameworks/{frameworkId}`: Updates a custom framework in Audit Manager.
- `DeleteAssessmentFramework` — `DELETE /assessmentFrameworks/{frameworkId}`: Deletes a custom framework in Audit Manager.
- `DeleteAssessmentFrameworkShare` — `DELETE /assessmentFrameworkShareRequests/{requestId}#requestType`: Deletes a share request for a custom framework in Audit Manager.
- `DeleteAssessmentReport` — `DELETE /assessments/{assessmentId}/reports/{assessmentReportId}`: Deletes an assessment report in Audit Manager.
- `GetControl` — `GET /controls/{controlId}`: Gets information about a specified control.
- `UpdateControl` — `PUT /controls/{controlId}`: Updates a custom control in Audit Manager.
- `DeleteControl` — `DELETE /controls/{controlId}`: Deletes a custom control in Audit Manager.
- `DeregisterAccount` — `POST /account/deregisterAccount`: Deregisters an account in Audit Manager.
- `DeregisterOrganizationAdminAccount` — `POST /account/deregisterOrganizationAdminAccount`: Removes the specified Amazon Web Services account as a delegated administrator for Audit Manager.
- `DisassociateAssessmentReportEvidenceFolder` — `PUT /assessments/{assessmentId}/disassociateFromAssessmentReport`: Disassociates an evidence folder from the specified assessment report in Audit Manager.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-auditmanager-2017-07-25-openapi/`.
