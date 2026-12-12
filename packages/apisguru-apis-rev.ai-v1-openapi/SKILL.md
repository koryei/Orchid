---
name: apisguru-apis-rev-ai-v1-openapi
description: Call the Asynchronous Speech-To-Text API Documentation API (version v1, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-rev.ai-v1-openapi. Use when a task mentions Asynchronous Speech-To-Text API Documentation or operations such as GetAccount, GetListOfJobs, SubmitTranscriptionJob.
---

# Asynchronous Speech-To-Text API Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Asynchronous Speech-To-Text API Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-rev.ai-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-rev.ai-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.rev.ai/speechtotext/v1`.
4. Authentication: HTTP Bearer (`Access-Token`).

## Operations (7)

- `GetAccount` — `GET /account`: Get Account
- `GetListOfJobs` — `GET /jobs`: Get List of Jobs
- `SubmitTranscriptionJob` — `POST /jobs`: Submit Transcription Job
- `GetJobById` — `GET /jobs/{id}`: Get Job By Id
- `DeleteJobById` — `DELETE /jobs/{id}`: Delete Job by Id
- `GetCaptions` — `GET /jobs/{id}/captions`: Get Captions
- `GetTranscriptById` — `GET /jobs/{id}/transcript`: Get Transcript By Id

## Verify

Run `bun test` inside `packages/apisguru-apis-rev.ai-v1-openapi/`.
