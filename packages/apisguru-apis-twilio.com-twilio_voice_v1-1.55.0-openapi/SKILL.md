---
name: apisguru-apis-twilio-com-twilio-voice-v1-1-55-0-openapi
description: Call the Twilio - Voice API (version 1.55.0, 32 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliovoicev1-1.55.0-openapi. Use when a task mentions Twilio - Voice or operations such as DeleteArchivedCall, ListByocTrunk, CreateByocTrunk.
---

# Twilio - Voice

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Voice API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_voice_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_voice_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://voice.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 32 shown)

- `DeleteArchivedCall` — `DELETE /v1/Archives/{Date}/Calls/{Sid}`: Delete an archived call record from Bulk Export.
- `ListByocTrunk` — `GET /v1/ByocTrunks`
- `CreateByocTrunk` — `POST /v1/ByocTrunks`
- `FetchByocTrunk` — `GET /v1/ByocTrunks/{Sid}`
- `UpdateByocTrunk` — `POST /v1/ByocTrunks/{Sid}`
- `DeleteByocTrunk` — `DELETE /v1/ByocTrunks/{Sid}`
- `ListConnectionPolicy` — `GET /v1/ConnectionPolicies`
- `CreateConnectionPolicy` — `POST /v1/ConnectionPolicies`
- `ListConnectionPolicyTarget` — `GET /v1/ConnectionPolicies/{ConnectionPolicySid}/Targets`
- `CreateConnectionPolicyTarget` — `POST /v1/ConnectionPolicies/{ConnectionPolicySid}/Targets`
- `FetchConnectionPolicyTarget` — `GET /v1/ConnectionPolicies/{ConnectionPolicySid}/Targets/{Sid}`
- `UpdateConnectionPolicyTarget` — `POST /v1/ConnectionPolicies/{ConnectionPolicySid}/Targets/{Sid}`
- `DeleteConnectionPolicyTarget` — `DELETE /v1/ConnectionPolicies/{ConnectionPolicySid}/Targets/{Sid}`
- `FetchConnectionPolicy` — `GET /v1/ConnectionPolicies/{Sid}`
- `UpdateConnectionPolicy` — `POST /v1/ConnectionPolicies/{Sid}`
- `DeleteConnectionPolicy` — `DELETE /v1/ConnectionPolicies/{Sid}`
- `CreateDialingPermissionsCountryBulkUpdate` — `POST /v1/DialingPermissions/BulkCountryUpdates`: Create a bulk update request to change voice dialing country permissions of one or more countries…
- `ListDialingPermissionsCountry` — `GET /v1/DialingPermissions/Countries`: Retrieve all voice dialing country permissions for this account
- `FetchDialingPermissionsCountry` — `GET /v1/DialingPermissions/Countries/{IsoCode}`: Retrieve voice dialing country permissions identified by the given ISO country code
- `ListDialingPermissionsHrsPrefixes` — `GET /v1/DialingPermissions/Countries/{IsoCode}/HighRiskSpecialPrefixes`: Fetch the high-risk special services prefixes from the country resource corresponding to the ISO…
- `ListIpRecord` — `GET /v1/IpRecords`
- `CreateIpRecord` — `POST /v1/IpRecords`
- `FetchIpRecord` — `GET /v1/IpRecords/{Sid}`
- `UpdateIpRecord` — `POST /v1/IpRecords/{Sid}`
- `DeleteIpRecord` — `DELETE /v1/IpRecords/{Sid}`

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_voice_v1-1.55.0-openapi/`.
