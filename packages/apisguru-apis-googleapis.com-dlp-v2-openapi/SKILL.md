---
name: apisguru-apis-googleapis-com-dlp-v2-openapi
description: Call the Sensitive Data Protection (DLP) API (version v2, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-dlp-v2-openapi. Use when a task mentions Sensitive Data Protection (DLP) or operations such as dlp.infoTypes.list, dlp.projects.storedInfoTypes.get, dlp.projects.storedInfoTypes.delete.
---

# Sensitive Data Protection (DLP)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Sensitive Data Protection (DLP) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-dlp-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-dlp-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dlp.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 28 shown)

- `dlp.infoTypes.list` — `GET /v2/infoTypes`: Returns a list of the sensitive information types that DLP API supports.
- `dlp.projects.storedInfoTypes.get` — `GET /v2/{name}`: Gets a stored infoType.
- `dlp.projects.storedInfoTypes.delete` — `DELETE /v2/{name}`: Deletes a stored infoType.
- `dlp.projects.storedInfoTypes.patch` — `PATCH /v2/{name}`: Updates the stored infoType by creating a new version.
- `dlp.projects.locations.jobTriggers.activate` — `POST /v2/{name}:activate`: Activate a job trigger.
- `dlp.projects.locations.dlpJobs.cancel` — `POST /v2/{name}:cancel`: Starts asynchronous cancellation on a long-running DlpJob.
- `dlp.projects.locations.dlpJobs.finish` — `POST /v2/{name}:finish`: Finish a running hybrid DlpJob.
- `dlp.projects.locations.jobTriggers.hybridInspect` — `POST /v2/{name}:hybridInspect`: Inspect hybrid content and store findings to a trigger.
- `dlp.projects.locations.columnDataProfiles.list` — `GET /v2/{parent}/columnDataProfiles`: Lists data profiles for an organization.
- `dlp.projects.locations.content.deidentify` — `POST /v2/{parent}/content:deidentify`: De-identifies potentially sensitive info from a ContentItem.
- `dlp.projects.locations.content.inspect` — `POST /v2/{parent}/content:inspect`: Finds potentially sensitive info in content.
- `dlp.projects.locations.content.reidentify` — `POST /v2/{parent}/content:reidentify`: Re-identifies content that has been de-identified.
- `dlp.projects.locations.deidentifyTemplates.list` — `GET /v2/{parent}/deidentifyTemplates`: Lists DeidentifyTemplates.
- `dlp.projects.locations.deidentifyTemplates.create` — `POST /v2/{parent}/deidentifyTemplates`: Creates a DeidentifyTemplate for reusing frequently used configuration for de-identifying content…
- `dlp.projects.locations.discoveryConfigs.list` — `GET /v2/{parent}/discoveryConfigs`: Lists discovery configurations.
- `dlp.projects.locations.discoveryConfigs.create` — `POST /v2/{parent}/discoveryConfigs`: Creates a config for discovery to scan and profile storage.
- `dlp.projects.locations.dlpJobs.list` — `GET /v2/{parent}/dlpJobs`: Lists DlpJobs that match the specified filter in the request.
- `dlp.projects.locations.dlpJobs.create` — `POST /v2/{parent}/dlpJobs`: Creates a new job to inspect storage or calculate risk metrics.
- `dlp.projects.locations.image.redact` — `POST /v2/{parent}/image:redact`: Redacts potentially sensitive info from an image.
- `dlp.locations.infoTypes.list` — `GET /v2/{parent}/infoTypes`: Returns a list of the sensitive information types that DLP API supports.
- `dlp.projects.locations.inspectTemplates.list` — `GET /v2/{parent}/inspectTemplates`: Lists InspectTemplates.
- `dlp.projects.locations.inspectTemplates.create` — `POST /v2/{parent}/inspectTemplates`: Creates an InspectTemplate for reusing frequently used configuration for inspecting content…
- `dlp.projects.locations.jobTriggers.list` — `GET /v2/{parent}/jobTriggers`: Lists job triggers.
- `dlp.projects.locations.jobTriggers.create` — `POST /v2/{parent}/jobTriggers`: Creates a job trigger to run DLP actions such as scanning storage for sensitive information on a…
- `dlp.projects.locations.projectDataProfiles.list` — `GET /v2/{parent}/projectDataProfiles`: Lists data profiles for an organization.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-dlp-v2-openapi/`.
