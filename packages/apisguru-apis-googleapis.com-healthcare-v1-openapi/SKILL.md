---
name: apisguru-apis-googleapis-com-healthcare-v1-openapi
description: Call the Cloud Healthcare API API (version v1, 66 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-healthcare-v1-openapi. Use when a task mentions Cloud Healthcare API or operations such as healthcare.projects.locations.datasets.consentStores.checkDataAccess, healthcare.projects.locations.datasets.consentStores.evaluateUserConsents, healthcare.projects.locations.datasets.consentStores.queryAccessibleData.
---

# Cloud Healthcare API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Healthcare API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-healthcare-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-healthcare-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://healthcare.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 66 shown)

- `healthcare.projects.locations.datasets.consentStores.checkDataAccess` — `POST /v1/{consentStore}:checkDataAccess`: Checks if a particular dataid of a User data mapping in the specified consent store is consented…
- `healthcare.projects.locations.datasets.consentStores.evaluateUserConsents` — `POST /v1/{consentStore}:evaluateUserConsents`: Evaluates the user's Consents for all matching User data mappings.
- `healthcare.projects.locations.datasets.consentStores.queryAccessibleData` — `POST /v1/{consentStore}:queryAccessibleData`: Queries all dataids that are consented for a specified use in the given consent store and writes…
- `healthcare.projects.locations.datasets.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `healthcare.projects.locations.datasets.fhirStores.fhir.update` — `PUT /v1/{name}`: Updates the entire contents of a resource.
- `healthcare.projects.locations.datasets.hl7V2Stores.messages.delete` — `DELETE /v1/{name}`: Deletes an HL7v2 message.
- `healthcare.projects.locations.datasets.hl7V2Stores.messages.patch` — `PATCH /v1/{name}`: Update the message.
- `healthcare.projects.locations.datasets.fhirStores.fhir.Patient-everything` — `GET /v1/{name}/$everything`: Retrieves a Patient resource and resources related to that patient.
- `healthcare.projects.locations.datasets.fhirStores.fhir.Resource-purge` — `DELETE /v1/{name}/$purge`: Deletes all the historical versions of a resource (excluding the current version) from the FHIR…
- `healthcare.projects.locations.datasets.fhirStores.fhir.history` — `GET /v1/{name}/_history`: Lists all the versions of a resource (including the current version and deleted versions) from the…
- `healthcare.projects.locations.datasets.fhirStores.fhir.capabilities` — `GET /v1/{name}/fhir/metadata`: Gets the FHIR capability statement…
- `healthcare.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `healthcare.projects.locations.datasets.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `healthcare.projects.locations.datasets.consentStores.consents.activate` — `POST /v1/{name}:activate`: Activates the latest revision of the specified Consent by committing a new revision with state…
- `healthcare.projects.locations.datasets.consentStores.userDataMappings.archive` — `POST /v1/{name}:archive`: Archives the specified User data mapping.
- `healthcare.projects.locations.datasets.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `healthcare.projects.locations.datasets.consentStores.consents.deleteRevision` — `DELETE /v1/{name}:deleteRevision`: Deletes the specified revision of a Consent.
- `healthcare.projects.locations.datasets.hl7V2Stores.export` — `POST /v1/{name}:export`: Exports the messages to a destination.
- `healthcare.projects.locations.datasets.dicomStores.getDICOMStoreMetrics` — `GET /v1/{name}:getDICOMStoreMetrics`: Gets metrics associated with the DICOM store.
- `healthcare.projects.locations.datasets.fhirStores.getFHIRStoreMetrics` — `GET /v1/{name}:getFHIRStoreMetrics`: Gets metrics associated with the FHIR store.
- `healthcare.projects.locations.datasets.hl7V2Stores.getHL7v2StoreMetrics` — `GET /v1/{name}:getHL7v2StoreMetrics`: Gets metrics associated with the HL7v2 store.
- `healthcare.projects.locations.datasets.hl7V2Stores.import` — `POST /v1/{name}:import`: Import messages to the HL7v2 store by loading data from the specified sources.
- `healthcare.projects.locations.datasets.consentStores.consents.listRevisions` — `GET /v1/{name}:listRevisions`: Lists the revisions of the specified Consent in reverse chronological order.
- `healthcare.projects.locations.datasets.consentStores.consents.reject` — `POST /v1/{name}:reject`: Rejects the latest revision of the specified Consent by committing a new revision with state…
- `healthcare.projects.locations.datasets.consentStores.consents.revoke` — `POST /v1/{name}:revoke`: Revokes the latest revision of the specified Consent by committing a new revision with state…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-healthcare-v1-openapi/`.
