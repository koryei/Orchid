---
name: apisguru-apis-climate-com-4-0-11-openapi
description: Call the Climate FieldView Platform APIs API (version 4.0.11, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-climate.com-4.0.11-openapi. Use when a task mentions Climate FieldView Platform APIs or operations such as uploadBoundary, fetchBoundaries, fetchBoundaryById.
---

# Climate FieldView Platform APIs

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Climate FieldView Platform APIs API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-climate.com-4.0.11-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-climate.com-4.0.11-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://platform.climate.com/`.
4. Authentication: API key (`apikey`), OAuth 2.0 (`oauth2authorizationcode`).

## Operations (25 of 26 shown)

- `uploadBoundary` — `POST /v4/boundaries`: Upload a boundary
- `fetchBoundaries` — `POST /v4/boundaries/query`: Retrieve Boundaries in batch
- `fetchBoundaryById` — `GET /v4/boundaries/{boundaryId}`: Retrieve a Boundary by ID
- `postExport` — `POST /v4/exports`: Initiate a new export request.
- `fetchExportContentsById` — `GET /v4/exports/{exportId}/contents`: Retrieve the binary contents of a processed export request.
- `fetchExportStatusById` — `GET /v4/exports/{exportId}/status`: Retrieve the status of an Export.
- `fetchFarmOrganizationByTypeAndId` — `GET /v4/farmOrganizations/{farmOrganizationType}/{farmOrganizationId}`: Retrieve a specific farm organization by organization type and ID
- `fetchFields` — `GET /v4/fields`: Retrieve list of Fields
- `fetchAllFields` — `GET /v4/fields/all`: Retrieve list of all Fields the user has access to.
- `fetchFieldById` — `GET /v4/fields/{fieldId}`: Retrieve a specific Field by ID
- `GET /v4/layers/asApplied`: Retrieve a list of application activities
- `GET /v4/layers/asApplied/{activityId}/contents`: Retrieve the raw application activity
- `GET /v4/layers/asHarvested`: Retrieve a list of harvest activities
- `GET /v4/layers/asHarvested/{activityId}/contents`: Retrieve the raw harvest activity
- `GET /v4/layers/asPlanted`: Retrieve a list of planting activities
- `GET /v4/layers/asPlanted/{activityId}/contents`: Retrieve the raw planting activity
- `GET /v4/layers/scoutingObservations`: Retrieve a list of scouting observations
- `GET /v4/layers/scoutingObservations/{scoutingObservationId}`: Retrieve individual scouting observation
- `GET /v4/layers/scoutingObservations/{scoutingObservationId}/attachments`: Retrieve attachments associated with a given scouting observation.
- `GET /v4/layers/scoutingObservations/{scoutingObservationId}/attachments/{attachmentId}/contents`: Retrieve the binary contents of a scouting observation’s attachment.
- `fetchOperations` — `GET /v4/operations/all`: Retrieve the operations accessible to a a given user.
- `getResourceOwner` — `GET /v4/resourceOwners/{resourceOwnerId}`: Retrieve a resource owner by ID
- `postUpload` — `POST /v4/uploads`: Initiate a new upload
- `fetchUploadStatuses` — `POST /v4/uploads/status/query`: Retrieve Upload statuses in batch
- `chunkedUpload` — `PUT /v4/uploads/{uploadId}`: Chunked upload of data

## Verify

Run `bun test` inside `packages/apisguru-apis-climate.com-4.0.11-openapi/`.
