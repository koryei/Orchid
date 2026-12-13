---
name: apisguru-apis-amazonaws-com-iotwireless-2020-11-22-openapi
description: Call the AWS IoT Wireless API (version 2020-11-22, 109 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iotwireless-2020-11-22-openapi. Use when a task mentions AWS IoT Wireless or operations such as ListPartnerAccounts, AssociateAwsAccountWithPartnerAccount, AssociateMulticastGroupWithFuotaTask.
---

# AWS IoT Wireless

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT Wireless API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iotwireless-2020-11-22-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iotwireless-2020-11-22-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.iotwireless.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 109 shown)

- `ListPartnerAccounts` — `GET /partner-accounts`: Lists the partner accounts associated with your AWS account.
- `AssociateAwsAccountWithPartnerAccount` — `POST /partner-accounts`: Associates a partner account with your AWS account.
- `AssociateMulticastGroupWithFuotaTask` — `PUT /fuota-tasks/{Id}/multicast-group`: Associate a multicast group with a FUOTA task.
- `AssociateWirelessDeviceWithFuotaTask` — `PUT /fuota-tasks/{Id}/wireless-device`: Associate a wireless device with a FUOTA task.
- `AssociateWirelessDeviceWithMulticastGroup` — `PUT /multicast-groups/{Id}/wireless-device`: Associates a wireless device with a multicast group.
- `AssociateWirelessDeviceWithThing` — `PUT /wireless-devices/{Id}/thing`: Associates a wireless device with a thing.
- `DisassociateWirelessDeviceFromThing` — `DELETE /wireless-devices/{Id}/thing`: Disassociates a wireless device from its currently associated thing.
- `GetWirelessGatewayCertificate` — `GET /wireless-gateways/{Id}/certificate`: Gets the ID of the certificate that is currently associated with a wireless gateway.
- `AssociateWirelessGatewayWithCertificate` — `PUT /wireless-gateways/{Id}/certificate`: Associates a wireless gateway with a certificate.
- `DisassociateWirelessGatewayFromCertificate` — `DELETE /wireless-gateways/{Id}/certificate`: Disassociates a wireless gateway from its currently associated certificate.
- `AssociateWirelessGatewayWithThing` — `PUT /wireless-gateways/{Id}/thing`: Associates a wireless gateway with a thing.
- `DisassociateWirelessGatewayFromThing` — `DELETE /wireless-gateways/{Id}/thing`: Disassociates a wireless gateway from its currently associated thing.
- `GetMulticastGroupSession` — `GET /multicast-groups/{Id}/session`: Gets information about a multicast group session.
- `StartMulticastGroupSession` — `PUT /multicast-groups/{Id}/session`: Starts a multicast group session.
- `CancelMulticastGroupSession` — `DELETE /multicast-groups/{Id}/session`: Cancels an existing multicast group session.
- `ListDestinations` — `GET /destinations`: Lists the destinations registered to your AWS account.
- `CreateDestination` — `POST /destinations`: Creates a new destination that maps a device message to an AWS IoT rule.
- `ListDeviceProfiles` — `GET /device-profiles`: Lists the device profiles registered to your AWS account.
- `CreateDeviceProfile` — `POST /device-profiles`: Creates a new device profile.
- `ListFuotaTasks` — `GET /fuota-tasks`: Lists the FUOTA tasks registered to your AWS account.
- `CreateFuotaTask` — `POST /fuota-tasks`: Creates a FUOTA task.
- `ListMulticastGroups` — `GET /multicast-groups`: Lists the multicast groups registered to your AWS account.
- `CreateMulticastGroup` — `POST /multicast-groups`: Creates a multicast group.
- `ListNetworkAnalyzerConfigurations` — `GET /network-analyzer-configurations`: Lists the network analyzer configurations.
- `CreateNetworkAnalyzerConfiguration` — `POST /network-analyzer-configurations`: Creates a new network analyzer configuration.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iotwireless-2020-11-22-openapi/`.
