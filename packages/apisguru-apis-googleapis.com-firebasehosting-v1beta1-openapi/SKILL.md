---
name: apisguru-apis-googleapis-com-firebasehosting-v1beta1-openapi
description: Call the Firebase Hosting API API (version v1beta1, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-firebasehosting-v1beta1-openapi. Use when a task mentions Firebase Hosting API or operations such as firebasehosting.sites.versions.get, firebasehosting.sites.domains.update, firebasehosting.sites.versions.delete.
---

# Firebase Hosting API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Firebase Hosting API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-firebasehosting-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-firebasehosting-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://firebasehosting.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (21)

- `firebasehosting.sites.versions.get` — `GET /v1beta1/{name}`: Get the specified version that has been created for the specified site.
- `firebasehosting.sites.domains.update` — `PUT /v1beta1/{name}`: Updates the specified domain mapping, creating the mapping as if it does not exist.
- `firebasehosting.sites.versions.delete` — `DELETE /v1beta1/{name}`: Deletes the specified version.
- `firebasehosting.sites.versions.patch` — `PATCH /v1beta1/{name}`: Updates the specified metadata for the specified version.
- `firebasehosting.projects.sites.customDomains.operations.list` — `GET /v1beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `firebasehosting.projects.sites.customDomains.undelete` — `POST /v1beta1/{name}:undelete`: Undeletes the specified CustomDomain if it has been soft-deleted.
- `firebasehosting.sites.channels.list` — `GET /v1beta1/{parent}/channels`: Lists the channels for the specified site.
- `firebasehosting.sites.channels.create` — `POST /v1beta1/{parent}/channels`: Creates a new channel in the specified site.
- `firebasehosting.projects.sites.customDomains.list` — `GET /v1beta1/{parent}/customDomains`: Lists each CustomDomain associated with the specified parent Hosting site.
- `firebasehosting.projects.sites.customDomains.create` — `POST /v1beta1/{parent}/customDomains`: Creates a CustomDomain.
- `firebasehosting.sites.domains.list` — `GET /v1beta1/{parent}/domains`: Lists the domains for the specified site.
- `firebasehosting.sites.domains.create` — `POST /v1beta1/{parent}/domains`: Creates a domain mapping on the specified site.
- `firebasehosting.sites.versions.files.list` — `GET /v1beta1/{parent}/files`: Lists the remaining files to be uploaded for the specified version.
- `firebasehosting.sites.releases.list` — `GET /v1beta1/{parent}/releases`: Lists the releases that have been created for the specified site or channel.
- `firebasehosting.sites.releases.create` — `POST /v1beta1/{parent}/releases`: Creates a new release, which makes the content of the specified version actively display on the…
- `firebasehosting.projects.sites.list` — `GET /v1beta1/{parent}/sites`: Lists each Hosting Site associated with the specified parent Firebase project.
- `firebasehosting.projects.sites.create` — `POST /v1beta1/{parent}/sites`: Creates a new Hosting Site in the specified parent Firebase project.
- `firebasehosting.sites.versions.list` — `GET /v1beta1/{parent}/versions`: Lists the versions that have been created for the specified site.
- `firebasehosting.sites.versions.create` — `POST /v1beta1/{parent}/versions`: Creates a new version for the specified site.
- `firebasehosting.sites.versions.clone` — `POST /v1beta1/{parent}/versions:clone`: Creates a new version on the specified target site using the content of the specified version.
- `firebasehosting.sites.versions.populateFiles` — `POST /v1beta1/{parent}:populateFiles`: Adds content files to the specified version.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-firebasehosting-v1beta1-openapi/`.
