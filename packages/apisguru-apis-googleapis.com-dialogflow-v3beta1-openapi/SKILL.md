---
name: apisguru-apis-googleapis-com-dialogflow-v3beta1-openapi
description: Call the Dialogflow API API (version v3beta1, 63 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-dialogflow-v3beta1-openapi. Use when a task mentions Dialogflow API or operations such as dialogflow.projects.locations.agents.testCases.calculateCoverage, dialogflow.projects.locations.agents.flows.versions.compareVersions, dialogflow.projects.locations.agents.environments.deployFlow.
---

# Dialogflow API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Dialogflow API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-dialogflow-v3beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-dialogflow-v3beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dialogflow.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 63 shown)

- `dialogflow.projects.locations.agents.testCases.calculateCoverage` — `GET /v3beta1/{agent}/testCases:calculateCoverage`: Calculates the test coverage for an agent.
- `dialogflow.projects.locations.agents.flows.versions.compareVersions` — `POST /v3beta1/{baseVersion}:compareVersions`: Compares the specified base version with target version.
- `dialogflow.projects.locations.agents.environments.deployFlow` — `POST /v3beta1/{environment}:deployFlow`: Deploys a flow to the specified Environment.
- `dialogflow.projects.locations.agents.environments.runContinuousTest` — `POST /v3beta1/{environment}:runContinuousTest`: Kicks off a continuous test under the specified Environment.
- `dialogflow.projects.operations.get` — `GET /v3beta1/{name}`: Gets the latest state of a long-running operation.
- `dialogflow.projects.locations.securitySettings.delete` — `DELETE /v3beta1/{name}`: Deletes the specified SecuritySettings.
- `dialogflow.projects.locations.securitySettings.patch` — `PATCH /v3beta1/{name}`: Updates the specified SecuritySettings.
- `dialogflow.projects.locations.list` — `GET /v3beta1/{name}/locations`: Lists information about the supported locations for this service.
- `dialogflow.projects.operations.list` — `GET /v3beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `dialogflow.projects.operations.cancel` — `POST /v3beta1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `dialogflow.projects.locations.agents.flows.export` — `POST /v3beta1/{name}:export`: Exports the specified flow to a binary file.
- `dialogflow.projects.locations.agents.flows.versions.load` — `POST /v3beta1/{name}:load`: Loads resources in the specified version to the draft flow.
- `dialogflow.projects.locations.agents.environments.lookupEnvironmentHistory` — `GET /v3beta1/{name}:lookupEnvironmentHistory`: Looks up the history of the specified Environment.
- `dialogflow.projects.locations.agents.restore` — `POST /v3beta1/{name}:restore`: Restores the specified agent from a binary file.
- `dialogflow.projects.locations.agents.testCases.run` — `POST /v3beta1/{name}:run`: Kicks off a test case run.
- `dialogflow.projects.locations.agents.environments.experiments.start` — `POST /v3beta1/{name}:start`: Starts the specified Experiment.
- `dialogflow.projects.locations.agents.environments.experiments.stop` — `POST /v3beta1/{name}:stop`: Stops the specified Experiment.
- `dialogflow.projects.locations.agents.flows.train` — `POST /v3beta1/{name}:train`: Trains the specified flow.
- `dialogflow.projects.locations.agents.flows.validate` — `POST /v3beta1/{name}:validate`: Validates the specified flow and creates or updates validation results.
- `dialogflow.projects.locations.agents.list` — `GET /v3beta1/{parent}/agents`: Returns the list of all agents in the specified location.
- `dialogflow.projects.locations.agents.create` — `POST /v3beta1/{parent}/agents`: Creates an agent in the specified location.
- `dialogflow.projects.locations.agents.changelogs.list` — `GET /v3beta1/{parent}/changelogs`: Returns the list of Changelogs.
- `dialogflow.projects.locations.agents.environments.continuousTestResults.list` — `GET /v3beta1/{parent}/continuousTestResults`: Fetches a list of continuous test results for a given environment.
- `dialogflow.projects.locations.agents.environments.deployments.list` — `GET /v3beta1/{parent}/deployments`: Returns the list of all deployments in the specified Environment.
- `dialogflow.projects.locations.agents.sessions.entityTypes.list` — `GET /v3beta1/{parent}/entityTypes`: Returns the list of all session entity types in the specified session.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-dialogflow-v3beta1-openapi/`.
