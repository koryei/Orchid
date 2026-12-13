---
name: apisguru-apis-amazonaws-com-codedeploy-2014-10-06-openapi
description: Call the AWS CodeDeploy API (version 2014-10-06, 47 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-codedeploy-2014-10-06-openapi. Use when a task mentions AWS CodeDeploy or operations such as AddTagsToOnPremisesInstances, BatchGetApplicationRevisions, BatchGetApplications.
---

# AWS CodeDeploy

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS CodeDeploy API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-codedeploy-2014-10-06-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-codedeploy-2014-10-06-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://codedeploy.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 47 shown)

- `AddTagsToOnPremisesInstances` — `POST /#X-Amz-Target=CodeDeploy_20141006.AddTagsToOnPremisesInstances`: Adds tags to on-premises instances.
- `BatchGetApplicationRevisions` — `POST /#X-Amz-Target=CodeDeploy_20141006.BatchGetApplicationRevisions`: Gets information about one or more application revisions.
- `BatchGetApplications` — `POST /#X-Amz-Target=CodeDeploy_20141006.BatchGetApplications`: Gets information about one or more applications.
- `BatchGetDeploymentGroups` — `POST /#X-Amz-Target=CodeDeploy_20141006.BatchGetDeploymentGroups`: Gets information about one or more deployment groups.
- `BatchGetDeploymentInstances` — `POST /#X-Amz-Target=CodeDeploy_20141006.BatchGetDeploymentInstances`: This method works, but is deprecated.
- `BatchGetDeploymentTargets` — `POST /#X-Amz-Target=CodeDeploy_20141006.BatchGetDeploymentTargets`: Returns an array of one or more targets associated with a deployment.
- `BatchGetDeployments` — `POST /#X-Amz-Target=CodeDeploy_20141006.BatchGetDeployments`: Gets information about one or more deployments.
- `BatchGetOnPremisesInstances` — `POST /#X-Amz-Target=CodeDeploy_20141006.BatchGetOnPremisesInstances`: Gets information about one or more on-premises instances.
- `ContinueDeployment` — `POST /#X-Amz-Target=CodeDeploy_20141006.ContinueDeployment`: For a blue/green deployment, starts the process of rerouting traffic from instances in the…
- `CreateApplication` — `POST /#X-Amz-Target=CodeDeploy_20141006.CreateApplication`: Creates an application.
- `CreateDeployment` — `POST /#X-Amz-Target=CodeDeploy_20141006.CreateDeployment`: Deploys an application revision through the specified deployment group.
- `CreateDeploymentConfig` — `POST /#X-Amz-Target=CodeDeploy_20141006.CreateDeploymentConfig`: Creates a deployment configuration.
- `CreateDeploymentGroup` — `POST /#X-Amz-Target=CodeDeploy_20141006.CreateDeploymentGroup`: Creates a deployment group to which application revisions are deployed.
- `DeleteApplication` — `POST /#X-Amz-Target=CodeDeploy_20141006.DeleteApplication`: Deletes an application.
- `DeleteDeploymentConfig` — `POST /#X-Amz-Target=CodeDeploy_20141006.DeleteDeploymentConfig`: Deletes a deployment configuration.
- `DeleteDeploymentGroup` — `POST /#X-Amz-Target=CodeDeploy_20141006.DeleteDeploymentGroup`: Deletes a deployment group.
- `DeleteGitHubAccountToken` — `POST /#X-Amz-Target=CodeDeploy_20141006.DeleteGitHubAccountToken`: Deletes a GitHub account connection.
- `DeleteResourcesByExternalId` — `POST /#X-Amz-Target=CodeDeploy_20141006.DeleteResourcesByExternalId`: Deletes resources linked to an external ID.
- `DeregisterOnPremisesInstance` — `POST /#X-Amz-Target=CodeDeploy_20141006.DeregisterOnPremisesInstance`: Deregisters an on-premises instance.
- `GetApplication` — `POST /#X-Amz-Target=CodeDeploy_20141006.GetApplication`: Gets information about an application.
- `GetApplicationRevision` — `POST /#X-Amz-Target=CodeDeploy_20141006.GetApplicationRevision`: Gets information about an application revision.
- `GetDeployment` — `POST /#X-Amz-Target=CodeDeploy_20141006.GetDeployment`: Gets information about a deployment.
- `GetDeploymentConfig` — `POST /#X-Amz-Target=CodeDeploy_20141006.GetDeploymentConfig`: Gets information about a deployment configuration.
- `GetDeploymentGroup` — `POST /#X-Amz-Target=CodeDeploy_20141006.GetDeploymentGroup`: Gets information about a deployment group.
- `GetDeploymentInstance` — `POST /#X-Amz-Target=CodeDeploy_20141006.GetDeploymentInstance`: Gets information about an instance as part of a deployment.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-codedeploy-2014-10-06-openapi/`.
