---
name: apisguru-apis-amazonaws-com-voice-id-2021-09-27-openapi
description: Call the Amazon Voice ID API (version 2021-09-27, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-voice-id-2021-09-27-openapi. Use when a task mentions Amazon Voice ID or operations such as AssociateFraudster, CreateDomain, CreateWatchlist.
---

# Amazon Voice ID

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Voice ID API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-voice-id-2021-09-27-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-voice-id-2021-09-27-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://voiceid.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 29 shown)

- `AssociateFraudster` — `POST /#X-Amz-Target=VoiceID.AssociateFraudster`: Associates the fraudsters with the watchlist specified in the same domain.
- `CreateDomain` — `POST /#X-Amz-Target=VoiceID.CreateDomain`: Creates a domain that contains all Amazon Connect Voice ID data, such as speakers, fraudsters…
- `CreateWatchlist` — `POST /#X-Amz-Target=VoiceID.CreateWatchlist`: Creates a watchlist that fraudsters can be a part of.
- `DeleteDomain` — `POST /#X-Amz-Target=VoiceID.DeleteDomain`: Deletes the specified domain from Voice ID.
- `DeleteFraudster` — `POST /#X-Amz-Target=VoiceID.DeleteFraudster`: Deletes the specified fraudster from Voice ID.
- `DeleteSpeaker` — `POST /#X-Amz-Target=VoiceID.DeleteSpeaker`: Deletes the specified speaker from Voice ID.
- `DeleteWatchlist` — `POST /#X-Amz-Target=VoiceID.DeleteWatchlist`: Deletes the specified watchlist from Voice ID.
- `DescribeDomain` — `POST /#X-Amz-Target=VoiceID.DescribeDomain`: Describes the specified domain.
- `DescribeFraudster` — `POST /#X-Amz-Target=VoiceID.DescribeFraudster`: Describes the specified fraudster.
- `DescribeFraudsterRegistrationJob` — `POST /#X-Amz-Target=VoiceID.DescribeFraudsterRegistrationJob`: Describes the specified fraudster registration job.
- `DescribeSpeaker` — `POST /#X-Amz-Target=VoiceID.DescribeSpeaker`: Describes the specified speaker.
- `DescribeSpeakerEnrollmentJob` — `POST /#X-Amz-Target=VoiceID.DescribeSpeakerEnrollmentJob`: Describes the specified speaker enrollment job.
- `DescribeWatchlist` — `POST /#X-Amz-Target=VoiceID.DescribeWatchlist`: Describes the specified watchlist.
- `DisassociateFraudster` — `POST /#X-Amz-Target=VoiceID.DisassociateFraudster`: Disassociates the fraudsters from the watchlist specified.
- `EvaluateSession` — `POST /#X-Amz-Target=VoiceID.EvaluateSession`: Evaluates a specified session based on audio data accumulated during a streaming Amazon Connect…
- `ListDomains` — `POST /#X-Amz-Target=VoiceID.ListDomains`: Lists all the domains in the Amazon Web Services account.
- `ListFraudsterRegistrationJobs` — `POST /#X-Amz-Target=VoiceID.ListFraudsterRegistrationJobs`: Lists all the fraudster registration jobs in the domain with the given JobStatus .
- `ListFraudsters` — `POST /#X-Amz-Target=VoiceID.ListFraudsters`: Lists all fraudsters in a specified watchlist or domain.
- `ListSpeakerEnrollmentJobs` — `POST /#X-Amz-Target=VoiceID.ListSpeakerEnrollmentJobs`: Lists all the speaker enrollment jobs in the domain with the specified JobStatus .
- `ListSpeakers` — `POST /#X-Amz-Target=VoiceID.ListSpeakers`: Lists all speakers in a specified domain.
- `ListTagsForResource` — `POST /#X-Amz-Target=VoiceID.ListTagsForResource`: Lists all tags associated with a specified Voice ID resource.
- `ListWatchlists` — `POST /#X-Amz-Target=VoiceID.ListWatchlists`: Lists all watchlists in a specified domain.
- `OptOutSpeaker` — `POST /#X-Amz-Target=VoiceID.OptOutSpeaker`: Opts out a speaker from Voice ID.
- `StartFraudsterRegistrationJob` — `POST /#X-Amz-Target=VoiceID.StartFraudsterRegistrationJob`: Starts a new batch fraudster registration job using provided details.
- `StartSpeakerEnrollmentJob` — `POST /#X-Amz-Target=VoiceID.StartSpeakerEnrollmentJob`: Starts a new batch speaker enrollment job using specified details.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-voice-id-2021-09-27-openapi/`.
