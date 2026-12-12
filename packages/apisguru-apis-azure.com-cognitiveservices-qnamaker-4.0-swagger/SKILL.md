---
name: apisguru-apis-azure-com-cognitiveservices-qnamaker-4-0-swagger
description: Call the QnAMaker Client API (version 4.0, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-qnamaker-4.0-swagger. Use when a task mentions QnAMaker Client or operations such as AlterationsGet, AlterationsReplace, EndpointSettingsGetSettings.
---

# QnAMaker Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the QnAMaker Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-qnamaker-4.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-qnamaker-4.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: API key (`apimkey`).

## Operations (15)

- `AlterationsGet` — `GET /alterations`: Download alterations from runtime.
- `AlterationsReplace` — `PUT /alterations`: Replace alterations data.
- `EndpointSettingsGetSettings` — `GET /endpointSettings`: Gets endpoint settings for an endpoint.
- `EndpointSettingsUpdateSettings` — `PATCH /endpointSettings`: Updates endpoint settings for an endpoint.
- `EndpointKeysGetKeys` — `GET /endpointkeys`: Gets endpoint keys for an endpoint
- `EndpointKeysRefreshKeys` — `PATCH /endpointkeys/{keyType}`: Re-generates an endpoint key.
- `KnowledgebaseListAll` — `GET /knowledgebases`: Gets all knowledgebases for a user.
- `KnowledgebaseCreate` — `POST /knowledgebases/create`: Asynchronous operation to create a new knowledgebase.
- `KnowledgebaseGetDetails` — `GET /knowledgebases/{kbId}`: Gets details of a specific knowledgebase.
- `KnowledgebaseReplace` — `PUT /knowledgebases/{kbId}`: Replace knowledgebase contents.
- `KnowledgebasePublish` — `POST /knowledgebases/{kbId}`: Publishes all changes in test index of a knowledgebase to its prod index.
- `KnowledgebaseDelete` — `DELETE /knowledgebases/{kbId}`: Deletes the knowledgebase and all its data.
- `KnowledgebaseUpdate` — `PATCH /knowledgebases/{kbId}`: Asynchronous operation to modify a knowledgebase.
- `KnowledgebaseDownload` — `GET /knowledgebases/{kbId}/{environment}/qna`: Download the knowledgebase.
- `OperationsGetDetails` — `GET /operations/{operationId}`: Gets details of a specific long running operation.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-qnamaker-4.0-swagger/`.
