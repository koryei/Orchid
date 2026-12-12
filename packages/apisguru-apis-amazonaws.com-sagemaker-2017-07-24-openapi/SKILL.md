---
name: apisguru-apis-amazonaws-com-sagemaker-2017-07-24-openapi
description: Call the Amazon SageMaker Service API (version 2017-07-24, 304 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-sagemaker-2017-07-24-openapi. Use when a task mentions Amazon SageMaker Service or operations such as AddAssociation, AddTags, AssociateTrialComponent.
---

# Amazon SageMaker Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon SageMaker Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-sagemaker-2017-07-24-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-sagemaker-2017-07-24-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.sagemaker.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 304 shown)

- `AddAssociation` — `POST /#X-Amz-Target=SageMaker.AddAssociation`: Creates an association between the source and the destination.
- `AddTags` — `POST /#X-Amz-Target=SageMaker.AddTags`: Adds or overwrites one or more tags for the specified SageMaker resource.
- `AssociateTrialComponent` — `POST /#X-Amz-Target=SageMaker.AssociateTrialComponent`: Associates a trial component with a trial.
- `BatchDescribeModelPackage` — `POST /#X-Amz-Target=SageMaker.BatchDescribeModelPackage`: This action batch describes a list of versioned model packages
- `CreateAction` — `POST /#X-Amz-Target=SageMaker.CreateAction`: Creates an action .
- `CreateAlgorithm` — `POST /#X-Amz-Target=SageMaker.CreateAlgorithm`: Create a machine learning algorithm that you can use in SageMaker and list in the Amazon Web…
- `CreateApp` — `POST /#X-Amz-Target=SageMaker.CreateApp`: Creates a running app for the specified UserProfile.
- `CreateAppImageConfig` — `POST /#X-Amz-Target=SageMaker.CreateAppImageConfig`: Creates a configuration for running a SageMaker image as a KernelGateway app.
- `CreateArtifact` — `POST /#X-Amz-Target=SageMaker.CreateArtifact`: Creates an artifact .
- `CreateAutoMLJob` — `POST /#X-Amz-Target=SageMaker.CreateAutoMLJob`: Creates an Autopilot job also referred to as Autopilot experiment or AutoML job.
- `CreateAutoMLJobV2` — `POST /#X-Amz-Target=SageMaker.CreateAutoMLJobV2`: Creates an Autopilot job also referred to as Autopilot experiment or AutoML job V2.
- `CreateCodeRepository` — `POST /#X-Amz-Target=SageMaker.CreateCodeRepository`: Creates a Git repository as a resource in your SageMaker account.
- `CreateCompilationJob` — `POST /#X-Amz-Target=SageMaker.CreateCompilationJob`: Starts a model compilation job.
- `CreateContext` — `POST /#X-Amz-Target=SageMaker.CreateContext`: Creates a context .
- `CreateDataQualityJobDefinition` — `POST /#X-Amz-Target=SageMaker.CreateDataQualityJobDefinition`: Creates a definition for a job that monitors data quality and drift.
- `CreateDeviceFleet` — `POST /#X-Amz-Target=SageMaker.CreateDeviceFleet`: Creates a device fleet.
- `CreateDomain` — `POST /#X-Amz-Target=SageMaker.CreateDomain`: Creates a Domain used by Amazon SageMaker Studio.
- `CreateEdgeDeploymentPlan` — `POST /#X-Amz-Target=SageMaker.CreateEdgeDeploymentPlan`: Creates an edge deployment plan, consisting of multiple stages.
- `CreateEdgeDeploymentStage` — `POST /#X-Amz-Target=SageMaker.CreateEdgeDeploymentStage`: Creates a new stage in an existing edge deployment plan.
- `CreateEdgePackagingJob` — `POST /#X-Amz-Target=SageMaker.CreateEdgePackagingJob`: Starts a SageMaker Edge Manager model packaging job.
- `CreateEndpoint` — `POST /#X-Amz-Target=SageMaker.CreateEndpoint`: Creates an endpoint using the endpoint configuration specified in the request.
- `CreateEndpointConfig` — `POST /#X-Amz-Target=SageMaker.CreateEndpointConfig`: Creates an endpoint configuration that SageMaker hosting services uses to deploy models.
- `CreateExperiment` — `POST /#X-Amz-Target=SageMaker.CreateExperiment`: Creates a SageMaker experiment .
- `CreateFeatureGroup` — `POST /#X-Amz-Target=SageMaker.CreateFeatureGroup`: Create a new FeatureGroup .
- `CreateFlowDefinition` — `POST /#X-Amz-Target=SageMaker.CreateFlowDefinition`: Creates a flow definition.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-sagemaker-2017-07-24-openapi/`.
