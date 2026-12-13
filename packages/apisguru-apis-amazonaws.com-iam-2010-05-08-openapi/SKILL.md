---
name: apisguru-apis-amazonaws-com-iam-2010-05-08-openapi
description: Call the AWS Identity and Access Management API (version 2010-05-08, 318 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iam-2010-05-08-openapi. Use when a task mentions AWS Identity and Access Management or operations such as GETAddClientIDToOpenIDConnectProvider, POSTAddClientIDToOpenIDConnectProvider, GETAddRoleToInstanceProfile.
---

# AWS Identity and Access Management

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Identity and Access Management API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iam-2010-05-08-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iam-2010-05-08-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://iam.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 318 shown)

- `GETAddClientIDToOpenIDConnectProvider` — `GET /#Action=AddClientIDToOpenIDConnectProvider`: Adds a new client ID (also known as audience) to the list of client IDs already registered for the…
- `POSTAddClientIDToOpenIDConnectProvider` — `POST /#Action=AddClientIDToOpenIDConnectProvider`: Adds a new client ID (also known as audience) to the list of client IDs already registered for the…
- `GETAddRoleToInstanceProfile` — `GET /#Action=AddRoleToInstanceProfile`: Adds the specified IAM role to the specified instance profile.
- `POSTAddRoleToInstanceProfile` — `POST /#Action=AddRoleToInstanceProfile`: Adds the specified IAM role to the specified instance profile.
- `GETAddUserToGroup` — `GET /#Action=AddUserToGroup`: Adds the specified user to the specified group.
- `POSTAddUserToGroup` — `POST /#Action=AddUserToGroup`: Adds the specified user to the specified group.
- `GETAttachGroupPolicy` — `GET /#Action=AttachGroupPolicy`: Attaches the specified managed policy to the specified IAM group.
- `POSTAttachGroupPolicy` — `POST /#Action=AttachGroupPolicy`: Attaches the specified managed policy to the specified IAM group.
- `GETAttachRolePolicy` — `GET /#Action=AttachRolePolicy`: Attaches the specified managed policy to the specified IAM role.
- `POSTAttachRolePolicy` — `POST /#Action=AttachRolePolicy`: Attaches the specified managed policy to the specified IAM role.
- `GETAttachUserPolicy` — `GET /#Action=AttachUserPolicy`: Attaches the specified managed policy to the specified user.
- `POSTAttachUserPolicy` — `POST /#Action=AttachUserPolicy`: Attaches the specified managed policy to the specified user.
- `GETChangePassword` — `GET /#Action=ChangePassword`: Changes the password of the IAM user who is calling this operation.
- `POSTChangePassword` — `POST /#Action=ChangePassword`: Changes the password of the IAM user who is calling this operation.
- `GETCreateAccessKey` — `GET /#Action=CreateAccessKey`: Creates a new Amazon Web Services secret access key and corresponding Amazon Web Services access…
- `POSTCreateAccessKey` — `POST /#Action=CreateAccessKey`: Creates a new Amazon Web Services secret access key and corresponding Amazon Web Services access…
- `GETCreateAccountAlias` — `GET /#Action=CreateAccountAlias`: Creates an alias for your Amazon Web Services account.
- `POSTCreateAccountAlias` — `POST /#Action=CreateAccountAlias`: Creates an alias for your Amazon Web Services account.
- `GETCreateGroup` — `GET /#Action=CreateGroup`: Creates a new group.
- `POSTCreateGroup` — `POST /#Action=CreateGroup`: Creates a new group.
- `GETCreateInstanceProfile` — `GET /#Action=CreateInstanceProfile`: Creates a new instance profile.
- `POSTCreateInstanceProfile` — `POST /#Action=CreateInstanceProfile`: Creates a new instance profile.
- `GETCreateLoginProfile` — `GET /#Action=CreateLoginProfile`: Creates a password for the specified IAM user.
- `POSTCreateLoginProfile` — `POST /#Action=CreateLoginProfile`: Creates a password for the specified IAM user.
- `GETCreateOpenIDConnectProvider` — `GET /#Action=CreateOpenIDConnectProvider`: Creates an IAM entity to describe an identity provider (IdP) that supports OpenID Connect (OIDC) .

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iam-2010-05-08-openapi/`.
