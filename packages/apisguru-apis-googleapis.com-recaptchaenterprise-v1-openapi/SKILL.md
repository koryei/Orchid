---
name: apisguru-apis-googleapis-com-recaptchaenterprise-v1-openapi
description: Call the reCAPTCHA Enterprise API API (version v1, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-recaptchaenterprise-v1-openapi. Use when a task mentions reCAPTCHA Enterprise API or operations such as recaptchaenterprise.projects.keys.retrieveLegacySecretKey, recaptchaenterprise.projects.keys.getMetrics, recaptchaenterprise.projects.keys.delete.
---

# reCAPTCHA Enterprise API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the reCAPTCHA Enterprise API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-recaptchaenterprise-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-recaptchaenterprise-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://recaptchaenterprise.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (15)

- `recaptchaenterprise.projects.keys.retrieveLegacySecretKey` — `GET /v1/{key}:retrieveLegacySecretKey`: Returns the secret key related to the specified public key.
- `recaptchaenterprise.projects.keys.getMetrics` — `GET /v1/{name}`: Get some aggregated metrics for a Key.
- `recaptchaenterprise.projects.keys.delete` — `DELETE /v1/{name}`: Deletes the specified key.
- `recaptchaenterprise.projects.keys.patch` — `PATCH /v1/{name}`: Updates the specified key.
- `recaptchaenterprise.projects.assessments.annotate` — `POST /v1/{name}:annotate`: Annotates a previously created Assessment to provide additional information on whether the event…
- `recaptchaenterprise.projects.keys.migrate` — `POST /v1/{name}:migrate`: Migrates an existing key from reCAPTCHA to reCAPTCHA Enterprise.
- `recaptchaenterprise.projects.assessments.create` — `POST /v1/{parent}/assessments`: Creates an Assessment of the likelihood an event is legitimate.
- `recaptchaenterprise.projects.firewallpolicies.list` — `GET /v1/{parent}/firewallpolicies`: Returns the list of all firewall policies that belong to a project.
- `recaptchaenterprise.projects.firewallpolicies.create` — `POST /v1/{parent}/firewallpolicies`: Creates a new FirewallPolicy, specifying conditions at which reCAPTCHA Enterprise actions can be…
- `recaptchaenterprise.projects.firewallpolicies.reorder` — `POST /v1/{parent}/firewallpolicies:reorder`: Reorders all firewall policies.
- `recaptchaenterprise.projects.keys.list` — `GET /v1/{parent}/keys`: Returns the list of all keys that belong to a project.
- `recaptchaenterprise.projects.keys.create` — `POST /v1/{parent}/keys`: Creates a new reCAPTCHA Enterprise key.
- `recaptchaenterprise.projects.relatedaccountgroups.memberships.list` — `GET /v1/{parent}/memberships`: Get memberships in a group of related accounts.
- `recaptchaenterprise.projects.relatedaccountgroups.list` — `GET /v1/{parent}/relatedaccountgroups`: List groups of related accounts.
- `recaptchaenterprise.projects.relatedaccountgroupmemberships.search` — `POST /v1/{project}/relatedaccountgroupmemberships:search`: Search group memberships related to a given account.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-recaptchaenterprise-v1-openapi/`.
