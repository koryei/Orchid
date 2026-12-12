---
name: apisguru-apis-googleapis-com-ml-v1-openapi
description: Call the AI Platform Training & Prediction API API (version v1, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-ml-v1-openapi. Use when a task mentions AI Platform Training & Prediction API or operations such as ml.projects.operations.get, ml.projects.models.versions.delete, ml.projects.models.versions.patch.
---

# AI Platform Training & Prediction API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AI Platform Training & Prediction API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-ml-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-ml-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ml.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 29 shown)

- `ml.projects.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `ml.projects.models.versions.delete` — `DELETE /v1/{name}`: Deletes a model version.
- `ml.projects.models.versions.patch` — `PATCH /v1/{name}`: Updates the specified Version resource.
- `ml.projects.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `ml.projects.locations.studies.trials.addMeasurement` — `POST /v1/{name}:addMeasurement`: Adds a measurement of the objective metrics to a trial.
- `ml.projects.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `ml.projects.locations.studies.trials.checkEarlyStoppingState` — `POST /v1/{name}:checkEarlyStoppingState`: Checks whether a trial should stop or not.
- `ml.projects.locations.studies.trials.complete` — `POST /v1/{name}:complete`: Marks a trial as complete.
- `ml.projects.explain` — `POST /v1/{name}:explain`: Performs explanation on the data in the request.
- `ml.projects.getConfig` — `GET /v1/{name}:getConfig`: Get the service account information associated with your project.
- `ml.projects.predict` — `POST /v1/{name}:predict`: Performs online prediction on the data in the request.
- `ml.projects.models.versions.setDefault` — `POST /v1/{name}:setDefault`: Designates a version to be the default for the model.
- `ml.projects.locations.studies.trials.stop` — `POST /v1/{name}:stop`: Stops a trial.
- `ml.projects.jobs.list` — `GET /v1/{parent}/jobs`: Lists the jobs in the project.
- `ml.projects.jobs.create` — `POST /v1/{parent}/jobs`: Creates a training or a batch prediction job.
- `ml.projects.locations.list` — `GET /v1/{parent}/locations`: List all locations that provides at least one type of CMLE capability.
- `ml.projects.models.list` — `GET /v1/{parent}/models`: Lists the models in a project.
- `ml.projects.models.create` — `POST /v1/{parent}/models`: Creates a model which will later contain one or more versions.
- `ml.projects.locations.studies.list` — `GET /v1/{parent}/studies`: Lists all the studies in a region for an associated project.
- `ml.projects.locations.studies.create` — `POST /v1/{parent}/studies`: Creates a study.
- `ml.projects.locations.studies.trials.list` — `GET /v1/{parent}/trials`: Lists the trials associated with a study.
- `ml.projects.locations.studies.trials.create` — `POST /v1/{parent}/trials`: Adds a user provided trial to a study.
- `ml.projects.locations.studies.trials.listOptimalTrials` — `POST /v1/{parent}/trials:listOptimalTrials`: Lists the pareto-optimal trials for multi-objective study or the optimal trials for…
- `ml.projects.locations.studies.trials.suggest` — `POST /v1/{parent}/trials:suggest`: Adds one or more trials to a study, with parameter values suggested by AI Platform Vizier.
- `ml.projects.models.versions.list` — `GET /v1/{parent}/versions`: Gets basic information about all the versions of a model.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-ml-v1-openapi/`.
