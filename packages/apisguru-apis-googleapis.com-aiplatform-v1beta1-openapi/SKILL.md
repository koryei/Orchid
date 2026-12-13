---
name: apisguru-apis-googleapis-com-aiplatform-v1beta1-openapi
description: Call the Vertex AI API API (version v1beta1, 173 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-aiplatform-v1beta1-openapi. Use when a task mentions Vertex AI API or operations such as aiplatform.projects.locations.metadataStores.artifacts.queryArtifactLineageSubgraph, aiplatform.projects.locations.metadataStores.contexts.addContextArtifactsAndExecutions, aiplatform.projects.locations.metadataStores.contexts.addContextChildren.
---

# Vertex AI API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Vertex AI API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-aiplatform-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-aiplatform-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://aiplatform.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 173 shown)

- `aiplatform.projects.locations.metadataStores.artifacts.queryArtifactLineageSubgraph` — `GET /v1beta1/{artifact}:queryArtifactLineageSubgraph`: Retrieves lineage of an Artifact represented through Artifacts and Executions connected by Event…
- `aiplatform.projects.locations.metadataStores.contexts.addContextArtifactsAndExecutions` — `POST /v1beta1/{context}:addContextArtifactsAndExecutions`: Adds a set of Artifacts and Executions to a Context.
- `aiplatform.projects.locations.metadataStores.contexts.addContextChildren` — `POST /v1beta1/{context}:addContextChildren`: Adds a set of Contexts as children to a parent Context.
- `aiplatform.projects.locations.metadataStores.contexts.queryContextLineageSubgraph` — `GET /v1beta1/{context}:queryContextLineageSubgraph`: Retrieves Artifacts and Executions within the specified Context, connected by Event edges and…
- `aiplatform.projects.locations.metadataStores.contexts.removeContextChildren` — `POST /v1beta1/{context}:removeContextChildren`: Remove a set of children contexts from a parent Context.
- `aiplatform.projects.locations.datasets.searchDataItems` — `GET /v1beta1/{dataset}:searchDataItems`: Searches DataItems in a Dataset.
- `aiplatform.projects.locations.deploymentResourcePools.queryDeployedModels` — `GET /v1beta1/{deploymentResourcePool}:queryDeployedModels`: List DeployedModels that have been deployed on this DeploymentResourcePool.
- `aiplatform.projects.locations.publishers.models.computeTokens` — `POST /v1beta1/{endpoint}:computeTokens`: Return a list of tokens based on the input text.
- `aiplatform.projects.locations.publishers.models.countTokens` — `POST /v1beta1/{endpoint}:countTokens`: Perform a token counting.
- `aiplatform.projects.locations.endpoints.deployModel` — `POST /v1beta1/{endpoint}:deployModel`: Deploys a Model into this Endpoint, creating a DeployedModel within it.
- `aiplatform.projects.locations.endpoints.directPredict` — `POST /v1beta1/{endpoint}:directPredict`: Perform an unary online prediction request to a gRPC model server for Vertex first-party products…
- `aiplatform.projects.locations.endpoints.directRawPredict` — `POST /v1beta1/{endpoint}:directRawPredict`: Perform an unary online prediction request to a gRPC model server for custom containers.
- `aiplatform.projects.locations.endpoints.explain` — `POST /v1beta1/{endpoint}:explain`: Perform an online explanation.
- `aiplatform.projects.locations.endpoints.mutateDeployedModel` — `POST /v1beta1/{endpoint}:mutateDeployedModel`: Updates an existing deployed model.
- `aiplatform.projects.locations.publishers.models.predict` — `POST /v1beta1/{endpoint}:predict`: Perform an online prediction.
- `aiplatform.projects.locations.publishers.models.rawPredict` — `POST /v1beta1/{endpoint}:rawPredict`: Perform an online prediction with an arbitrary HTTP payload.
- `aiplatform.projects.locations.publishers.models.serverStreamingPredict` — `POST /v1beta1/{endpoint}:serverStreamingPredict`: Perform a server-side streaming online prediction request for Vertex LLM streaming.
- `aiplatform.projects.locations.endpoints.undeployModel` — `POST /v1beta1/{endpoint}:undeployModel`: Undeploys a Model from an Endpoint, removing a DeployedModel from it, and freeing all resources…
- `aiplatform.projects.locations.featurestores.entityTypes.deleteFeatureValues` — `POST /v1beta1/{entityType}:deleteFeatureValues`: Delete Feature values from Featurestore.
- `aiplatform.projects.locations.featurestores.entityTypes.exportFeatureValues` — `POST /v1beta1/{entityType}:exportFeatureValues`: Exports Feature values from all the entities of a target EntityType.
- `aiplatform.projects.locations.featurestores.entityTypes.importFeatureValues` — `POST /v1beta1/{entityType}:importFeatureValues`: Imports Feature values into the Featurestore from a source storage.
- `aiplatform.projects.locations.featurestores.entityTypes.readFeatureValues` — `POST /v1beta1/{entityType}:readFeatureValues`: Reads Feature values of a specific entity of an EntityType.
- `aiplatform.projects.locations.featurestores.entityTypes.streamingReadFeatureValues` — `POST /v1beta1/{entityType}:streamingReadFeatureValues`: Reads Feature values for multiple entities.
- `aiplatform.projects.locations.featurestores.entityTypes.writeFeatureValues` — `POST /v1beta1/{entityType}:writeFeatureValues`: Writes Feature values of one or more entities of an EntityType.
- `aiplatform.projects.locations.metadataStores.executions.addExecutionEvents` — `POST /v1beta1/{execution}:addExecutionEvents`: Adds Events to the specified Execution.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-aiplatform-v1beta1-openapi/`.
