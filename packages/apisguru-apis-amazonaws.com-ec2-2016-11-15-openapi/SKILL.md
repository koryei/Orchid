---
name: apisguru-apis-amazonaws-com-ec2-2016-11-15-openapi
description: Call the Amazon Elastic Compute Cloud API (version 2016-11-15, 1188 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-ec2-2016-11-15-openapi. Use when a task mentions Amazon Elastic Compute Cloud or operations such as GETAcceptAddressTransfer, POSTAcceptAddressTransfer, GETAcceptReservedInstancesExchangeQuote.
---

# Amazon Elastic Compute Cloud

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Elastic Compute Cloud API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-ec2-2016-11-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-ec2-2016-11-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://ec2.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 1188 shown)

- `GETAcceptAddressTransfer` — `GET /#Action=AcceptAddressTransfer`: Accepts an Elastic IP address transfer.
- `POSTAcceptAddressTransfer` — `POST /#Action=AcceptAddressTransfer`: Accepts an Elastic IP address transfer.
- `GETAcceptReservedInstancesExchangeQuote` — `GET /#Action=AcceptReservedInstancesExchangeQuote`: Accepts the Convertible Reserved Instance exchange quote described in the…
- `POSTAcceptReservedInstancesExchangeQuote` — `POST /#Action=AcceptReservedInstancesExchangeQuote`: Accepts the Convertible Reserved Instance exchange quote described in the…
- `GETAcceptTransitGatewayMulticastDomainAssociations` — `GET /#Action=AcceptTransitGatewayMulticastDomainAssociations`: Accepts a request to associate subnets with a transit gateway multicast domain.
- `POSTAcceptTransitGatewayMulticastDomainAssociations` — `POST /#Action=AcceptTransitGatewayMulticastDomainAssociations`: Accepts a request to associate subnets with a transit gateway multicast domain.
- `GETAcceptTransitGatewayPeeringAttachment` — `GET /#Action=AcceptTransitGatewayPeeringAttachment`: Accepts a transit gateway peering attachment request.
- `POSTAcceptTransitGatewayPeeringAttachment` — `POST /#Action=AcceptTransitGatewayPeeringAttachment`: Accepts a transit gateway peering attachment request.
- `GETAcceptTransitGatewayVpcAttachment` — `GET /#Action=AcceptTransitGatewayVpcAttachment`: Accepts a request to attach a VPC to a transit gateway.
- `POSTAcceptTransitGatewayVpcAttachment` — `POST /#Action=AcceptTransitGatewayVpcAttachment`: Accepts a request to attach a VPC to a transit gateway.
- `GETAcceptVpcEndpointConnections` — `GET /#Action=AcceptVpcEndpointConnections`: Accepts connection requests to your VPC endpoint service.
- `POSTAcceptVpcEndpointConnections` — `POST /#Action=AcceptVpcEndpointConnections`: Accepts connection requests to your VPC endpoint service.
- `GETAcceptVpcPeeringConnection` — `GET /#Action=AcceptVpcPeeringConnection`: Accept a VPC peering connection request.
- `POSTAcceptVpcPeeringConnection` — `POST /#Action=AcceptVpcPeeringConnection`: Accept a VPC peering connection request.
- `GETAdvertiseByoipCidr` — `GET /#Action=AdvertiseByoipCidr`: Advertises an IPv4 or IPv6 address range that is provisioned for use with your Amazon Web Services…
- `POSTAdvertiseByoipCidr` — `POST /#Action=AdvertiseByoipCidr`: Advertises an IPv4 or IPv6 address range that is provisioned for use with your Amazon Web Services…
- `GETAllocateAddress` — `GET /#Action=AllocateAddress`: Allocates an Elastic IP address to your Amazon Web Services account.
- `POSTAllocateAddress` — `POST /#Action=AllocateAddress`: Allocates an Elastic IP address to your Amazon Web Services account.
- `GETAllocateHosts` — `GET /#Action=AllocateHosts`: Allocates a Dedicated Host to your account.
- `POSTAllocateHosts` — `POST /#Action=AllocateHosts`: Allocates a Dedicated Host to your account.
- `GETAllocateIpamPoolCidr` — `GET /#Action=AllocateIpamPoolCidr`: Allocate a CIDR from an IPAM pool.
- `POSTAllocateIpamPoolCidr` — `POST /#Action=AllocateIpamPoolCidr`: Allocate a CIDR from an IPAM pool.
- `GETApplySecurityGroupsToClientVpnTargetNetwork` — `GET /#Action=ApplySecurityGroupsToClientVpnTargetNetwork`: Applies a security group to the association between the target network and the Client VPN endpoint.
- `POSTApplySecurityGroupsToClientVpnTargetNetwork` — `POST /#Action=ApplySecurityGroupsToClientVpnTargetNetwork`: Applies a security group to the association between the target network and the Client VPN endpoint.
- `GETAssignIpv6Addresses` — `GET /#Action=AssignIpv6Addresses`: Assigns one or more IPv6 addresses to the specified network interface.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-ec2-2016-11-15-openapi/`.
