---
name: apisguru-apis-amazonaws-com-iotthingsgraph-2018-09-06-openapi
description: Call the AWS IoT Things Graph API (version 2018-09-06, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iotthingsgraph-2018-09-06-openapi. Use when a task mentions AWS IoT Things Graph or operations such as AssociateEntityToThing, CreateFlowTemplate, CreateSystemInstance.
---

# AWS IoT Things Graph

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT Things Graph API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iotthingsgraph-2018-09-06-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iotthingsgraph-2018-09-06-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://iotthingsgraph.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 35 shown)

- `AssociateEntityToThing` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.AssociateEntityToThing`: Associates a device with a concrete thing that is in the user's registry.
- `CreateFlowTemplate` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.CreateFlowTemplate`: Creates a workflow template.
- `CreateSystemInstance` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.CreateSystemInstance`: Creates a system instance.
- `CreateSystemTemplate` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.CreateSystemTemplate`: Creates a system.
- `DeleteFlowTemplate` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.DeleteFlowTemplate`: Deletes a workflow.
- `DeleteNamespace` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.DeleteNamespace`: Deletes the specified namespace.
- `DeleteSystemInstance` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.DeleteSystemInstance`: Deletes a system instance.
- `DeleteSystemTemplate` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.DeleteSystemTemplate`: Deletes a system.
- `DeploySystemInstance` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.DeploySystemInstance`: Greengrass and Cloud Deployments Deploys the system instance to the target specified in…
- `DeprecateFlowTemplate` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.DeprecateFlowTemplate`: Deprecates the specified workflow.
- `DeprecateSystemTemplate` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.DeprecateSystemTemplate`: Deprecates the specified system.
- `DescribeNamespace` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.DescribeNamespace`: Gets the latest version of the user's namespace and the public version that it is tracking.
- `DissociateEntityFromThing` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.DissociateEntityFromThing`: Dissociates a device entity from a concrete thing.
- `GetEntities` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.GetEntities`: Gets definitions of the specified entities.
- `GetFlowTemplate` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.GetFlowTemplate`: Gets the latest version of the DefinitionDocument and FlowTemplateSummary for the specified…
- `GetFlowTemplateRevisions` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.GetFlowTemplateRevisions`: Gets revisions of the specified workflow.
- `GetNamespaceDeletionStatus` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.GetNamespaceDeletionStatus`: Gets the status of a namespace deletion task.
- `GetSystemInstance` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.GetSystemInstance`: Gets a system instance.
- `GetSystemTemplate` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.GetSystemTemplate`: Gets a system.
- `GetSystemTemplateRevisions` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.GetSystemTemplateRevisions`: Gets revisions made to the specified system template.
- `GetUploadStatus` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.GetUploadStatus`: Gets the status of the specified upload.
- `ListFlowExecutionMessages` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.ListFlowExecutionMessages`: Returns a list of objects that contain information about events in a flow execution.
- `ListTagsForResource` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.ListTagsForResource`: Lists all tags on an AWS IoT Things Graph resource.
- `SearchEntities` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.SearchEntities`: Searches for entities of the specified type.
- `SearchFlowExecutions` — `POST /#X-Amz-Target=IotThingsGraphFrontEndService.SearchFlowExecutions`: Searches for AWS IoT Things Graph workflow execution instances.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iotthingsgraph-2018-09-06-openapi/`.
