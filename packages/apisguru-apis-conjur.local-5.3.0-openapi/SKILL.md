---
name: apisguru-apis-conjur-local-5-3-0-openapi
description: Call the Conjur API (version 5.3.0, 41 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-conjur.local-5.3.0-openapi. Use when a task mentions Conjur or operations such as getAuthenticators, getAccessTokenViaAzure, getAccessTokenViaGCP.
---

# Conjur

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Conjur API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-conjur.local-5.3.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-conjur.local-5.3.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://conjur.local`.
4. Authentication: HTTP Basic (`basicAuth`), API key (`conjurAuth`), HTTP Mutual (`conjurKubernetesMutualTls`).

## Operations (25 of 41 shown)

- `getAuthenticators` — `GET /authenticators`: Details about which authenticators are on the Conjur Server
- `getAccessTokenViaAzure` — `POST /authn-azure/{service_id}/{account}/{login}/authenticate`: Gets a short-lived access token for applications running in Azure.
- `getAccessTokenViaGCP` — `POST /authn-gcp/{account}/authenticate`: Gets a short-lived access token for applications running in Google Cloud Platform.
- `getGCPAuthenticatorStatus` — `GET /authn-gcp/{account}/status`: Details whether an authentication service has been configured properly
- `getAccessTokenViaAWS` — `POST /authn-iam/{service_id}/{account}/{login}/authenticate`: Get a short-lived access token for applications running in AWS.
- `getAccessTokenViaJWT` — `POST /authn-jwt/{service_id}/{account}/authenticate`: Gets a short-lived access token for applications using JSON Web Token (JWT) to access the Conjur…
- `getAccessTokenViaJWTWithId` — `POST /authn-jwt/{service_id}/{account}/{id}/authenticate`: Gets a short-lived access token for applications using JSON Web Token (JWT) to access the Conjur…
- `k8sInjectClientCert` — `POST /authn-k8s/{service_id}/inject_client_cert`: For applications running in Kubernetes; sends Conjur a certificate signing request (CSR) and…
- `getAccessTokenViaKubernetes` — `POST /authn-k8s/{service_id}/{account}/{login}/authenticate`: Gets a short-lived access token for applications running in Kubernetes.
- `getAPIKeyViaLDAP` — `GET /authn-ldap/{service_id}/{account}/login`: Gets the Conjur API key of a user given the LDAP username and password via HTTP Basic…
- `getAccessTokenViaLDAP` — `POST /authn-ldap/{service_id}/{account}/{login}/authenticate`: Gets a short-lived access token for users and hosts using their LDAP identity to access the Conjur…
- `getAccessTokenViaOIDC` — `POST /authn-oidc/{service_id}/{account}/authenticate`: Gets a short-lived access token for applications using OpenID Connect (OIDC) to access the Conjur…
- `rotateApiKey` — `PUT /authn/{account}/api_key`: Rotates a role's API key.
- `getAPIKey` — `GET /authn/{account}/login`: Gets the API key of a user given the username and password via HTTP Basic Authentication.
- `changePassword` — `PUT /authn/{account}/password`: Changes a user’s password.
- `getAccessToken` — `POST /authn/{account}/{login}/authenticate`: Gets a short-lived access token, which is required in the header of most subsequent API requests.
- `sign` — `POST /ca/{account}/{service_id}/sign`: Gets a signed certificate from the configured Certificate Authority service.
- `health` — `GET /health`: Health info about conjur
- `createHost` — `POST /host_factories/hosts`: Creates a Host using the Host Factory.
- `createToken` — `POST /host_factory_tokens`: Creates one or more host identity tokens.
- `revokeToken` — `DELETE /host_factory_tokens/{token}`: Revokes a token, immediately disabling it.
- `info` — `GET /info`: Basic information about the Conjur Enterprise server
- `replacePolicy` — `PUT /policies/{account}/policy/{identifier}`: Loads or replaces a Conjur policy document.
- `loadPolicy` — `POST /policies/{account}/policy/{identifier}`: Adds data to the existing Conjur policy.
- `updatePolicy` — `PATCH /policies/{account}/policy/{identifier}`: Modifies an existing Conjur policy.

## Verify

Run `bun test` inside `packages/apisguru-apis-conjur.local-5.3.0-openapi/`.
