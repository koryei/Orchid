---
name: apisguru-apis-openai-com-1-2-0-openapi
description: Call the OpenAI API API (version 1.2.0, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openai.com-1.2.0-openapi. Use when a task mentions OpenAI API or operations such as createAnswer, createTranscription, createTranslation.
---

# OpenAI API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OpenAI API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openai.com-1.2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openai.com-1.2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.openai.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 28 shown)

- `createAnswer` — `POST /answers`: Answers the specified question using the provided documents and examples. The endpoint first…
- `createTranscription` — `POST /audio/transcriptions`: Transcribes audio into the input language.
- `createTranslation` — `POST /audio/translations`: Translates audio into into English.
- `createChatCompletion` — `POST /chat/completions`: Creates a completion for the chat message
- `createClassification` — `POST /classifications`: Classifies the specified query using provided examples. The endpoint first…
- `createCompletion` — `POST /completions`: Creates a completion for the provided prompt and parameters
- `createEdit` — `POST /edits`: Creates a new edit for the provided input, instruction, and parameters.
- `createEmbedding` — `POST /embeddings`: Creates an embedding vector representing the input text.
- `listEngines` — `GET /engines`: Lists the currently available (non-finetuned) models, and provides basic information about each…
- `retrieveEngine` — `GET /engines/{engine_id}`: Retrieves a model instance, providing basic information about it such as the owner and availability.
- `createSearch` — `POST /engines/{engine_id}/search`: The search endpoint computes similarity scores between provided query and documents. Documents can…
- `listFiles` — `GET /files`: Returns a list of files that belong to the user's organization.
- `createFile` — `POST /files`: Upload a file that contains document(s) to be used across various endpoints/features. Currently…
- `retrieveFile` — `GET /files/{file_id}`: Returns information about a specific file.
- `deleteFile` — `DELETE /files/{file_id}`: Delete a file.
- `downloadFile` — `GET /files/{file_id}/content`: Returns the contents of the specified file
- `listFineTunes` — `GET /fine-tunes`: List your organization's fine-tuning jobs
- `createFineTune` — `POST /fine-tunes`: Creates a job that fine-tunes a specified model from a given dataset. Response includes details of…
- `retrieveFineTune` — `GET /fine-tunes/{fine_tune_id}`: Gets info about the fine-tune job. Learn more about Fine-tuning(/docs/guides/fine-tuning)
- `cancelFineTune` — `POST /fine-tunes/{fine_tune_id}/cancel`: Immediately cancel a fine-tune job.
- `listFineTuneEvents` — `GET /fine-tunes/{fine_tune_id}/events`: Get fine-grained status updates for a fine-tune job.
- `createImageEdit` — `POST /images/edits`: Creates an edited or extended image given an original image and a prompt.
- `createImage` — `POST /images/generations`: Creates an image given a prompt.
- `createImageVariation` — `POST /images/variations`: Creates a variation of a given image.
- `listModels` — `GET /models`: Lists the currently available models, and provides basic information about each one such as the…

## Verify

Run `bun test` inside `packages/apisguru-apis-openai.com-1.2.0-openapi/`.
