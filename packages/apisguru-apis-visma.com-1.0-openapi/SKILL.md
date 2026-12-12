---
name: apisguru-apis-visma-com-1-0-openapi
description: Call the Severa Public Rest API Documentation API (version 1.0, 512 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-visma.com-1.0-openapi. Use when a task mentions Severa Public Rest API Documentation or operations such as HeartBeatGetAuthorization, HeartBeatGetDatabaseStatus, HeartBeatGetServerStatus.
---

# Severa Public Rest API Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Severa Public Rest API Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-visma.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-visma.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.severa.visma.com/rest-api`.
4. Authentication: API key (`ClientIdAuth`), OAuth 2.0 (`OAuth2`).

## Operations (25 of 512 shown)

- `HeartBeatGetAuthorization` — `GET /heartbeat/authorized`: Returns http status code 204 for successful authentication.
- `HeartBeatGetDatabaseStatus` — `GET /heartbeat/database`: Can be used to check the status of the database.
- `HeartBeatGetServerStatus` — `GET /heartbeat/server`: Can be used to check the status of the REST Api.
- `ActivitiesGetActivities` — `GET /v1/activities`: Get all activities of an organization
- `ActivitiesPostActivity` — `POST /v1/activities`: Insert a activity
- `ActivityParticipantsGetActivityParticipants` — `GET /v1/activities/{activityGuid}/activityparticipants`: Get participants for an activity
- `ActivityParticipantsDeleteActivityParticipant` — `DELETE /v1/activities/{activityGuid}/activityparticipants/{activityParticipantGuid}`: Delete activity participant.
- `ActivitiesGetActivity` — `GET /v1/activities/{guid}`: Get activity by ID
- `ActivitiesDeleteActivity` — `DELETE /v1/activities/{guid}`: Delete an activity
- `ActivitiesPatchActivity` — `PATCH /v1/activities/{guid}`: Update (Patch) a activity or a part of it
- `ActivitiesDeleteExceptions` — `DELETE /v1/activities/{guid}/exceptions`: Resets exceptions from a recurring activity.
- `ActivityParticipantsPostActivityParticipant` — `POST /v1/activityparticipants`: Adds an activity participant
- `ActivityParticipantsGetActivityParticipant` — `GET /v1/activityparticipants/{guid}`: Get activity participant
- `ActivityParticipantsPatchActivityParticipants` — `PATCH /v1/activityparticipants/{guid}`: Update (Patch) a activity participant or a part of it
- `ActivityTypesGetActivityTypes` — `GET /v1/activitytypes`: Get the Activity Types
- `ActivityTypesPostActivityType` — `POST /v1/activitytypes`: Insert an Activity type.
- `ActivityTypesGetActivityType` — `GET /v1/activitytypes/{guid}`: Get Activity Type by ID
- `ActivityTypesDeleteActivityType` — `DELETE /v1/activitytypes/{guid}`: Delete an activity type.
- `ActivityTypesPatchActivityType` — `PATCH /v1/activitytypes/{guid}`: Update (Patch) an Activity Type or a part of it
- `AddressesGetAddresses` — `GET /v1/addresses`: Get the addresses.
- `AddressesGetAddress` — `GET /v1/addresses/{guid}`: Get address by ID.
- `AddressesDeleteAddress` — `DELETE /v1/addresses/{guid}`: Delete an address.
- `AddressesPatchAddress` — `PATCH /v1/addresses/{guid}`: Update (Patch) an address or a part of it.
- `BankAccountsGetBankAccounts` — `GET /v1/bankaccounts`: Get all bank accounts for current organization.
- `BankAccountsGetBankAccount` — `GET /v1/bankaccounts/{guid}`: Get bank account by ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-visma.com-1.0-openapi/`.
