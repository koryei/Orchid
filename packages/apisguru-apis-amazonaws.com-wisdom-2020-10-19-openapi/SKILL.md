---
name: apisguru-apis-amazonaws-com-wisdom-2020-10-19-openapi
description: Call the Amazon Connect Wisdom Service API (version 2020-10-19, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-wisdom-2020-10-19-openapi. Use when a task mentions Amazon Connect Wisdom Service or operations such as ListAssistants, CreateAssistant, ListAssistantAssociations.
---

# Amazon Connect Wisdom Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Connect Wisdom Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-wisdom-2020-10-19-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-wisdom-2020-10-19-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://wisdom.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 31 shown)

- `ListAssistants` — `GET /assistants`: Lists information about assistants.
- `CreateAssistant` — `POST /assistants`: Creates an Amazon Connect Wisdom assistant.
- `ListAssistantAssociations` — `GET /assistants/{assistantId}/associations`: Lists information about assistant associations.
- `CreateAssistantAssociation` — `POST /assistants/{assistantId}/associations`: Creates an association between an Amazon Connect Wisdom assistant and another resource.
- `ListContents` — `GET /knowledgeBases/{knowledgeBaseId}/contents`: Lists the content.
- `CreateContent` — `POST /knowledgeBases/{knowledgeBaseId}/contents`: Creates Wisdom content.
- `ListKnowledgeBases` — `GET /knowledgeBases`: Lists the knowledge bases.
- `CreateKnowledgeBase` — `POST /knowledgeBases`: Creates a knowledge base.
- `CreateSession` — `POST /assistants/{assistantId}/sessions`: Creates a session.
- `GetAssistant` — `GET /assistants/{assistantId}`: Retrieves information about an assistant.
- `DeleteAssistant` — `DELETE /assistants/{assistantId}`: Deletes an assistant.
- `GetAssistantAssociation` — `GET /assistants/{assistantId}/associations/{assistantAssociationId}`: Retrieves information about an assistant association.
- `DeleteAssistantAssociation` — `DELETE /assistants/{assistantId}/associations/{assistantAssociationId}`: Deletes an assistant association.
- `GetContent` — `GET /knowledgeBases/{knowledgeBaseId}/contents/{contentId}`: Retrieves content, including a pre-signed URL to download the content.
- `UpdateContent` — `POST /knowledgeBases/{knowledgeBaseId}/contents/{contentId}`: Updates information about the content.
- `DeleteContent` — `DELETE /knowledgeBases/{knowledgeBaseId}/contents/{contentId}`: Deletes the content.
- `GetKnowledgeBase` — `GET /knowledgeBases/{knowledgeBaseId}`: Retrieves information about the knowledge base.
- `DeleteKnowledgeBase` — `DELETE /knowledgeBases/{knowledgeBaseId}`: Deletes the knowledge base.
- `GetContentSummary` — `GET /knowledgeBases/{knowledgeBaseId}/contents/{contentId}/summary`: Retrieves summary information about the content.
- `GetRecommendations` — `GET /assistants/{assistantId}/sessions/{sessionId}/recommendations`: Retrieves recommendations for the specified session.
- `GetSession` — `GET /assistants/{assistantId}/sessions/{sessionId}`: Retrieves information for a specified session.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists the tags for the specified resource.
- `TagResource` — `POST /tags/{resourceArn}`: Adds the specified tags to the specified resource.
- `NotifyRecommendationsReceived` — `POST /assistants/{assistantId}/sessions/{sessionId}/recommendations/notify`: Removes the specified recommendations from the specified assistant's queue of newly available…
- `QueryAssistant` — `POST /assistants/{assistantId}/query`: Performs a manual search against the specified assistant.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-wisdom-2020-10-19-openapi/`.
