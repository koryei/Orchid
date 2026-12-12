---
name: apisguru-apis-azure-com-compute-runcommands-2018-10-01-swagger
description: Call the RunCommandsClient API (version 2018-10-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-compute-runcommands-2018-10-01-swagger. Use when a task mentions RunCommandsClient or operations such as VirtualMachineRunCommandsList, VirtualMachineRunCommandsGet, VirtualMachineScaleSetVMsRunCommand.
---

# RunCommandsClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the RunCommandsClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-compute-runcommands-2018-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-compute-runcommands-2018-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `VirtualMachineRunCommandsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands`: Lists all available run commands for a subscription in a location.
- `VirtualMachineRunCommandsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands/{commandId}`: Gets specific run command for a subscription in a location.
- `VirtualMachineScaleSetVMsRunCommand` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/runCommand`: Run command on a virtual machine in a VM scale set.
- `VirtualMachinesRunCommand` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand`: Run command on the VM.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-compute-runcommands-2018-10-01-swagger/`.
