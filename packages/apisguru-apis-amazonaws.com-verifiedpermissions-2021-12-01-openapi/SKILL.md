---
name: apisguru-apis-amazonaws-com-verifiedpermissions-2021-12-01-896fc
description: Call the Amazon Verified Permissions API (version 2021-12-01, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-verifiedpermissions-2021-12-01-openapi. Use when a task mentions Amazon Verified Permissions or operations such as CreateIdentitySource, CreatePolicy, CreatePolicyStore.
---

# Amazon Verified Permissions

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Verified Permissions API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-verifiedpermissions-2021-12-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-verifiedpermissions-2021-12-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://verifiedpermissions.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (24)

- `CreateIdentitySource` — `POST /#X-Amz-Target=VerifiedPermissions.CreateIdentitySource`: Creates a reference to an Amazon Cognito user pool as an external identity provider (IdP).
- `CreatePolicy` — `POST /#X-Amz-Target=VerifiedPermissions.CreatePolicy`: Creates a Cedar policy and saves it in the specified policy store.
- `CreatePolicyStore` — `POST /#X-Amz-Target=VerifiedPermissions.CreatePolicyStore`: Creates a policy store.
- `CreatePolicyTemplate` — `POST /#X-Amz-Target=VerifiedPermissions.CreatePolicyTemplate`: Creates a policy template.
- `DeleteIdentitySource` — `POST /#X-Amz-Target=VerifiedPermissions.DeleteIdentitySource`: Deletes an identity source that references an identity provider (IdP) such as Amazon Cognito.
- `DeletePolicy` — `POST /#X-Amz-Target=VerifiedPermissions.DeletePolicy`: Deletes the specified policy from the policy store.
- `DeletePolicyStore` — `POST /#X-Amz-Target=VerifiedPermissions.DeletePolicyStore`: Deletes the specified policy store.
- `DeletePolicyTemplate` — `POST /#X-Amz-Target=VerifiedPermissions.DeletePolicyTemplate`: Deletes the specified policy template from the policy store.
- `GetIdentitySource` — `POST /#X-Amz-Target=VerifiedPermissions.GetIdentitySource`: Retrieves the details about the specified identity source.
- `GetPolicy` — `POST /#X-Amz-Target=VerifiedPermissions.GetPolicy`: Retrieves information about the specified policy.
- `GetPolicyStore` — `POST /#X-Amz-Target=VerifiedPermissions.GetPolicyStore`: Retrieves details about a policy store.
- `GetPolicyTemplate` — `POST /#X-Amz-Target=VerifiedPermissions.GetPolicyTemplate`: Retrieve the details for the specified policy template in the specified policy store.
- `GetSchema` — `POST /#X-Amz-Target=VerifiedPermissions.GetSchema`: Retrieve the details for the specified schema in the specified policy store.
- `IsAuthorized` — `POST /#X-Amz-Target=VerifiedPermissions.IsAuthorized`: Makes an authorization decision about a service request described in the parameters.
- `IsAuthorizedWithToken` — `POST /#X-Amz-Target=VerifiedPermissions.IsAuthorizedWithToken`: Makes an authorization decision about a service request described in the parameters.
- `ListIdentitySources` — `POST /#X-Amz-Target=VerifiedPermissions.ListIdentitySources`: Returns a paginated list of all of the identity sources defined in the specified policy store.
- `ListPolicies` — `POST /#X-Amz-Target=VerifiedPermissions.ListPolicies`: Returns a paginated list of all policies stored in the specified policy store.
- `ListPolicyStores` — `POST /#X-Amz-Target=VerifiedPermissions.ListPolicyStores`: Returns a paginated list of all policy stores in the calling Amazon Web Services account.
- `ListPolicyTemplates` — `POST /#X-Amz-Target=VerifiedPermissions.ListPolicyTemplates`: Returns a paginated list of all policy templates in the specified policy store.
- `PutSchema` — `POST /#X-Amz-Target=VerifiedPermissions.PutSchema`: Creates or updates the policy schema in the specified policy store.
- `UpdateIdentitySource` — `POST /#X-Amz-Target=VerifiedPermissions.UpdateIdentitySource`: Updates the specified identity source to use a new identity provider (IdP) source, or to change…
- `UpdatePolicy` — `POST /#X-Amz-Target=VerifiedPermissions.UpdatePolicy`: Modifies a Cedar static policy in the specified policy store.
- `UpdatePolicyStore` — `POST /#X-Amz-Target=VerifiedPermissions.UpdatePolicyStore`: Modifies the validation setting for a policy store.
- `UpdatePolicyTemplate` — `POST /#X-Amz-Target=VerifiedPermissions.UpdatePolicyTemplate`: Updates the specified policy template.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-verifiedpermissions-2021-12-01-openapi/`.
