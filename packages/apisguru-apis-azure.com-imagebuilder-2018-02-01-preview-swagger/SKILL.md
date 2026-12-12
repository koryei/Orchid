---
name: apisguru-apis-azure-com-imagebuilder-2018-02-01-preview-swagger
description: Call the VirtualMachineImageTemplate API (version 2018-02-01-preview, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-imagebuilder-2018-02-01-preview-swagger. Use when a task mentions VirtualMachineImageTemplate or operations such as OperationsList, VirtualMachineImageTemplateList, VirtualMachineImageTemplateListByResourceGroup.
---

# VirtualMachineImageTemplate

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the VirtualMachineImageTemplate API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-imagebuilder-2018-02-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-imagebuilder-2018-02-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `OperationsList` — `GET /providers/Microsoft.VirtualMachineImages/operations`: Lists available operations for the Microsoft.VirtualMachineImages provider
- `VirtualMachineImageTemplateList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.VirtualMachineImages/imageTemplates`: Gets information about the VM image templates associated with the subscription.
- `VirtualMachineImageTemplateListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates`: Gets information about the VM image templates associated with the specified resource group.
- `VirtualMachineImageTemplateGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}`: Get Information about Virtual Machine Image Template
- `VirtualMachineImageTemplateCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}`: Create or Update a Virtual Machine Image Template
- `VirtualMachineImageTemplateDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}`: Delete Virtual Machine Image Template
- `VirtualMachineImageTemplateUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}`: Update the tags for this Virtual Machine Image Template
- `VirtualMachineImageTemplaterun` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}/run`: Create artifacts from a existing Image Template
- `VirtualMachineImageTemplateListRunOutputs` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}/runOutputs`: List all run outputs for the specified Image Template resource
- `VirtualMachineImageTemplateGetRunOutput` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}/runOutputs/{runOutputName}`: Get the specified run output for the specified Template resource

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-imagebuilder-2018-02-01-preview-swagger/`.
