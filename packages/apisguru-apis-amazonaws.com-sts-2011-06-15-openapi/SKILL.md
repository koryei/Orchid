---
name: apisguru-apis-amazonaws-com-sts-2011-06-15-openapi
description: Call the AWS Security Token Service API (version 2011-06-15, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-sts-2011-06-15-openapi. Use when a task mentions AWS Security Token Service or operations such as GETAssumeRole, POSTAssumeRole, GETAssumeRoleWithSAML.
---

# AWS Security Token Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Security Token Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-sts-2011-06-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-sts-2011-06-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sts.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (16)

- `GETAssumeRole` — `GET /#Action=AssumeRole`: Returns a set of temporary security credentials that you can use to access Amazon Web Services…
- `POSTAssumeRole` — `POST /#Action=AssumeRole`: Returns a set of temporary security credentials that you can use to access Amazon Web Services…
- `GETAssumeRoleWithSAML` — `GET /#Action=AssumeRoleWithSAML`: Returns a set of temporary security credentials for users who have been authenticated via a SAML…
- `POSTAssumeRoleWithSAML` — `POST /#Action=AssumeRoleWithSAML`: Returns a set of temporary security credentials for users who have been authenticated via a SAML…
- `GETAssumeRoleWithWebIdentity` — `GET /#Action=AssumeRoleWithWebIdentity`: Returns a set of temporary security credentials for users who have been authenticated in a mobile…
- `POSTAssumeRoleWithWebIdentity` — `POST /#Action=AssumeRoleWithWebIdentity`: Returns a set of temporary security credentials for users who have been authenticated in a mobile…
- `GETDecodeAuthorizationMessage` — `GET /#Action=DecodeAuthorizationMessage`: Decodes additional information about the authorization status of a request from an encoded message…
- `POSTDecodeAuthorizationMessage` — `POST /#Action=DecodeAuthorizationMessage`: Decodes additional information about the authorization status of a request from an encoded message…
- `GETGetAccessKeyInfo` — `GET /#Action=GetAccessKeyInfo`: Returns the account identifier for the specified access key ID.
- `POSTGetAccessKeyInfo` — `POST /#Action=GetAccessKeyInfo`: Returns the account identifier for the specified access key ID.
- `GETGetCallerIdentity` — `GET /#Action=GetCallerIdentity`: Returns details about the IAM user or role whose credentials are used to call the operation.
- `POSTGetCallerIdentity` — `POST /#Action=GetCallerIdentity`: Returns details about the IAM user or role whose credentials are used to call the operation.
- `GETGetFederationToken` — `GET /#Action=GetFederationToken`: Returns a set of temporary security credentials (consisting of an access key ID, a secret access…
- `POSTGetFederationToken` — `POST /#Action=GetFederationToken`: Returns a set of temporary security credentials (consisting of an access key ID, a secret access…
- `GETGetSessionToken` — `GET /#Action=GetSessionToken`: Returns a set of temporary credentials for an Amazon Web Services account or IAM user.
- `POSTGetSessionToken` — `POST /#Action=GetSessionToken`: Returns a set of temporary credentials for an Amazon Web Services account or IAM user.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-sts-2011-06-15-openapi/`.
