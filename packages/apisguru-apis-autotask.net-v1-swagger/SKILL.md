---
name: apisguru-apis-autotask-net-v1-swagger
description: Call the DattoAutotask PSA Rest API API (version v1, 2958 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-autotask.net-v1-swagger. Use when a task mentions DattoAutotask PSA Rest API or operations such as ActionTypesUpdateEntity, ActionTypesCreateEntity, ActionTypesPatchEntity.
---

# DattoAutotask PSA Rest API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DattoAutotask PSA Rest API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-autotask.net-v1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-autotask.net-v1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://webservices5.autotask.net/ATServicesRest`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 2958 shown)

- `ActionTypesUpdateEntity` — `PUT /V1.0/ActionTypes`
- `ActionTypesCreateEntity` — `POST /V1.0/ActionTypes`
- `ActionTypesPatchEntity` — `PATCH /V1.0/ActionTypes`
- `ActionTypesQueryEntityInformation` — `GET /V1.0/ActionTypes/entityInformation`
- `ActionTypesQueryFieldDefinitions` — `GET /V1.0/ActionTypes/entityInformation/fields`
- `ActionTypesQueryUserDefinedFieldDefinitions` — `GET /V1.0/ActionTypes/entityInformation/userDefinedFields`
- `ActionTypesUrlParameterQuery` — `GET /V1.0/ActionTypes/query`
- `ActionTypesQuery` — `POST /V1.0/ActionTypes/query`
- `ActionTypesUrlParameterQueryCount` — `GET /V1.0/ActionTypes/query/count`
- `ActionTypesQueryCount` — `POST /V1.0/ActionTypes/query/count`
- `ActionTypesQueryItem` — `GET /V1.0/ActionTypes/{id}`
- `ActionTypesDeleteEntity` — `DELETE /V1.0/ActionTypes/{id}`
- `AdditionalInvoiceFieldValuesQueryEntityInformation` — `GET /V1.0/AdditionalInvoiceFieldValues/entityInformation`
- `AdditionalInvoiceFieldValuesQueryFieldDefinitions` — `GET /V1.0/AdditionalInvoiceFieldValues/entityInformation/fields`
- `AdditionalInvoiceFieldValuesQueryUserDefinedFieldDefinitions` — `GET /V1.0/AdditionalInvoiceFieldValues/entityInformation/userDefinedFields`
- `AdditionalInvoiceFieldValuesUrlParameterQuery` — `GET /V1.0/AdditionalInvoiceFieldValues/query`
- `AdditionalInvoiceFieldValuesQuery` — `POST /V1.0/AdditionalInvoiceFieldValues/query`
- `AdditionalInvoiceFieldValuesUrlParameterQueryCount` — `GET /V1.0/AdditionalInvoiceFieldValues/query/count`
- `AdditionalInvoiceFieldValuesQueryCount` — `POST /V1.0/AdditionalInvoiceFieldValues/query/count`
- `AdditionalInvoiceFieldValuesQueryItem` — `GET /V1.0/AdditionalInvoiceFieldValues/{id}`
- `AppointmentsUpdateEntity` — `PUT /V1.0/Appointments`
- `AppointmentsCreateEntity` — `POST /V1.0/Appointments`
- `AppointmentsPatchEntity` — `PATCH /V1.0/Appointments`
- `AppointmentsQueryEntityInformation` — `GET /V1.0/Appointments/entityInformation`
- `AppointmentsQueryFieldDefinitions` — `GET /V1.0/Appointments/entityInformation/fields`

## Verify

Run `bun test` inside `packages/apisguru-apis-autotask.net-v1-swagger/`.
