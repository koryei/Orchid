---
name: apisguru-apis-googleapis-com-firebase-v1beta1-openapi
description: Call the Firebase Management API API (version v1beta1, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-firebase-v1beta1-openapi. Use when a task mentions Firebase Management API or operations such as firebase.availableProjects.list, firebase.projects.list, firebase.projects.webApps.getConfig.
---

# Firebase Management API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Firebase Management API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-firebase-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-firebase-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://firebase.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (21)

- `firebase.availableProjects.list` — `GET /v1beta1/availableProjects`: Lists each Google Cloud Platform (GCP) Project…
- `firebase.projects.list` — `GET /v1beta1/projects`: Lists each FirebaseProject accessible to the caller.
- `firebase.projects.webApps.getConfig` — `GET /v1beta1/{name}`: Gets the configuration artifact associated with the specified WebApp.
- `firebase.projects.androidApps.sha.delete` — `DELETE /v1beta1/{name}`: Removes a ShaCertificate from the specified AndroidApp.
- `firebase.projects.webApps.patch` — `PATCH /v1beta1/{name}`: Updates the attributes of the specified WebApp.
- `firebase.projects.webApps.remove` — `POST /v1beta1/{name}:remove`: Removes the specified WebApp from the FirebaseProject.
- `firebase.projects.webApps.undelete` — `POST /v1beta1/{name}:undelete`: Restores the specified WebApp to the FirebaseProject.
- `firebase.projects.androidApps.list` — `GET /v1beta1/{parent}/androidApps`: Lists each AndroidApp associated with the specified FirebaseProject.
- `firebase.projects.androidApps.create` — `POST /v1beta1/{parent}/androidApps`: Requests the creation of a new AndroidApp in the specified FirebaseProject.
- `firebase.projects.availableLocations.list` — `GET /v1beta1/{parent}/availableLocations`: DEPRECATED.
- `firebase.projects.defaultLocation.finalize` — `POST /v1beta1/{parent}/defaultLocation:finalize`: DEPRECATED.
- `firebase.projects.iosApps.list` — `GET /v1beta1/{parent}/iosApps`: Lists each IosApp associated with the specified FirebaseProject.
- `firebase.projects.iosApps.create` — `POST /v1beta1/{parent}/iosApps`: Requests the creation of a new IosApp in the specified FirebaseProject.
- `firebase.projects.androidApps.sha.list` — `GET /v1beta1/{parent}/sha`: Lists the SHA-1 and SHA-256 certificates for the specified AndroidApp.
- `firebase.projects.androidApps.sha.create` — `POST /v1beta1/{parent}/sha`: Adds a ShaCertificate to the specified AndroidApp.
- `firebase.projects.webApps.list` — `GET /v1beta1/{parent}/webApps`: Lists each WebApp associated with the specified FirebaseProject.
- `firebase.projects.webApps.create` — `POST /v1beta1/{parent}/webApps`: Requests the creation of a new WebApp in the specified FirebaseProject.
- `firebase.projects.addGoogleAnalytics` — `POST /v1beta1/{parent}:addGoogleAnalytics`: Links the specified FirebaseProject with an existing Google Analytics…
- `firebase.projects.removeAnalytics` — `POST /v1beta1/{parent}:removeAnalytics`: Unlinks the specified FirebaseProject from its Google Analytics account.
- `firebase.projects.searchApps` — `GET /v1beta1/{parent}:searchApps`: Lists all available Apps for the specified FirebaseProject.
- `firebase.projects.addFirebase` — `POST /v1beta1/{project}:addFirebase`: Adds Firebase resources to the specified existing Google Cloud Platform (GCP) Project…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-firebase-v1beta1-openapi/`.
