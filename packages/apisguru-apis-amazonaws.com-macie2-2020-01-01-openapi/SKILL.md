---
name: apisguru-apis-amazonaws-com-macie2-2020-01-01-openapi
description: Call the Amazon Macie 2 API (version 2020-01-01, 79 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-macie2-2020-01-01-openapi. Use when a task mentions Amazon Macie 2 or operations such as AcceptInvitation, BatchGetCustomDataIdentifiers, ListAllowLists.
---

# Amazon Macie 2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Macie 2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-macie2-2020-01-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-macie2-2020-01-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://macie2.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 79 shown)

- `AcceptInvitation` — `POST /invitations/accept`: Accepts an Amazon Macie membership invitation that was received from a specific account.
- `BatchGetCustomDataIdentifiers` — `POST /custom-data-identifiers/get`: Retrieves information about one or more custom data identifiers.
- `ListAllowLists` — `GET /allow-lists`: Retrieves a subset of information about all the allow lists for an account.
- `CreateAllowList` — `POST /allow-lists`: Creates and defines the settings for an allow list.
- `CreateClassificationJob` — `POST /jobs`: Creates and defines the settings for a classification job.
- `CreateCustomDataIdentifier` — `POST /custom-data-identifiers`: Creates and defines the criteria and other settings for a custom data identifier.
- `ListFindingsFilters` — `GET /findingsfilters`: Retrieves a subset of information about all the findings filters for an account.
- `CreateFindingsFilter` — `POST /findingsfilters`: Creates and defines the criteria and other settings for a findings filter.
- `ListInvitations` — `GET /invitations`: Retrieves information about the Amazon Macie membership invitations that were received by an…
- `CreateInvitations` — `POST /invitations`: Sends an Amazon Macie membership invitation to one or more accounts.
- `ListMembers` — `GET /members`: Retrieves information about the accounts that are associated with an Amazon Macie administrator…
- `CreateMember` — `POST /members`: Associates an account with an Amazon Macie administrator account.
- `CreateSampleFindings` — `POST /findings/sample`: Creates sample findings.
- `DeclineInvitations` — `POST /invitations/decline`: Declines Amazon Macie membership invitations that were received from specific accounts.
- `GetAllowList` — `GET /allow-lists/{id}`: Retrieves the settings and status of an allow list.
- `UpdateAllowList` — `PUT /allow-lists/{id}`: Updates the settings for an allow list.
- `DeleteAllowList` — `DELETE /allow-lists/{id}`: Deletes an allow list.
- `GetCustomDataIdentifier` — `GET /custom-data-identifiers/{id}`: Retrieves the criteria and other settings for a custom data identifier.
- `DeleteCustomDataIdentifier` — `DELETE /custom-data-identifiers/{id}`: Soft deletes a custom data identifier.
- `GetFindingsFilter` — `GET /findingsfilters/{id}`: Retrieves the criteria and other settings for a findings filter.
- `DeleteFindingsFilter` — `DELETE /findingsfilters/{id}`: Deletes a findings filter.
- `UpdateFindingsFilter` — `PATCH /findingsfilters/{id}`: Updates the criteria and other settings for a findings filter.
- `DeleteInvitations` — `POST /invitations/delete`: Deletes Amazon Macie membership invitations that were received from specific accounts.
- `GetMember` — `GET /members/{id}`: Retrieves information about an account that's associated with an Amazon Macie administrator account.
- `DeleteMember` — `DELETE /members/{id}`: Deletes the association between an Amazon Macie administrator account and an account.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-macie2-2020-01-01-openapi/`.
