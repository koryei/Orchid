---
name: apisguru-apis-ote-godaddy-com-certificates-1-0-0-openapi
description: Call the API API (version 1.0.0, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ote-godaddy.com-certificates-1.0.0-openapi. Use when a task mentions API or operations such as certificatecreate, certificatevalidate, certificateget.
---

# API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ote-godaddy.com-certificates-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ote-godaddy.com-certificates-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//api.ote-godaddy.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25)

- `certificatecreate` — `POST /v1/certificates`: Create a pending order for certificate
- `certificatevalidate` — `POST /v1/certificates/validate`: Validate a pending order for certificate
- `certificateget` — `GET /v1/certificates/{certificateId}`: Retrieve certificate details
- `certificateactionretrieve` — `GET /v1/certificates/{certificateId}/actions`: Retrieve all certificate actions
- `certificatecallbackget` — `GET /v1/certificates/{certificateId}/callback`: Retrieve system stateful action callback url
- `certificatecallbackreplace` — `PUT /v1/certificates/{certificateId}/callback`: Register of certificate action callback
- `certificatecallbackdelete` — `DELETE /v1/certificates/{certificateId}/callback`: Unregister system callback
- `certificatecancel` — `POST /v1/certificates/{certificateId}/cancel`: Cancel a pending certificate
- `certificatedownload` — `GET /v1/certificates/{certificateId}/download`: Download certificate
- `certificateemailhistory` — `GET /v1/certificates/{certificateId}/email/history`: Retrieve email history
- `certificatealternateemailaddress` — `POST /v1/certificates/{certificateId}/email/resend/{emailAddress}`: Add alternate email address
- `certificateresendemail` — `POST /v1/certificates/{certificateId}/email/{emailId}/resend`: Resend an email
- `certificateresendemailaddress` — `POST /v1/certificates/{certificateId}/email/{emailId}/resend/{emailAddress}`: Resend email to email address
- `certificatereissue` — `POST /v1/certificates/{certificateId}/reissue`: Reissue active certificate
- `certificaterenew` — `POST /v1/certificates/{certificateId}/renew`: Renew active certificate
- `certificaterevoke` — `POST /v1/certificates/{certificateId}/revoke`: Revoke active certificate
- `certificatesitesealget` — `GET /v1/certificates/{certificateId}/siteSeal`: Get Site seal
- `certificateverifydomaincontrol` — `POST /v1/certificates/{certificateId}/verifyDomainControl`: Check Domain Control
- `certificategetentitlement` — `GET /v2/certificates`: Search for certificate details by entitlement
- `certificatedownloadentitlement` — `GET /v2/certificates/download`: Download certificate by entitlement
- `getCustomerCertificatesByCustomerId` — `GET /v2/customers/{customerId}/certificates`: Retrieve customer's certificates
- `getAcmeExternalAccountBinding` — `GET /v2/customers/{customerId}/certificates/acme/externalAccountBinding`: Retrieves the external account binding for the specified customer
- `getCertificateDetailByCertIdentifier` — `GET /v2/customers/{customerId}/certificates/{certificateId}`: Retrieve individual certificate details
- `getDomainInformationByCertificateId` — `GET /v2/customers/{customerId}/certificates/{certificateId}/domainVerifications`: Retrieve domain verification status
- `getDomainDetailsByDomain` — `GET /v2/customers/{customerId}/certificates/{certificateId}/domainVerifications/{domain}`: Retrieve detailed information for supplied domain

## Verify

Run `bun test` inside `packages/apisguru-apis-ote-godaddy.com-certificates-1.0.0-openapi/`.
