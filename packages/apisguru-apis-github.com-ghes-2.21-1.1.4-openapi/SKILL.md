---
name: apisguru-apis-github-com-ghes-2-21-1-1-4-openapi
description: Call the GitHub v3 REST API API (version 1.1.4, 558 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-github.com-ghes-2.21-1.1.4-openapi. Use when a task mentions GitHub v3 REST API or operations such as meta/root, enterprise-admin/list-global-webhooks, enterprise-admin/create-global-webhook.
---

# GitHub v3 REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GitHub v3 REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-github.com-ghes-2.21-1.1.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-github.com-ghes-2.21-1.1.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{protocol}://{hostname}/api/v3`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 558 shown)

- `meta/root` — `GET /`: GitHub API Root
- `enterprise-admin/list-global-webhooks` — `GET /admin/hooks`: List global webhooks
- `enterprise-admin/create-global-webhook` — `POST /admin/hooks`: Create a global webhook
- `enterprise-admin/get-global-webhook` — `GET /admin/hooks/{hook_id}`: Get a global webhook
- `enterprise-admin/delete-global-webhook` — `DELETE /admin/hooks/{hook_id}`: Delete a global webhook
- `enterprise-admin/update-global-webhook` — `PATCH /admin/hooks/{hook_id}`: Update a global webhook
- `enterprise-admin/ping-global-webhook` — `POST /admin/hooks/{hook_id}/pings`: Ping a global webhook
- `enterprise-admin/list-public-keys` — `GET /admin/keys`: List public keys
- `enterprise-admin/delete-public-key` — `DELETE /admin/keys/{key_ids}`: Delete a public key
- `enterprise-admin/update-ldap-mapping-for-team` — `PATCH /admin/ldap/teams/{team_id}/mapping`: Update LDAP mapping for a team
- `enterprise-admin/sync-ldap-mapping-for-team` — `POST /admin/ldap/teams/{team_id}/sync`: Sync LDAP mapping for a team
- `enterprise-admin/update-ldap-mapping-for-user` — `PATCH /admin/ldap/users/{username}/mapping`: Update LDAP mapping for a user
- `enterprise-admin/sync-ldap-mapping-for-user` — `POST /admin/ldap/users/{username}/sync`: Sync LDAP mapping for a user
- `enterprise-admin/create-org` — `POST /admin/organizations`: Create an organization
- `enterprise-admin/update-org-name` — `PATCH /admin/organizations/{org}`: Update an organization name
- `enterprise-admin/list-pre-receive-environments` — `GET /admin/pre-receive-environments`: List pre-receive environments
- `enterprise-admin/create-pre-receive-environment` — `POST /admin/pre-receive-environments`: Create a pre-receive environment
- `enterprise-admin/get-pre-receive-environment` — `GET /admin/pre-receive-environments/{pre_receive_environment_id}`: Get a pre-receive environment
- `enterprise-admin/delete-pre-receive-environment` — `DELETE /admin/pre-receive-environments/{pre_receive_environment_id}`: Delete a pre-receive environment
- `enterprise-admin/update-pre-receive-environment` — `PATCH /admin/pre-receive-environments/{pre_receive_environment_id}`: Update a pre-receive environment
- `enterprise-admin/start-pre-receive-environment-download` — `POST /admin/pre-receive-environments/{pre_receive_environment_id}/downloads`: Start a pre-receive environment download
- `enterprise-admin/get-download-status-for-pre-receive-environment` — `GET /admin/pre-receive-environments/{pre_receive_environment_id}/downloads/latest`: Get the download status for a pre-receive environment
- `enterprise-admin/list-pre-receive-hooks` — `GET /admin/pre-receive-hooks`: List pre-receive hooks
- `enterprise-admin/create-pre-receive-hook` — `POST /admin/pre-receive-hooks`: Create a pre-receive hook
- `enterprise-admin/get-pre-receive-hook` — `GET /admin/pre-receive-hooks/{pre_receive_hook_id}`: Get a pre-receive hook

## Verify

Run `bun test` inside `packages/apisguru-apis-github.com-ghes-2.21-1.1.4-openapi/`.
