---
name: apisguru-apis-botschaft-local-0-1-0-openapi
description: Call the FastAPI API (version 0.1.0, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-botschaft.local-0.1.0-openapi. Use when a task mentions FastAPI or operations such as configconfigget, discordgetdiscordget, discordpostdiscordpost.
---

# FastAPI

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FastAPI API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-botschaft.local-0.1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-botschaft.local-0.1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://botschaft.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (10)

- `configconfigget` — `GET /config`: Config
- `discordgetdiscordget` — `GET /discord`: Discord Get
- `discordpostdiscordpost` — `POST /discord`: Discord Post
- `slackgetslackget` — `GET /slack`: Slack Get
- `slackpostslackpost` — `POST /slack`: Slack Post
- `snsgetsnsget` — `GET /sns`: Sns Get
- `snspostsnspost` — `POST /sns`: Sns Post
- `topictopictopicnameget` — `GET /topic/{topic_name}`: Topic
- `twiliomessagegettwilioget` — `GET /twilio`: Twilio Message Get
- `twiliomessageposttwiliopost` — `POST /twilio`: Twilio Message Post

## Verify

Run `bun test` inside `packages/apisguru-apis-botschaft.local-0.1.0-openapi/`.
