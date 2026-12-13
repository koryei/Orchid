---
name: apisguru-apis-amazonaws-com-signer-2017-08-25-openapi
description: Call the AWS Signer API (version 2017-08-25, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-signer-2017-08-25-openapi. Use when a task mentions AWS Signer or operations such as ListProfilePermissions, AddProfilePermission, GetSigningProfile.
---

# AWS Signer

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Signer API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-signer-2017-08-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-signer-2017-08-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://signer.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (19)

- `ListProfilePermissions` — `GET /signing-profiles/{profileName}/permissions`: Lists the cross-account permissions associated with a signing profile.
- `AddProfilePermission` — `POST /signing-profiles/{profileName}/permissions`: Adds cross-account permissions to a signing profile.
- `GetSigningProfile` — `GET /signing-profiles/{profileName}`: Returns information on a specific signing profile.
- `PutSigningProfile` — `PUT /signing-profiles/{profileName}`: Creates a signing profile.
- `CancelSigningProfile` — `DELETE /signing-profiles/{profileName}`: Changes the state of an ACTIVE signing profile to CANCELED .
- `DescribeSigningJob` — `GET /signing-jobs/{jobId}`: Returns information about a specific code signing job.
- `GetRevocationStatus` — `GET /revocations#signatureTimestamp&platformId&profileVersionArn&jobArn&certificateHashes`: Retrieves the revocation status of one or more of the signing profile, signing job, and signing…
- `GetSigningPlatform` — `GET /signing-platforms/{platformId}`: Returns information on a specific signing platform.
- `ListSigningJobs` — `GET /signing-jobs`: Lists all your signing jobs.
- `StartSigningJob` — `POST /signing-jobs`: Initiates a signing job to be performed on the code provided.
- `ListSigningPlatforms` — `GET /signing-platforms`: Lists all signing platforms available in code signing that match the request parameters.
- `ListSigningProfiles` — `GET /signing-profiles`: Lists all available signing profiles in your AWS account.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Returns a list of the tags associated with a signing profile resource.
- `TagResource` — `POST /tags/{resourceArn}`: Adds one or more tags to a signing profile.
- `RemoveProfilePermission` — `DELETE /signing-profiles/{profileName}/permissions/{statementId}#revisionId`: Removes cross-account permissions from a signing profile.
- `RevokeSignature` — `PUT /signing-jobs/{jobId}/revoke`: Changes the state of a signing job to REVOKED.
- `RevokeSigningProfile` — `PUT /signing-profiles/{profileName}/revoke`: Changes the state of a signing profile to REVOKED.
- `SignPayload` — `POST /signing-jobs/with-payload`: Signs a binary payload and returns a signature envelope.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes one or more tags from a signing profile.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-signer-2017-08-25-openapi/`.
