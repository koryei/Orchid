---
name: apisguru-apis-googleapis-com-dialogflow-v2-openapi
description: Call the Dialogflow API API (version v2, 70 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-dialogflow-v2-openapi. Use when a task mentions Dialogflow API or operations such as dialogflow.projects.locations.conversationProfiles.clearSuggestionFeatureConfig, dialogflow.projects.locations.conversationProfiles.setSuggestionFeatureConfig, dialogflow.projects.locations.conversations.suggestions.searchKnowledge.
---

# Dialogflow API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Dialogflow API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-dialogflow-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-dialogflow-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dialogflow.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 70 shown)

- `dialogflow.projects.locations.conversationProfiles.clearSuggestionFeatureConfig` — `POST /v2/{conversationProfile}:clearSuggestionFeatureConfig`: Clears a suggestion feature from a conversation profile for the given participant role.
- `dialogflow.projects.locations.conversationProfiles.setSuggestionFeatureConfig` — `POST /v2/{conversationProfile}:setSuggestionFeatureConfig`: Adds or updates a suggestion feature in a conversation profile.
- `dialogflow.projects.locations.conversations.suggestions.searchKnowledge` — `POST /v2/{conversation}/suggestions:searchKnowledge`: Get answers for the given query based on knowledge documents.
- `dialogflow.projects.locations.conversations.suggestions.suggestConversationSummary` — `POST /v2/{conversation}/suggestions:suggestConversationSummary`: Suggests summary for a conversation based on specific historical messages.
- `dialogflow.projects.operations.get` — `GET /v2/{name}`: Gets the latest state of a long-running operation.
- `dialogflow.projects.locations.knowledgeBases.documents.delete` — `DELETE /v2/{name}`: Deletes the specified document.
- `dialogflow.projects.locations.knowledgeBases.documents.patch` — `PATCH /v2/{name}`: Updates the specified document.
- `dialogflow.projects.locations.list` — `GET /v2/{name}/locations`: Lists information about the supported locations for this service.
- `dialogflow.projects.operations.list` — `GET /v2/{name}/operations`: Lists operations that match the specified filter in the request.
- `dialogflow.projects.operations.cancel` — `POST /v2/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `dialogflow.projects.locations.conversations.complete` — `POST /v2/{name}:complete`: Completes the specified conversation.
- `dialogflow.projects.locations.conversationModels.deploy` — `POST /v2/{name}:deploy`: Deploys a model.
- `dialogflow.projects.locations.knowledgeBases.documents.export` — `POST /v2/{name}:export`: Exports a smart messaging candidate document into the specified destination.
- `dialogflow.projects.locations.conversationDatasets.importConversationData` — `POST /v2/{name}:importConversationData`: Import data into the specified conversation dataset.
- `dialogflow.projects.locations.knowledgeBases.documents.reload` — `POST /v2/{name}:reload`: Reloads the specified document from its specified source, contenturi or content.
- `dialogflow.projects.locations.conversationModels.undeploy` — `POST /v2/{name}:undeploy`: Undeploys a model.
- `dialogflow.projects.locations.getAgent` — `GET /v2/{parent}/agent`: Retrieves the specified agent.
- `dialogflow.projects.locations.setAgent` — `POST /v2/{parent}/agent`: Creates/updates the specified agent.
- `dialogflow.projects.locations.deleteAgent` — `DELETE /v2/{parent}/agent`: Deletes the specified agent.
- `dialogflow.projects.locations.agent.getValidationResult` — `GET /v2/{parent}/agent/validationResult`: Gets agent validation result.
- `dialogflow.projects.locations.agent.export` — `POST /v2/{parent}/agent:export`: Exports the specified agent to a ZIP file.
- `dialogflow.projects.locations.agent.import` — `POST /v2/{parent}/agent:import`: Imports the specified agent from a ZIP file.
- `dialogflow.projects.locations.agent.restore` — `POST /v2/{parent}/agent:restore`: Restores the specified agent from a ZIP file.
- `dialogflow.projects.locations.agent.search` — `GET /v2/{parent}/agent:search`: Returns the list of agents.
- `dialogflow.projects.locations.agent.train` — `POST /v2/{parent}/agent:train`: Trains the specified agent.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-dialogflow-v2-openapi/`.
