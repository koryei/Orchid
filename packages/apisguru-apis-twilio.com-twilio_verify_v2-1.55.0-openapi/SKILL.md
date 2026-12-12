---
name: apisguru-apis-twilio-com-twilio-verify-v2-1-55-0-openapi
description: Call the Twilio - Verify API (version 1.55.0, 53 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twilioverifyv2-1.55.0-openapi. Use when a task mentions Twilio - Verify or operations such as ListVerificationAttempt, FetchVerificationAttemptsSummary, FetchVerificationAttempt.
---

# Twilio - Verify

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Verify API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_verify_v2-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_verify_v2-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://verify.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 53 shown)

- `ListVerificationAttempt` — `GET /v2/Attempts`: List all the verification attempts for a given Account.
- `FetchVerificationAttemptsSummary` — `GET /v2/Attempts/Summary`: Get a summary of how many attempts were made and how many were converted.
- `FetchVerificationAttempt` — `GET /v2/Attempts/{Sid}`: Fetch a specific verification attempt.
- `FetchForm` — `GET /v2/Forms/{FormType}`: Fetch the forms for a specific Form Type.
- `CreateSafelist` — `POST /v2/SafeList/Numbers`: Add a new phone number to SafeList.
- `FetchSafelist` — `GET /v2/SafeList/Numbers/{PhoneNumber}`: Check if a phone number exists in SafeList.
- `DeleteSafelist` — `DELETE /v2/SafeList/Numbers/{PhoneNumber}`: Remove a phone number from SafeList.
- `ListService` — `GET /v2/Services`: Retrieve a list of all Verification Services for an account.
- `CreateService` — `POST /v2/Services`: Create a new Verification Service.
- `CreateAccessToken` — `POST /v2/Services/{ServiceSid}/AccessTokens`: Create a new enrollment Access Token for the Entity
- `FetchAccessToken` — `GET /v2/Services/{ServiceSid}/AccessTokens/{Sid}`: Fetch an Access Token for the Entity
- `ListEntity` — `GET /v2/Services/{ServiceSid}/Entities`: Retrieve a list of all Entities for a Service.
- `CreateEntity` — `POST /v2/Services/{ServiceSid}/Entities`: Create a new Entity for the Service
- `FetchEntity` — `GET /v2/Services/{ServiceSid}/Entities/{Identity}`: Fetch a specific Entity.
- `DeleteEntity` — `DELETE /v2/Services/{ServiceSid}/Entities/{Identity}`: Delete a specific Entity.
- `ListChallenge` — `GET /v2/Services/{ServiceSid}/Entities/{Identity}/Challenges`: Retrieve a list of all Challenges for a Factor.
- `CreateChallenge` — `POST /v2/Services/{ServiceSid}/Entities/{Identity}/Challenges`: Create a new Challenge for the Factor
- `CreateNotification` — `POST /v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{ChallengeSid}/Notifications`: Create a new Notification for the corresponding Challenge
- `FetchChallenge` — `GET /v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{Sid}`: Fetch a specific Challenge.
- `UpdateChallenge` — `POST /v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{Sid}`: Verify a specific Challenge.
- `ListFactor` — `GET /v2/Services/{ServiceSid}/Entities/{Identity}/Factors`: Retrieve a list of all Factors for an Entity.
- `CreateNewFactor` — `POST /v2/Services/{ServiceSid}/Entities/{Identity}/Factors`: Create a new Factor for the Entity
- `FetchFactor` — `GET /v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}`: Fetch a specific Factor.
- `UpdateFactor` — `POST /v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}`: Update a specific Factor.
- `DeleteFactor` — `DELETE /v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}`: Delete a specific Factor.

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_verify_v2-1.55.0-openapi/`.
