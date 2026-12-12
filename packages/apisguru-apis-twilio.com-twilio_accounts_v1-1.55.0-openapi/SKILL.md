---
name: apisguru-apis-twilio-com-twilio-accounts-v1-1-55-0-openapi
description: Call the Twilio - Accounts API (version 1.55.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twilioaccountsv1-1.55.0-openapi. Use when a task mentions Twilio - Accounts or operations such as UpdateAuthTokenPromotion, CreateSecondaryAuthToken, DeleteSecondaryAuthToken.
---

# Twilio - Accounts

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Accounts API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_accounts_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_accounts_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://accounts.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (16)

- `UpdateAuthTokenPromotion` — `POST /v1/AuthTokens/Promote`: Promote the secondary Auth Token to primary.
- `CreateSecondaryAuthToken` — `POST /v1/AuthTokens/Secondary`: Create a new secondary Auth Token
- `DeleteSecondaryAuthToken` — `DELETE /v1/AuthTokens/Secondary`: Delete the secondary Auth Token from your account
- `ListCredentialAws` — `GET /v1/Credentials/AWS`: Retrieves a collection of AWS Credentials belonging to the account used to make the request
- `CreateCredentialAws` — `POST /v1/Credentials/AWS`: Create a new AWS Credential
- `FetchCredentialAws` — `GET /v1/Credentials/AWS/{Sid}`: Fetch the AWS credentials specified by the provided Credential Sid
- `UpdateCredentialAws` — `POST /v1/Credentials/AWS/{Sid}`: Modify the properties of a given Account
- `DeleteCredentialAws` — `DELETE /v1/Credentials/AWS/{Sid}`: Delete a Credential from your account
- `ListCredentialPublicKey` — `GET /v1/Credentials/PublicKeys`: Retrieves a collection of Public Key Credentials belonging to the account used to make the request
- `CreateCredentialPublicKey` — `POST /v1/Credentials/PublicKeys`: Create a new Public Key Credential
- `FetchCredentialPublicKey` — `GET /v1/Credentials/PublicKeys/{Sid}`: Fetch the public key specified by the provided Credential Sid
- `UpdateCredentialPublicKey` — `POST /v1/Credentials/PublicKeys/{Sid}`: Modify the properties of a given Account
- `DeleteCredentialPublicKey` — `DELETE /v1/Credentials/PublicKeys/{Sid}`: Delete a Credential from your account
- `FetchSafelist` — `GET /v1/SafeList/Numbers`: Check if a phone number exists in SafeList.
- `CreateSafelist` — `POST /v1/SafeList/Numbers`: Add a new phone number to SafeList.
- `DeleteSafelist` — `DELETE /v1/SafeList/Numbers`: Remove a phone number from SafeList.

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_accounts_v1-1.55.0-openapi/`.
