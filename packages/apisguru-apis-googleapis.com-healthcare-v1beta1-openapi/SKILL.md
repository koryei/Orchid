---
name: apisguru-apis-googleapis-com-healthcare-v1beta1-openapi
description: Call the Cloud Healthcare API API (version v1beta1, 83 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-healthcare-v1beta1-openapi. Use when a task mentions Cloud Healthcare API or operations such as healthcare.projects.locations.datasets.consentStores.checkDataAccess, healthcare.projects.locations.datasets.consentStores.evaluateUserConsents, healthcare.projects.locations.datasets.consentStores.queryAccessibleData.
---

# Cloud Healthcare API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Healthcare API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-healthcare-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-healthcare-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://healthcare.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 83 shown)

- `healthcare.projects.locations.datasets.consentStores.checkDataAccess` — `POST /v1beta1/{consentStore}:checkDataAccess`: Checks if a particular dataid of a User data mapping in the specified consent store is consented…
- `healthcare.projects.locations.datasets.consentStores.evaluateUserConsents` — `POST /v1beta1/{consentStore}:evaluateUserConsents`: Evaluates the user's Consents for all matching User data mappings.
- `healthcare.projects.locations.datasets.consentStores.queryAccessibleData` — `POST /v1beta1/{consentStore}:queryAccessibleData`: Queries all dataids that are consented for a specified use in the given consent store and writes…
- `healthcare.projects.locations.datasets.operations.get` — `GET /v1beta1/{name}`: Gets the latest state of a long-running operation.
- `healthcare.projects.locations.datasets.fhirStores.fhir.update` — `PUT /v1beta1/{name}`: Updates the entire contents of a resource.
- `healthcare.projects.locations.datasets.hl7V2Stores.messages.delete` — `DELETE /v1beta1/{name}`: Deletes an HL7v2 message.
- `healthcare.projects.locations.datasets.hl7V2Stores.messages.patch` — `PATCH /v1beta1/{name}`: Update the message.
- `healthcare.projects.locations.datasets.fhirStores.fhir.Patient-consent-enforcement-status` — `GET /v1beta1/{name}/$consent-enforcement-status`: Returns the consent enforcement status of all consent resources for a patient.
- `healthcare.projects.locations.datasets.fhirStores.fhir.Patient-everything` — `GET /v1beta1/{name}/$everything`: Retrieves a Patient resource and resources related to that patient.
- `healthcare.projects.locations.datasets.fhirStores.fhir.Resource-purge` — `DELETE /v1beta1/{name}/$purge`: Deletes all the historical versions of a resource (excluding the current version) from the FHIR…
- `healthcare.projects.locations.datasets.fhirStores.fhir.ConceptMap-translate` — `GET /v1beta1/{name}/$translate`: Translates a code from one value set to another using a concept map.
- `healthcare.projects.locations.datasets.fhirStores.fhir.history` — `GET /v1beta1/{name}/_history`: Lists all the versions of a resource (including the current version and deleted versions) from the…
- `healthcare.projects.locations.datasets.fhirStores.fhir.capabilities` — `GET /v1beta1/{name}/fhir/metadata`: Gets the FHIR capability statement…
- `healthcare.projects.locations.list` — `GET /v1beta1/{name}/locations`: Lists information about the supported locations for this service.
- `healthcare.projects.locations.datasets.operations.list` — `GET /v1beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `healthcare.projects.locations.datasets.consentStores.consents.activate` — `POST /v1beta1/{name}:activate`: Activates the latest revision of the specified Consent by committing a new revision with state…
- `healthcare.projects.locations.datasets.fhirStores.applyAdminConsents` — `POST /v1beta1/{name}:applyAdminConsents`: Applies the admin Consent resources for the FHIR store and reindexes the underlying resources in…
- `healthcare.projects.locations.datasets.fhirStores.applyConsents` — `POST /v1beta1/{name}:applyConsents`: Apply the Consent resources for the FHIR store and reindex the underlying resources in the FHIR…
- `healthcare.projects.locations.datasets.consentStores.userDataMappings.archive` — `POST /v1beta1/{name}:archive`: Archives the specified User data mapping.
- `healthcare.projects.locations.datasets.operations.cancel` — `POST /v1beta1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `healthcare.projects.locations.datasets.fhirStores.configureSearch` — `POST /v1beta1/{name}:configureSearch`: Configure the search parameters for the FHIR store and reindex resources in the FHIR store…
- `healthcare.projects.locations.datasets.consentStores.consents.deleteRevision` — `DELETE /v1beta1/{name}:deleteRevision`: Deletes the specified revision of a Consent.
- `healthcare.projects.locations.datasets.annotationStores.evaluate` — `POST /v1beta1/{name}:evaluate`: Evaluate an Annotation store against a ground truth Annotation store.
- `healthcare.projects.locations.datasets.fhirStores.explainDataAccess` — `GET /v1beta1/{name}:explainDataAccess`: Explains all the permitted/denied actor, purpose and environment for a given resource.
- `healthcare.projects.locations.datasets.hl7V2Stores.export` — `POST /v1beta1/{name}:export`: Exports the messages to a destination.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-healthcare-v1beta1-openapi/`.
