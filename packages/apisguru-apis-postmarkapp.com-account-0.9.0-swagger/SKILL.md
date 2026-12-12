---
name: apisguru-apis-postmarkapp-com-account-0-9-0-swagger
description: Call the Postmark Account-level API API (version 0.9.0, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-postmarkapp.com-account-0.9.0-swagger. Use when a task mentions Postmark Account-level API or operations such as listDomains, createDomain, getDomain.
---

# Postmark Account-level API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Postmark Account-level API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-postmarkapp.com-account-0.9.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-postmarkapp.com-account-0.9.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//api.postmarkapp.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (23)

- `listDomains` — `GET /domains`: List Domains
- `createDomain` — `POST /domains`: Create a Domain
- `getDomain` — `GET /domains/{domainid}`: Get a Domain
- `editDomain` — `PUT /domains/{domainid}`: Update a Domain
- `deleteDomain` — `DELETE /domains/{domainid}`: Delete a Domain
- `rotateDKIMKeyForDomain` — `POST /domains/{domainid}/rotatedkim`: Rotate DKIM Key
- `requestDkimVerificationForDomain` — `PUT /domains/{domainid}/verifydkim`: Request DNS Verification for DKIM
- `requestReturnPathVerificationForDomain` — `PUT /domains/{domainid}/verifyreturnpath`: Request DNS Verification for Return-Path
- `requestSPFVerificationForDomain` — `POST /domains/{domainid}/verifyspf`: Request DNS Verification for SPF
- `listSenderSignatures` — `GET /senders`: List Sender Signatures
- `createSenderSignature` — `POST /senders`: Create a Sender Signature
- `getSenderSignature` — `GET /senders/{signatureid}`: Get a Sender Signature
- `editSenderSignature` — `PUT /senders/{signatureid}`: Update a Sender Signature
- `deleteSenderSignature` — `DELETE /senders/{signatureid}`: Delete a Sender Signature
- `requestNewDKIMKeyForSenderSignature` — `POST /senders/{signatureid}/requestnewdkim`: Request a new DKIM Key
- `resendSenderSignatureConfirmationEmail` — `POST /senders/{signatureid}/resend`: Resend Signature Confirmation Email
- `requestSPFVerificationForSenderSignature` — `POST /senders/{signatureid}/verifyspf`: Request DNS Verification for SPF
- `listServers` — `GET /servers`: List servers
- `createServer` — `POST /servers`: Create a Server
- `getServerInformation` — `GET /servers/{serverid}`: Get a Server
- `editServerInformation` — `PUT /servers/{serverid}`: Edit a Server
- `deleteServer` — `DELETE /servers/{serverid}`: Delete a Server
- `pushTemplates` — `PUT /templates/push`: Push templates from one server to another

## Verify

Run `bun test` inside `packages/apisguru-apis-postmarkapp.com-account-0.9.0-swagger/`.
