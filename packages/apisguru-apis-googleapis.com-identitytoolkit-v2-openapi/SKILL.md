---
name: apisguru-apis-googleapis-com-identitytoolkit-v2-openapi
description: Call the Identity Toolkit API API (version v2, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-identitytoolkit-v2-openapi. Use when a task mentions Identity Toolkit API or operations such as identitytoolkit.accounts.mfaEnrollment.finalize, identitytoolkit.accounts.mfaEnrollment.start, identitytoolkit.accounts.mfaEnrollment.withdraw.
---

# Identity Toolkit API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Identity Toolkit API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-identitytoolkit-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-identitytoolkit-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://identitytoolkit.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (24)

- `identitytoolkit.accounts.mfaEnrollment.finalize` — `POST /v2/accounts/mfaEnrollment:finalize`: Finishes enrolling a second factor for the user.
- `identitytoolkit.accounts.mfaEnrollment.start` — `POST /v2/accounts/mfaEnrollment:start`: Step one of the MFA enrollment process.
- `identitytoolkit.accounts.mfaEnrollment.withdraw` — `POST /v2/accounts/mfaEnrollment:withdraw`: Revokes one second factor from the enrolled second factors for an account.
- `identitytoolkit.accounts.mfaSignIn.finalize` — `POST /v2/accounts/mfaSignIn:finalize`: Verifies the MFA challenge and performs sign-in
- `identitytoolkit.accounts.mfaSignIn.start` — `POST /v2/accounts/mfaSignIn:start`: Sends the MFA challenge
- `identitytoolkit.accounts.revokeToken` — `POST /v2/accounts:revokeToken`: Revokes a user's token from an Identity Provider (IdP).
- `identitytoolkit.defaultSupportedIdps.list` — `GET /v2/defaultSupportedIdps`: List all default supported Idps.
- `identitytoolkit.getPasswordPolicy` — `GET /v2/passwordPolicy`: Gets password policy config set on the project or tenant.
- `identitytoolkit.getRecaptchaConfig` — `GET /v2/recaptchaConfig`: Gets parameters needed for reCAPTCHA analysis.
- `identitytoolkit.projects.tenants.oauthIdpConfigs.get` — `GET /v2/{name}`: Retrieve an Oidc Idp configuration for an Identity Toolkit project.
- `identitytoolkit.projects.tenants.oauthIdpConfigs.delete` — `DELETE /v2/{name}`: Delete an Oidc Idp configuration for an Identity Toolkit project.
- `identitytoolkit.projects.tenants.oauthIdpConfigs.patch` — `PATCH /v2/{name}`: Update an Oidc Idp configuration for an Identity Toolkit project.
- `identitytoolkit.projects.tenants.defaultSupportedIdpConfigs.list` — `GET /v2/{parent}/defaultSupportedIdpConfigs`: List all default supported Idp configurations for an Identity Toolkit project.
- `identitytoolkit.projects.tenants.defaultSupportedIdpConfigs.create` — `POST /v2/{parent}/defaultSupportedIdpConfigs`: Create a default supported Idp configuration for an Identity Toolkit project.
- `identitytoolkit.projects.tenants.inboundSamlConfigs.list` — `GET /v2/{parent}/inboundSamlConfigs`: List all inbound SAML configurations for an Identity Toolkit project.
- `identitytoolkit.projects.tenants.inboundSamlConfigs.create` — `POST /v2/{parent}/inboundSamlConfigs`: Create an inbound SAML configuration for an Identity Toolkit project.
- `identitytoolkit.projects.tenants.oauthIdpConfigs.list` — `GET /v2/{parent}/oauthIdpConfigs`: List all Oidc Idp configurations for an Identity Toolkit project.
- `identitytoolkit.projects.tenants.oauthIdpConfigs.create` — `POST /v2/{parent}/oauthIdpConfigs`: Create an Oidc Idp configuration for an Identity Toolkit project.
- `identitytoolkit.projects.tenants.list` — `GET /v2/{parent}/tenants`: List tenants under the given agent project.
- `identitytoolkit.projects.tenants.create` — `POST /v2/{parent}/tenants`: Create a tenant.
- `identitytoolkit.projects.identityPlatform.initializeAuth` — `POST /v2/{project}/identityPlatform:initializeAuth`: Initialize Identity Platform for a Cloud project.
- `identitytoolkit.projects.tenants.getIamPolicy` — `POST /v2/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `identitytoolkit.projects.tenants.setIamPolicy` — `POST /v2/{resource}:setIamPolicy`: Sets the access control policy for a resource.
- `identitytoolkit.projects.tenants.testIamPermissions` — `POST /v2/{resource}:testIamPermissions`: Returns the caller's permissions on a resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-identitytoolkit-v2-openapi/`.
