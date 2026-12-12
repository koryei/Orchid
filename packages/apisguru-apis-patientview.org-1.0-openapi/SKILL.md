---
name: apisguru-apis-patientview-org-1-0-openapi
description: Call the PatientView API (version 1.0, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-patientview.org-1.0-openapi. Use when a task mentions PatientView or operations such as logIn, logOut, getBasicUserInformation.
---

# PatientView

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PatientView API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-patientview.org-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-patientview.org-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.patientview.org/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (15)

- `logIn` — `POST /auth/login`: Log In
- `logOut` — `DELETE /auth/logout/{token}`: Log Out
- `getBasicUserInformation` — `GET /auth/{token}/basicuserinformation`: Get Basic User Information
- `getBasicPatientDetails` — `GET /patient/{userId}/basic`: Get Basic Patient Information
- `getPatientManagementDiagnoses` — `GET /patientmanagement/diagnoses`: getPatientManagementDiagnoses
- `getPatientManagementLookupTypes` — `GET /patientmanagement/lookuptypes`: getPatientManagementLookupTypes
- `validatePatientManagement` — `POST /patientmanagement/validate`: validatePatientManagement
- `getPatientManagement` — `GET /patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}`: getPatientManagement
- `savePatientManagement` — `POST /patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}`: savePatientManagement
- `savePatientManagementSurgeries` — `POST /patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}/surgeries`: savePatientManagementSurgeries
- `getAvailableObservationHeadings` — `GET /user/{userId}/availableobservationheadings`: Get Available Observations Types For a User
- `getObservationsByCodes` — `GET /user/{userId}/observations`: Get Observations of Multiple Types For a User
- `getObservationsByCode` — `GET /user/{userId}/observations/{code}`: Get Observations of a Certain Type For a User
- `getPatientEnteredObservationsByCode` — `GET /user/{userId}/observations/{code}/patiententered`: Get patient entered Observations of a Certain Type For a User
- `getPatientEnteredObservationHeadings` — `GET /user/{userId}/patiententeredobservationheadings`: Get Available Patient Entered Observations Types For a User

## Verify

Run `bun test` inside `packages/apisguru-apis-patientview.org-1.0-openapi/`.
