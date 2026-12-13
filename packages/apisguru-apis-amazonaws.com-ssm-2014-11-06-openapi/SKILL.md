---
name: apisguru-apis-amazonaws-com-ssm-2014-11-06-openapi
description: Call the Amazon Simple Systems Manager (SSM) API (version 2014-11-06, 138 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-ssm-2014-11-06-openapi. Use when a task mentions Amazon Simple Systems Manager (SSM) or operations such as AddTagsToResource, AssociateOpsItemRelatedItem, CancelCommand.
---

# Amazon Simple Systems Manager (SSM)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Simple Systems Manager (SSM) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-ssm-2014-11-06-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-ssm-2014-11-06-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://ssm.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 138 shown)

- `AddTagsToResource` — `POST /#X-Amz-Target=AmazonSSM.AddTagsToResource`: Adds or overwrites one or more tags for the specified resource.
- `AssociateOpsItemRelatedItem` — `POST /#X-Amz-Target=AmazonSSM.AssociateOpsItemRelatedItem`: Associates a related item to a Systems Manager OpsCenter OpsItem.
- `CancelCommand` — `POST /#X-Amz-Target=AmazonSSM.CancelCommand`: Attempts to cancel the command specified by the Command ID.
- `CancelMaintenanceWindowExecution` — `POST /#X-Amz-Target=AmazonSSM.CancelMaintenanceWindowExecution`: Stops a maintenance window execution that is already in progress and cancels any tasks in the…
- `CreateActivation` — `POST /#X-Amz-Target=AmazonSSM.CreateActivation`: Generates an activation code and activation ID you can use to register your on-premises servers…
- `CreateAssociation` — `POST /#X-Amz-Target=AmazonSSM.CreateAssociation`: A State Manager association defines the state that you want to maintain on your managed nodes.
- `CreateAssociationBatch` — `POST /#X-Amz-Target=AmazonSSM.CreateAssociationBatch`: Associates the specified Amazon Web Services Systems Manager document (SSM document) with the…
- `CreateDocument` — `POST /#X-Amz-Target=AmazonSSM.CreateDocument`: Creates a Amazon Web Services Systems Manager (SSM document).
- `CreateMaintenanceWindow` — `POST /#X-Amz-Target=AmazonSSM.CreateMaintenanceWindow`: Creates a new maintenance window.
- `CreateOpsItem` — `POST /#X-Amz-Target=AmazonSSM.CreateOpsItem`: Creates a new OpsItem.
- `CreateOpsMetadata` — `POST /#X-Amz-Target=AmazonSSM.CreateOpsMetadata`: If you create a new application in Application Manager, Amazon Web Services Systems Manager calls…
- `CreatePatchBaseline` — `POST /#X-Amz-Target=AmazonSSM.CreatePatchBaseline`: Creates a patch baseline.
- `CreateResourceDataSync` — `POST /#X-Amz-Target=AmazonSSM.CreateResourceDataSync`: A resource data sync helps you view data from multiple sources in a single location.
- `DeleteActivation` — `POST /#X-Amz-Target=AmazonSSM.DeleteActivation`: Deletes an activation.
- `DeleteAssociation` — `POST /#X-Amz-Target=AmazonSSM.DeleteAssociation`: Disassociates the specified Amazon Web Services Systems Manager document (SSM document) from the…
- `DeleteDocument` — `POST /#X-Amz-Target=AmazonSSM.DeleteDocument`: Deletes the Amazon Web Services Systems Manager document (SSM document) and all managed node…
- `DeleteInventory` — `POST /#X-Amz-Target=AmazonSSM.DeleteInventory`: Delete a custom inventory type or the data associated with a custom Inventory type.
- `DeleteMaintenanceWindow` — `POST /#X-Amz-Target=AmazonSSM.DeleteMaintenanceWindow`: Deletes a maintenance window.
- `DeleteOpsMetadata` — `POST /#X-Amz-Target=AmazonSSM.DeleteOpsMetadata`: Delete OpsMetadata related to an application.
- `DeleteParameter` — `POST /#X-Amz-Target=AmazonSSM.DeleteParameter`: Delete a parameter from the system.
- `DeleteParameters` — `POST /#X-Amz-Target=AmazonSSM.DeleteParameters`: Delete a list of parameters.
- `DeletePatchBaseline` — `POST /#X-Amz-Target=AmazonSSM.DeletePatchBaseline`: Deletes a patch baseline.
- `DeleteResourceDataSync` — `POST /#X-Amz-Target=AmazonSSM.DeleteResourceDataSync`: Deletes a resource data sync configuration.
- `DeleteResourcePolicy` — `POST /#X-Amz-Target=AmazonSSM.DeleteResourcePolicy`: Deletes a Systems Manager resource policy.
- `DeregisterManagedInstance` — `POST /#X-Amz-Target=AmazonSSM.DeregisterManagedInstance`: Removes the server or virtual machine from the list of registered servers.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-ssm-2014-11-06-openapi/`.
