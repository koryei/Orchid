---
name: apisguru-apis-digitallocker-gov-in-authpartner-1-0-0-openapi
description: Call the Authorized Partner API Specification API (version 1.0.0, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-digitallocker.gov.in-authpartner-1.0.0-openapi. Use when a task mentions Authorized Partner API Specification or operations such as Push URI to Account id, Verify Account id, Get Authorization Code id.
---

# Authorized Partner API Specification

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Authorized Partner API Specification API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-digitallocker.gov.in-authpartner-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-digitallocker.gov.in-authpartner-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://betaapi.digitallocker.gov.in/public`.
4. Authentication: API key (`Customkey2`), API key (`Customkeys1`), HTTP Bearer (`bearerAuth`), OAuth 2.0 (`oauthAuthorizeCode`), OAuth 2.0 (`oauthsecurity`).

## Operations (22)

- `Push URI to Account id` — `POST /account/1/pushuri`: Push URI to Account
- `Verify Account id` — `POST /account/2/verify`: Verify Account
- `Get Authorization Code id` — `GET /oauth2/1/authorize`: Get Authorization Code
- `Get Device Code id` — `POST /oauth2/1/code`: Get Device Code
- `Upload File to Locker id` — `POST /oauth2/1/file/upload`: Upload file to locker
- `Get File from URI id` — `GET /oauth2/1/file/{uri}`: Get File from URI
- `Get List of Self Uploaded Documents` — `GET /oauth2/1/files/`: Get List of Self Uploaded Documents
- `Get List of issued Documents Version1 id` — `GET /oauth2/1/files/issued`: Issued Documents
- `Get List of Self Uploaded Documents id` — `GET /oauth2/1/files/{id}`: Get List of Self Uploaded Documents
- `Get List of Documents Provided by an Issuer id` — `POST /oauth2/1/pull/doctype`: Get List of Documents Provided by an Issuer
- `Get List of Issuers id` — `POST /oauth2/1/pull/issuers`: Get List of Issuers
- `Get Search Parameters for a Document id` — `POST /oauth2/1/pull/parameters`: Get Search Parameters for a Document
- `Pull Document id` — `POST /oauth2/1/pull/pulldocument`: Pull Document
- `get token revocation id` — `POST /oauth2/1/revoke`: Revoke Token.
- `getaccesstoken id` — `POST /oauth2/1/token`: Get Access Token
- `Account Detail API id` — `GET /oauth2/1/user`: Get User Details
- `Get Certificate Data in XML Format from URI id` — `GET /oauth2/1/xml/{uri}`: Get Certificate Data in XML Format from URI
- `Get List of issued Documents id` — `GET /oauth2/2/files/issued`: Issued Documents
- `Get e-Aadhaar Data in XML Format id` — `GET /oauth2/2/xml/eaadhaar`: Get e-Aadhaar Data in XML Format
- `Verify OTP id` — `POST /signup/1/demoauthverify`: Verify OTP
- `SIGN UP id` — `POST /signup/2/demoauth`: SIGN UP
- `Get Statistics id` — `POST /statistics/1/counts`: Get Statistics

## Verify

Run `bun test` inside `packages/apisguru-apis-digitallocker.gov.in-authpartner-1.0.0-openapi/`.
