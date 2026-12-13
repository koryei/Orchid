---
name: apisguru-apis-amazonaws-com-cognito-identity-2014-06-30-openapi
description: Call the Amazon Cognito Identity API (version 2014-06-30, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cognito-identity-2014-06-30-openapi. Use when a task mentions Amazon Cognito Identity or operations such as CreateIdentityPool, DeleteIdentities, DeleteIdentityPool.
---

# Amazon Cognito Identity

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Cognito Identity API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cognito-identity-2014-06-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cognito-identity-2014-06-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cognito-identity.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (23)

- `CreateIdentityPool` — `POST /#X-Amz-Target=AWSCognitoIdentityService.CreateIdentityPool`: Creates a new identity pool.
- `DeleteIdentities` — `POST /#X-Amz-Target=AWSCognitoIdentityService.DeleteIdentities`: Deletes identities from an identity pool.
- `DeleteIdentityPool` — `POST /#X-Amz-Target=AWSCognitoIdentityService.DeleteIdentityPool`: Deletes an identity pool.
- `DescribeIdentity` — `POST /#X-Amz-Target=AWSCognitoIdentityService.DescribeIdentity`: Returns metadata related to the given identity, including when the identity was created and any…
- `DescribeIdentityPool` — `POST /#X-Amz-Target=AWSCognitoIdentityService.DescribeIdentityPool`: Gets details about a particular identity pool, including the pool name, ID description, creation…
- `GetCredentialsForIdentity` — `POST /#X-Amz-Target=AWSCognitoIdentityService.GetCredentialsForIdentity`: Returns credentials for the provided identity ID.
- `GetId` — `POST /#X-Amz-Target=AWSCognitoIdentityService.GetId`: Generates (or retrieves) a Cognito ID.
- `GetIdentityPoolRoles` — `POST /#X-Amz-Target=AWSCognitoIdentityService.GetIdentityPoolRoles`: Gets the roles for an identity pool.
- `GetOpenIdToken` — `POST /#X-Amz-Target=AWSCognitoIdentityService.GetOpenIdToken`: Gets an OpenID token, using a known Cognito ID.
- `GetOpenIdTokenForDeveloperIdentity` — `POST /#X-Amz-Target=AWSCognitoIdentityService.GetOpenIdTokenForDeveloperIdentity`: Registers (or retrieves) a Cognito IdentityId and an OpenID Connect token for a user authenticated…
- `GetPrincipalTagAttributeMap` — `POST /#X-Amz-Target=AWSCognitoIdentityService.GetPrincipalTagAttributeMap`: Use GetPrincipalTagAttributeMap to list all mappings between PrincipalTags and user attributes.
- `ListIdentities` — `POST /#X-Amz-Target=AWSCognitoIdentityService.ListIdentities`: Lists the identities in an identity pool.
- `ListIdentityPools` — `POST /#X-Amz-Target=AWSCognitoIdentityService.ListIdentityPools`: Lists all of the Cognito identity pools registered for your account.
- `ListTagsForResource` — `POST /#X-Amz-Target=AWSCognitoIdentityService.ListTagsForResource`: Lists the tags that are assigned to an Amazon Cognito identity pool.
- `LookupDeveloperIdentity` — `POST /#X-Amz-Target=AWSCognitoIdentityService.LookupDeveloperIdentity`: Retrieves the IdentityID associated with a DeveloperUserIdentifier or the list of…
- `MergeDeveloperIdentities` — `POST /#X-Amz-Target=AWSCognitoIdentityService.MergeDeveloperIdentities`: Merges two users having different IdentityId s, existing in the same identity pool, and identified…
- `SetIdentityPoolRoles` — `POST /#X-Amz-Target=AWSCognitoIdentityService.SetIdentityPoolRoles`: Sets the roles for an identity pool.
- `SetPrincipalTagAttributeMap` — `POST /#X-Amz-Target=AWSCognitoIdentityService.SetPrincipalTagAttributeMap`: You can use this operation to use default (username and clientID) attribute or custom attribute…
- `TagResource` — `POST /#X-Amz-Target=AWSCognitoIdentityService.TagResource`: Assigns a set of tags to the specified Amazon Cognito identity pool.
- `UnlinkDeveloperIdentity` — `POST /#X-Amz-Target=AWSCognitoIdentityService.UnlinkDeveloperIdentity`: Unlinks a DeveloperUserIdentifier from an existing identity.
- `UnlinkIdentity` — `POST /#X-Amz-Target=AWSCognitoIdentityService.UnlinkIdentity`: Unlinks a federated identity from an existing account.
- `UntagResource` — `POST /#X-Amz-Target=AWSCognitoIdentityService.UntagResource`: Removes the specified tags from the specified Amazon Cognito identity pool.
- `UpdateIdentityPool` — `POST /#X-Amz-Target=AWSCognitoIdentityService.UpdateIdentityPool`: Updates an identity pool.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cognito-identity-2014-06-30-openapi/`.
