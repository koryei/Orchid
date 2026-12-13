---
name: apisguru-apis-amazonaws-com-guardduty-2017-11-28-openapi
description: Call the Amazon GuardDuty API (version 2017-11-28, 68 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-guardduty-2017-11-28-openapi. Use when a task mentions Amazon GuardDuty or operations such as GetAdministratorAccount, AcceptAdministratorInvitation, GetMasterAccount.
---

# Amazon GuardDuty

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon GuardDuty API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-guardduty-2017-11-28-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-guardduty-2017-11-28-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://guardduty.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 68 shown)

- `GetAdministratorAccount` — `GET /detector/{detectorId}/administrator`: Provides the details for the GuardDuty administrator account associated with the current GuardDuty…
- `AcceptAdministratorInvitation` — `POST /detector/{detectorId}/administrator`: Accepts the invitation to be a member account and get monitored by a GuardDuty administrator…
- `GetMasterAccount` — `GET /detector/{detectorId}/master`: Provides the details for the GuardDuty administrator account associated with the current GuardDuty…
- `AcceptInvitation` — `POST /detector/{detectorId}/master`: Accepts the invitation to be monitored by a GuardDuty administrator account.
- `ArchiveFindings` — `POST /detector/{detectorId}/findings/archive`: Archives GuardDuty findings that are specified by the list of finding IDs.
- `ListDetectors` — `GET /detector`: Lists detectorIds of all the existing Amazon GuardDuty detector resources.
- `CreateDetector` — `POST /detector`: Creates a single Amazon GuardDuty detector.
- `ListFilters` — `GET /detector/{detectorId}/filter`: Returns a paginated list of the current filters.
- `CreateFilter` — `POST /detector/{detectorId}/filter`: Creates a filter using the specified finding criteria.
- `ListIPSets` — `GET /detector/{detectorId}/ipset`: Lists the IPSets of the GuardDuty service specified by the detector ID.
- `CreateIPSet` — `POST /detector/{detectorId}/ipset`: Creates a new IPSet, which is called a trusted IP list in the console user interface.
- `ListMembers` — `GET /detector/{detectorId}/member`: Lists details about all member accounts for the current GuardDuty administrator account.
- `CreateMembers` — `POST /detector/{detectorId}/member`: Creates member accounts of the current Amazon Web Services account by specifying a list of Amazon…
- `ListPublishingDestinations` — `GET /detector/{detectorId}/publishingDestination`: Returns a list of publishing destinations associated with the specified detectorId .
- `CreatePublishingDestination` — `POST /detector/{detectorId}/publishingDestination`: Creates a publishing destination to export findings to.
- `CreateSampleFindings` — `POST /detector/{detectorId}/findings/create`: Generates sample findings of types specified by the list of finding types.
- `ListThreatIntelSets` — `GET /detector/{detectorId}/threatintelset`: Lists the ThreatIntelSets of the GuardDuty service specified by the detector ID.
- `CreateThreatIntelSet` — `POST /detector/{detectorId}/threatintelset`: Creates a new ThreatIntelSet.
- `DeclineInvitations` — `POST /invitation/decline`: Declines invitations sent to the current member account by Amazon Web Services accounts specified…
- `GetDetector` — `GET /detector/{detectorId}`: Retrieves an Amazon GuardDuty detector specified by the detectorId.
- `UpdateDetector` — `POST /detector/{detectorId}`: Updates the Amazon GuardDuty detector specified by the detectorId.
- `DeleteDetector` — `DELETE /detector/{detectorId}`: Deletes an Amazon GuardDuty detector that is specified by the detector ID.
- `GetFilter` — `GET /detector/{detectorId}/filter/{filterName}`: Returns the details of the filter specified by the filter name.
- `UpdateFilter` — `POST /detector/{detectorId}/filter/{filterName}`: Updates the filter specified by the filter name.
- `DeleteFilter` — `DELETE /detector/{detectorId}/filter/{filterName}`: Deletes the filter specified by the filter name.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-guardduty-2017-11-28-openapi/`.
