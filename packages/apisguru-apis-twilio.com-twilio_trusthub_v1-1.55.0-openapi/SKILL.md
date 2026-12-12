---
name: apisguru-apis-twilio-com-twilio-trusthub-v1-1-55-0-openapi
description: Call the Twilio - Trusthub API (version 1.55.0, 52 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliotrusthubv1-1.55.0-openapi. Use when a task mentions Twilio - Trusthub or operations such as CreateComplianceInquiry, UpdateComplianceInquiry, CreateComplianceRegistration.
---

# Twilio - Trusthub

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Trusthub API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_trusthub_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_trusthub_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://trusthub.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 52 shown)

- `CreateComplianceInquiry` — `POST /v1/ComplianceInquiries/Customers/Initialize`: Create a new Compliance Inquiry for the authenticated account.
- `UpdateComplianceInquiry` — `POST /v1/ComplianceInquiries/Customers/{CustomerId}/Initialize`: Resume a specific Compliance Inquiry that has expired, or re-open a rejected Compliance Inquiry…
- `CreateComplianceRegistration` — `POST /v1/ComplianceInquiries/Registration/RegulatoryCompliance/GB/Initialize`: Create a new Compliance Registration Inquiry for the authenticated account.
- `CreateComplianceTollfreeInquiry` — `POST /v1/ComplianceInquiries/Tollfree/Initialize`: Create a new Compliance Tollfree Verification Inquiry for the authenticated account.
- `ListCustomerProfile` — `GET /v1/CustomerProfiles`: Retrieve a list of all Customer-Profiles for an account.
- `CreateCustomerProfile` — `POST /v1/CustomerProfiles`: Create a new Customer-Profile.
- `ListCustomerProfileChannelEndpointAssignment` — `GET /v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments`: Retrieve a list of all Assigned Items for an account.
- `CreateCustomerProfileChannelEndpointAssignment` — `POST /v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments`: Create a new Assigned Item.
- `FetchCustomerProfileChannelEndpointAssignment` — `GET /v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments/{Sid}`: Fetch specific Assigned Item Instance.
- `DeleteCustomerProfileChannelEndpointAssignment` — `DELETE /v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments/{Sid}`: Remove an Assignment Item Instance.
- `ListCustomerProfileEntityAssignment` — `GET /v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments`: Retrieve a list of all Assigned Items for an account.
- `CreateCustomerProfileEntityAssignment` — `POST /v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments`: Create a new Assigned Item.
- `FetchCustomerProfileEntityAssignment` — `GET /v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments/{Sid}`: Fetch specific Assigned Item Instance.
- `DeleteCustomerProfileEntityAssignment` — `DELETE /v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments/{Sid}`: Remove an Assignment Item Instance.
- `ListCustomerProfileEvaluation` — `GET /v1/CustomerProfiles/{CustomerProfileSid}/Evaluations`: Retrieve a list of Evaluations associated to the customerprofile resource.
- `CreateCustomerProfileEvaluation` — `POST /v1/CustomerProfiles/{CustomerProfileSid}/Evaluations`: Create a new Evaluation
- `FetchCustomerProfileEvaluation` — `GET /v1/CustomerProfiles/{CustomerProfileSid}/Evaluations/{Sid}`: Fetch specific Evaluation Instance.
- `FetchCustomerProfile` — `GET /v1/CustomerProfiles/{Sid}`: Fetch a specific Customer-Profile instance.
- `UpdateCustomerProfile` — `POST /v1/CustomerProfiles/{Sid}`: Updates a Customer-Profile in an account.
- `DeleteCustomerProfile` — `DELETE /v1/CustomerProfiles/{Sid}`: Delete a specific Customer-Profile.
- `ListEndUserType` — `GET /v1/EndUserTypes`: Retrieve a list of all End-User Types.
- `FetchEndUserType` — `GET /v1/EndUserTypes/{Sid}`: Fetch a specific End-User Type Instance.
- `ListEndUser` — `GET /v1/EndUsers`: Retrieve a list of all End User for an account.
- `CreateEndUser` — `POST /v1/EndUsers`: Create a new End User.
- `FetchEndUser` — `GET /v1/EndUsers/{Sid}`: Fetch specific End User Instance.

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_trusthub_v1-1.55.0-openapi/`.
