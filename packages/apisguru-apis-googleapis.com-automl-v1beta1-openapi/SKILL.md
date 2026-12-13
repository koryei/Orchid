---
name: apisguru-apis-googleapis-com-automl-v1beta1-openapi
description: Call the Cloud AutoML API API (version v1beta1, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-automl-v1beta1-openapi. Use when a task mentions Cloud AutoML API or operations such as automl.projects.locations.operations.get, automl.projects.locations.operations.delete, automl.projects.locations.datasets.tableSpecs.columnSpecs.patch.
---

# Cloud AutoML API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud AutoML API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-automl-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-automl-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://automl.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25)

- `automl.projects.locations.operations.get` — `GET /v1beta1/{name}`: Gets the latest state of a long-running operation.
- `automl.projects.locations.operations.delete` — `DELETE /v1beta1/{name}`: Deletes a long-running operation.
- `automl.projects.locations.datasets.tableSpecs.columnSpecs.patch` — `PATCH /v1beta1/{name}`: Updates a column spec.
- `automl.projects.locations.list` — `GET /v1beta1/{name}/locations`: Lists information about the supported locations for this service.
- `automl.projects.locations.operations.list` — `GET /v1beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `automl.projects.locations.models.batchPredict` — `POST /v1beta1/{name}:batchPredict`: Perform a batch prediction.
- `automl.projects.locations.operations.cancel` — `POST /v1beta1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `automl.projects.locations.models.deploy` — `POST /v1beta1/{name}:deploy`: Deploys a model.
- `automl.projects.locations.models.export` — `POST /v1beta1/{name}:export`: Exports a trained, "export-able", model to a user specified Google Cloud Storage location.
- `automl.projects.locations.datasets.exportData` — `POST /v1beta1/{name}:exportData`: Exports dataset's data to the provided output location.
- `automl.projects.locations.models.exportEvaluatedExamples` — `POST /v1beta1/{name}:exportEvaluatedExamples`: Exports examples on which the model was evaluated (i.e.
- `automl.projects.locations.datasets.importData` — `POST /v1beta1/{name}:importData`: Imports data into a dataset.
- `automl.projects.locations.models.predict` — `POST /v1beta1/{name}:predict`: Perform an online prediction.
- `automl.projects.locations.models.undeploy` — `POST /v1beta1/{name}:undeploy`: Undeploys a model.
- `automl.projects.locations.operations.wait` — `POST /v1beta1/{name}:wait`: Waits until the specified long-running operation is done or reaches at most a specified timeout…
- `automl.projects.locations.datasets.tableSpecs.columnSpecs.list` — `GET /v1beta1/{parent}/columnSpecs`: Lists column specs in a table spec.
- `automl.projects.locations.datasets.list` — `GET /v1beta1/{parent}/datasets`: Lists datasets in a project.
- `automl.projects.locations.datasets.create` — `POST /v1beta1/{parent}/datasets`: Creates a dataset.
- `automl.projects.locations.models.modelEvaluations.list` — `GET /v1beta1/{parent}/modelEvaluations`: Lists model evaluations.
- `automl.projects.locations.models.list` — `GET /v1beta1/{parent}/models`: Lists models.
- `automl.projects.locations.models.create` — `POST /v1beta1/{parent}/models`: Creates a model.
- `automl.projects.locations.datasets.tableSpecs.list` — `GET /v1beta1/{parent}/tableSpecs`: Lists table specs in a dataset.
- `automl.projects.locations.models.getIamPolicy` — `GET /v1beta1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `automl.projects.locations.models.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `automl.projects.locations.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-automl-v1beta1-openapi/`.
