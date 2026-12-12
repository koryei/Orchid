---
name: apisguru-apis-amazonaws-com-polly-2016-06-10-openapi
description: Call the Amazon Polly API (version 2016-06-10, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-polly-2016-06-10-openapi. Use when a task mentions Amazon Polly or operations such as GetLexicon, PutLexicon, DeleteLexicon.
---

# Amazon Polly

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Polly API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-polly-2016-06-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-polly-2016-06-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://polly.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (9)

- `GetLexicon` — `GET /v1/lexicons/{LexiconName}`: Returns the content of the specified pronunciation lexicon stored in an Amazon Web Services Region.
- `PutLexicon` — `PUT /v1/lexicons/{LexiconName}`: Stores a pronunciation lexicon in an Amazon Web Services Region.
- `DeleteLexicon` — `DELETE /v1/lexicons/{LexiconName}`: Deletes the specified pronunciation lexicon stored in an Amazon Web Services Region.
- `DescribeVoices` — `GET /v1/voices`: Returns the list of voices that are available for use when requesting speech synthesis.
- `GetSpeechSynthesisTask` — `GET /v1/synthesisTasks/{TaskId}`: Retrieves a specific SpeechSynthesisTask object based on its TaskID.
- `ListLexicons` — `GET /v1/lexicons`: Returns a list of pronunciation lexicons stored in an Amazon Web Services Region.
- `ListSpeechSynthesisTasks` — `GET /v1/synthesisTasks`: Returns a list of SpeechSynthesisTask objects ordered by their creation date.
- `StartSpeechSynthesisTask` — `POST /v1/synthesisTasks`: Allows the creation of an asynchronous synthesis task, by starting a new SpeechSynthesisTask .
- `SynthesizeSpeech` — `POST /v1/speech`: Synthesizes UTF-8 input, plain text or SSML, to a stream of bytes.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-polly-2016-06-10-openapi/`.
