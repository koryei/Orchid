---
name: apisguru-apis-amazonaws-com-iot-2015-05-28-openapi
description: Call the AWS IoT API (version 2015-05-28, 250 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iot-2015-05-28-openapi. Use when a task mentions AWS IoT or operations such as AcceptCertificateTransfer, AddThingToBillingGroup, AddThingToThingGroup.
---

# AWS IoT

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iot-2015-05-28-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iot-2015-05-28-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://iot.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 250 shown)

- `AcceptCertificateTransfer` — `PATCH /accept-certificate-transfer/{certificateId}`: Accepts a pending certificate transfer.
- `AddThingToBillingGroup` — `PUT /billing-groups/addThingToBillingGroup`: Adds a thing to a billing group.
- `AddThingToThingGroup` — `PUT /thing-groups/addThingToThingGroup`: Adds a thing to a thing group.
- `AssociateTargetsWithJob` — `POST /jobs/{jobId}/targets`: Associates a group with a continuous job.
- `AttachPolicy` — `PUT /target-policies/{policyName}`: Attaches the specified policy to the specified principal (certificate or other credential).
- `DetachPolicy` — `POST /target-policies/{policyName}`: Detaches a policy from the specified target.
- `AttachPrincipalPolicy` — `PUT /principal-policies/{policyName}#x-amzn-iot-principal`: Attaches the specified policy to the specified principal (certificate or other credential).
- `DetachPrincipalPolicy` — `DELETE /principal-policies/{policyName}#x-amzn-iot-principal`: Removes the specified policy from the specified certificate.
- `AttachSecurityProfile` — `PUT /security-profiles/{securityProfileName}/targets#securityProfileTargetArn`: Associates a Device Defender security profile with a thing group or this account.
- `DetachSecurityProfile` — `DELETE /security-profiles/{securityProfileName}/targets#securityProfileTargetArn`: Disassociates a Device Defender security profile from a thing group or from this account.
- `AttachThingPrincipal` — `PUT /things/{thingName}/principals#x-amzn-principal`: Attaches the specified principal to the specified thing.
- `DetachThingPrincipal` — `DELETE /things/{thingName}/principals#x-amzn-principal`: Detaches the specified principal from the specified thing.
- `CancelAuditMitigationActionsTask` — `PUT /audit/mitigationactions/tasks/{taskId}/cancel`: Cancels a mitigation action task that is in progress.
- `CancelAuditTask` — `PUT /audit/tasks/{taskId}/cancel`: Cancels an audit that is in progress.
- `CancelCertificateTransfer` — `PATCH /cancel-certificate-transfer/{certificateId}`: Cancels a pending transfer for the specified certificate.
- `CancelDetectMitigationActionsTask` — `PUT /detect/mitigationactions/tasks/{taskId}/cancel`: Cancels a Device Defender ML Detect mitigation action.
- `CancelJob` — `PUT /jobs/{jobId}/cancel`: Cancels a job.
- `CancelJobExecution` — `PUT /things/{thingName}/jobs/{jobId}/cancel`: Cancels the execution of a job for a given thing.
- `DescribeDefaultAuthorizer` — `GET /default-authorizer`: Describes the default authorizer.
- `SetDefaultAuthorizer` — `POST /default-authorizer`: Sets the default authorizer.
- `ClearDefaultAuthorizer` — `DELETE /default-authorizer`: Clears the default authorizer.
- `ConfirmTopicRuleDestination` — `GET /confirmdestination/{confirmationToken}`: Confirms a topic rule destination.
- `CreateAuditSuppression` — `POST /audit/suppressions/create`: Creates a Device Defender audit suppression.
- `DescribeAuthorizer` — `GET /authorizer/{authorizerName}`: Describes an authorizer.
- `UpdateAuthorizer` — `PUT /authorizer/{authorizerName}`: Updates an authorizer.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iot-2015-05-28-openapi/`.
