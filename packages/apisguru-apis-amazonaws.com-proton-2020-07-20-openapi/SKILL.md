---
name: apisguru-apis-amazonaws-com-proton-2020-07-20-openapi
description: Call the AWS Proton API (version 2020-07-20, 87 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-proton-2020-07-20-openapi. Use when a task mentions AWS Proton or operations such as AcceptEnvironmentAccountConnection, CancelComponentDeployment, CancelEnvironmentDeployment.
---

# AWS Proton

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Proton API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-proton-2020-07-20-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-proton-2020-07-20-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://proton.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 87 shown)

- `AcceptEnvironmentAccountConnection` — `POST /#X-Amz-Target=AwsProton20200720.AcceptEnvironmentAccountConnection`: In a management account, an environment account connection request is accepted.
- `CancelComponentDeployment` — `POST /#X-Amz-Target=AwsProton20200720.CancelComponentDeployment`: Attempts to cancel a component deployment (for a component that is in the INPROGRESS deployment…
- `CancelEnvironmentDeployment` — `POST /#X-Amz-Target=AwsProton20200720.CancelEnvironmentDeployment`: Attempts to cancel an environment deployment on an UpdateEnvironment action, if the deployment is…
- `CancelServiceInstanceDeployment` — `POST /#X-Amz-Target=AwsProton20200720.CancelServiceInstanceDeployment`: Attempts to cancel a service instance deployment on an UpdateServiceInstance action, if the…
- `CancelServicePipelineDeployment` — `POST /#X-Amz-Target=AwsProton20200720.CancelServicePipelineDeployment`: Attempts to cancel a service pipeline deployment on an UpdateServicePipeline action, if the…
- `CreateComponent` — `POST /#X-Amz-Target=AwsProton20200720.CreateComponent`: Create an Proton component.
- `CreateEnvironment` — `POST /#X-Amz-Target=AwsProton20200720.CreateEnvironment`: Deploy a new environment.
- `CreateEnvironmentAccountConnection` — `POST /#X-Amz-Target=AwsProton20200720.CreateEnvironmentAccountConnection`: Create an environment account connection in an environment account so that environment…
- `CreateEnvironmentTemplate` — `POST /#X-Amz-Target=AwsProton20200720.CreateEnvironmentTemplate`: Create an environment template for Proton.
- `CreateEnvironmentTemplateVersion` — `POST /#X-Amz-Target=AwsProton20200720.CreateEnvironmentTemplateVersion`: Create a new major or minor version of an environment template.
- `CreateRepository` — `POST /#X-Amz-Target=AwsProton20200720.CreateRepository`: Create and register a link to a repository.
- `CreateService` — `POST /#X-Amz-Target=AwsProton20200720.CreateService`: Create an Proton service.
- `CreateServiceInstance` — `POST /#X-Amz-Target=AwsProton20200720.CreateServiceInstance`: Create a service instance.
- `CreateServiceSyncConfig` — `POST /#X-Amz-Target=AwsProton20200720.CreateServiceSyncConfig`: Create the Proton Ops configuration file.
- `CreateServiceTemplate` — `POST /#X-Amz-Target=AwsProton20200720.CreateServiceTemplate`: Create a service template.
- `CreateServiceTemplateVersion` — `POST /#X-Amz-Target=AwsProton20200720.CreateServiceTemplateVersion`: Create a new major or minor version of a service template.
- `CreateTemplateSyncConfig` — `POST /#X-Amz-Target=AwsProton20200720.CreateTemplateSyncConfig`: Set up a template to create new template versions automatically by tracking a linked repository.
- `DeleteComponent` — `POST /#X-Amz-Target=AwsProton20200720.DeleteComponent`: Delete an Proton component resource.
- `DeleteDeployment` — `POST /#X-Amz-Target=AwsProton20200720.DeleteDeployment`: Delete the deployment.
- `DeleteEnvironment` — `POST /#X-Amz-Target=AwsProton20200720.DeleteEnvironment`: Delete an environment.
- `DeleteEnvironmentAccountConnection` — `POST /#X-Amz-Target=AwsProton20200720.DeleteEnvironmentAccountConnection`: In an environment account, delete an environment account connection.
- `DeleteEnvironmentTemplate` — `POST /#X-Amz-Target=AwsProton20200720.DeleteEnvironmentTemplate`: If no other major or minor versions of an environment template exist, delete the environment…
- `DeleteEnvironmentTemplateVersion` — `POST /#X-Amz-Target=AwsProton20200720.DeleteEnvironmentTemplateVersion`: If no other minor versions of an environment template exist, delete a major version of the…
- `DeleteRepository` — `POST /#X-Amz-Target=AwsProton20200720.DeleteRepository`: De-register and unlink your repository.
- `DeleteService` — `POST /#X-Amz-Target=AwsProton20200720.DeleteService`: Delete a service, with its instances and pipeline.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-proton-2020-07-20-openapi/`.
