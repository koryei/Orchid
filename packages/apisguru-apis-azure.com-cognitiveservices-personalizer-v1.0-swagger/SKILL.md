---
name: apisguru-apis-azure-com-cognitiveservices-personalizer-v1-c4381
description: Call the Personalizer Client API (version v1.0, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-personalizer-v1.0-swagger. Use when a task mentions Personalizer Client or operations such as PolicyGet, PolicyUpdate, PolicyReset.
---

# Personalizer Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Personalizer Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-personalizer-v1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-personalizer-v1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local/personalizer/v1.0`.
4. Authentication: API key (`apimkey`).

## Operations (17)

- `PolicyGet` — `GET /configurations/policy`: Get Policy.
- `PolicyUpdate` — `PUT /configurations/policy`: Update Policy.
- `PolicyReset` — `DELETE /configurations/policy`: Reset Policy.
- `ServiceConfigurationGet` — `GET /configurations/service`: Get Service Configuration.
- `ServiceConfigurationUpdate` — `PUT /configurations/service`: Update Service Configuration.
- `EvaluationsList` — `GET /evaluations`: List Evaluations.
- `EvaluationsCreate` — `POST /evaluations`: Create Evaluation.
- `EvaluationsGet` — `GET /evaluations/{evaluationId}`: Get Evaluation.
- `EvaluationsDelete` — `DELETE /evaluations/{evaluationId}`: Delete Evaluation.
- `EventsActivate` — `POST /events/{eventId}/activate`: Activate Event.
- `EventsReward` — `POST /events/{eventId}/reward`: Post Reward.
- `LogDelete` — `DELETE /logs`: Deletes Logs.
- `LogGetProperties` — `GET /logs/properties`: Get Log Properties.
- `ModelGet` — `GET /model`: Get Model.
- `ModelReset` — `DELETE /model`: Reset Model.
- `ModelGetProperties` — `GET /model/properties`: Get Model Properties.
- `Rank` — `POST /rank`: Post Rank.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-personalizer-v1.0-swagger/`.
