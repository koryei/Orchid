---
name: apisguru-apis-amazonaws-com-backup-gateway-2021-01-01-openapi
description: Call the AWS Backup Gateway API (version 2021-01-01, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-backup-gateway-2021-01-01-openapi. Use when a task mentions AWS Backup Gateway or operations such as AssociateGatewayToServer, CreateGateway, DeleteGateway.
---

# AWS Backup Gateway

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Backup Gateway API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-backup-gateway-2021-01-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-backup-gateway-2021-01-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://backup-gateway.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25)

- `AssociateGatewayToServer` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.AssociateGatewayToServer`: Associates a backup gateway with your server.
- `CreateGateway` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.CreateGateway`: Creates a backup gateway.
- `DeleteGateway` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.DeleteGateway`: Deletes a backup gateway.
- `DeleteHypervisor` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.DeleteHypervisor`: Deletes a hypervisor.
- `DisassociateGatewayFromServer` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.DisassociateGatewayFromServer`: Disassociates a backup gateway from the specified server.
- `GetBandwidthRateLimitSchedule` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.GetBandwidthRateLimitSchedule`: Retrieves the bandwidth rate limit schedule for a specified gateway.
- `GetGateway` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.GetGateway`: By providing the ARN (Amazon Resource Name), this API returns the gateway.
- `GetHypervisor` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.GetHypervisor`: This action requests information about the specified hypervisor to which the gateway will connect.
- `GetHypervisorPropertyMappings` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.GetHypervisorPropertyMappings`: This action retrieves the property mappings for the specified hypervisor.
- `GetVirtualMachine` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.GetVirtualMachine`: By providing the ARN (Amazon Resource Name), this API returns the virtual machine.
- `ImportHypervisorConfiguration` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.ImportHypervisorConfiguration`: Connect to a hypervisor by importing its configuration.
- `ListGateways` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.ListGateways`: Lists backup gateways owned by an Amazon Web Services account in an Amazon Web Services Region.
- `ListHypervisors` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.ListHypervisors`: Lists your hypervisors.
- `ListTagsForResource` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.ListTagsForResource`: Lists the tags applied to the resource identified by its Amazon Resource Name (ARN).
- `ListVirtualMachines` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.ListVirtualMachines`: Lists your virtual machines.
- `PutBandwidthRateLimitSchedule` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.PutBandwidthRateLimitSchedule`: This action sets the bandwidth rate limit schedule for a specified gateway.
- `PutHypervisorPropertyMappings` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.PutHypervisorPropertyMappings`: This action sets the property mappings for the specified hypervisor.
- `PutMaintenanceStartTime` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.PutMaintenanceStartTime`: Set the maintenance start time for a gateway.
- `StartVirtualMachinesMetadataSync` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.StartVirtualMachinesMetadataSync`: This action sends a request to sync metadata across the specified virtual machines.
- `TagResource` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.TagResource`: Tag the resource.
- `TestHypervisorConfiguration` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.TestHypervisorConfiguration`: Tests your hypervisor configuration to validate that backup gateway can connect with the…
- `UntagResource` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.UntagResource`: Removes tags from the resource.
- `UpdateGatewayInformation` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.UpdateGatewayInformation`: Updates a gateway's name.
- `UpdateGatewaySoftwareNow` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.UpdateGatewaySoftwareNow`: Updates the gateway virtual machine (VM) software.
- `UpdateHypervisor` — `POST /#X-Amz-Target=BackupOnPremises_v20210101.UpdateHypervisor`: Updates a hypervisor metadata, including its host, username, and password.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-backup-gateway-2021-01-01-openapi/`.
