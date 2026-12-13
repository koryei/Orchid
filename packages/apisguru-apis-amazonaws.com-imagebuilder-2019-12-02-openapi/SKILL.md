---
name: apisguru-apis-amazonaws-com-imagebuilder-2019-12-02-openapi
description: Call the EC2 Image Builder API (version 2019-12-02, 56 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-imagebuilder-2019-12-02-openapi. Use when a task mentions EC2 Image Builder or operations such as CancelImageCreation, CreateComponent, CreateContainerRecipe.
---

# EC2 Image Builder

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the EC2 Image Builder API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-imagebuilder-2019-12-02-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-imagebuilder-2019-12-02-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://imagebuilder.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 56 shown)

- `CancelImageCreation` — `PUT /CancelImageCreation`: CancelImageCreation cancels the creation of Image.
- `CreateComponent` — `PUT /CreateComponent`: Creates a new component that can be used to build, validate, test, and assess your image.
- `CreateContainerRecipe` — `PUT /CreateContainerRecipe`: Creates a new container recipe.
- `CreateDistributionConfiguration` — `PUT /CreateDistributionConfiguration`: Creates a new distribution configuration.
- `CreateImage` — `PUT /CreateImage`: Creates a new image.
- `CreateImagePipeline` — `PUT /CreateImagePipeline`: Creates a new image pipeline.
- `CreateImageRecipe` — `PUT /CreateImageRecipe`: Creates a new image recipe.
- `CreateInfrastructureConfiguration` — `PUT /CreateInfrastructureConfiguration`: Creates a new infrastructure configuration.
- `DeleteComponent` — `DELETE /DeleteComponent#componentBuildVersionArn`: Deletes a component build version.
- `DeleteContainerRecipe` — `DELETE /DeleteContainerRecipe#containerRecipeArn`: Deletes a container recipe.
- `DeleteDistributionConfiguration` — `DELETE /DeleteDistributionConfiguration#distributionConfigurationArn`: Deletes a distribution configuration.
- `DeleteImage` — `DELETE /DeleteImage#imageBuildVersionArn`: Deletes an Image Builder image resource.
- `DeleteImagePipeline` — `DELETE /DeleteImagePipeline#imagePipelineArn`: Deletes an image pipeline.
- `DeleteImageRecipe` — `DELETE /DeleteImageRecipe#imageRecipeArn`: Deletes an image recipe.
- `DeleteInfrastructureConfiguration` — `DELETE /DeleteInfrastructureConfiguration#infrastructureConfigurationArn`: Deletes an infrastructure configuration.
- `GetComponent` — `GET /GetComponent#componentBuildVersionArn`: Gets a component object.
- `GetComponentPolicy` — `GET /GetComponentPolicy#componentArn`: Gets a component policy.
- `GetContainerRecipe` — `GET /GetContainerRecipe#containerRecipeArn`: Retrieves a container recipe.
- `GetContainerRecipePolicy` — `GET /GetContainerRecipePolicy#containerRecipeArn`: Retrieves the policy for a container recipe.
- `GetDistributionConfiguration` — `GET /GetDistributionConfiguration#distributionConfigurationArn`: Gets a distribution configuration.
- `GetImage` — `GET /GetImage#imageBuildVersionArn`: Gets an image.
- `GetImagePipeline` — `GET /GetImagePipeline#imagePipelineArn`: Gets an image pipeline.
- `GetImagePolicy` — `GET /GetImagePolicy#imageArn`: Gets an image policy.
- `GetImageRecipe` — `GET /GetImageRecipe#imageRecipeArn`: Gets an image recipe.
- `GetImageRecipePolicy` — `GET /GetImageRecipePolicy#imageRecipeArn`: Gets an image recipe policy.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-imagebuilder-2019-12-02-openapi/`.
