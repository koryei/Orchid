---
name: apisguru-apis-github-com-api-github-com-2022-11-28-1-1-4-openapi
description: Call the GitHub v3 REST API API (version 1.1.4, 845 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-github.com-api.github.com.2022-11-28-1.1.4-openapi. Use when a task mentions GitHub v3 REST API or operations such as meta/root, apps/get-authenticated, apps/create-from-manifest.
---

# GitHub v3 REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GitHub v3 REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-github.com-api.github.com.2022-11-28-1.1.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-github.com-api.github.com.2022-11-28-1.1.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://github.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 845 shown)

- `meta/root` — `GET /`: GitHub API Root
- `apps/get-authenticated` — `GET /app`: Get the authenticated app
- `apps/create-from-manifest` — `POST /app-manifests/{code}/conversions`: Create a GitHub App from a manifest
- `apps/get-webhook-config-for-app` — `GET /app/hook/config`: Get a webhook configuration for an app
- `apps/update-webhook-config-for-app` — `PATCH /app/hook/config`: Update a webhook configuration for an app
- `apps/list-webhook-deliveries` — `GET /app/hook/deliveries`: List deliveries for an app webhook
- `apps/get-webhook-delivery` — `GET /app/hook/deliveries/{delivery_id}`: Get a delivery for an app webhook
- `apps/redeliver-webhook-delivery` — `POST /app/hook/deliveries/{delivery_id}/attempts`: Redeliver a delivery for an app webhook
- `apps/list-installations` — `GET /app/installations`: List installations for the authenticated app
- `apps/get-installation` — `GET /app/installations/{installation_id}`: Get an installation for the authenticated app
- `apps/delete-installation` — `DELETE /app/installations/{installation_id}`: Delete an installation for the authenticated app
- `apps/create-installation-access-token` — `POST /app/installations/{installation_id}/access_tokens`: Create an installation access token for an app
- `apps/suspend-installation` — `PUT /app/installations/{installation_id}/suspended`: Suspend an app installation
- `apps/unsuspend-installation` — `DELETE /app/installations/{installation_id}/suspended`: Unsuspend an app installation
- `apps/delete-authorization` — `DELETE /applications/{client_id}/grant`: Delete an app authorization
- `apps/check-token` — `POST /applications/{client_id}/token`: Check a token
- `apps/delete-token` — `DELETE /applications/{client_id}/token`: Delete an app token
- `apps/reset-token` — `PATCH /applications/{client_id}/token`: Reset a token
- `apps/scope-token` — `POST /applications/{client_id}/token/scoped`: Create a scoped access token
- `apps/get-by-slug` — `GET /apps/{app_slug}`: Get an app
- `codes-of-conduct/get-all-codes-of-conduct` — `GET /codes_of_conduct`: Get all codes of conduct
- `codes-of-conduct/get-conduct-code` — `GET /codes_of_conduct/{key}`: Get a code of conduct
- `emojis/get` — `GET /emojis`: Get emojis
- `dependabot/list-alerts-for-enterprise` — `GET /enterprises/{enterprise}/dependabot/alerts`: List Dependabot alerts for an enterprise
- `secret-scanning/list-alerts-for-enterprise` — `GET /enterprises/{enterprise}/secret-scanning/alerts`: List secret scanning alerts for an enterprise

## Verify

Run `bun test` inside `packages/apisguru-apis-github.com-api.github.com.2022-11-28-1.1.4-openapi/`.
