---
name: apisguru-apis-amazonaws-com-networkmanager-2019-07-05-openapi
description: Call the AWS Network Manager API (version 2019-07-05, 85 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-networkmanager-2019-07-05-openapi. Use when a task mentions AWS Network Manager or operations such as AcceptAttachment, GetConnectPeerAssociations, AssociateConnectPeer.
---

# AWS Network Manager

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Network Manager API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-networkmanager-2019-07-05-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-networkmanager-2019-07-05-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://networkmanager.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 85 shown)

- `AcceptAttachment` — `POST /attachments/{attachmentId}/accept`: Accepts a core network attachment request.
- `GetConnectPeerAssociations` — `GET /global-networks/{globalNetworkId}/connect-peer-associations`: Returns information about a core network Connect peer associations.
- `AssociateConnectPeer` — `POST /global-networks/{globalNetworkId}/connect-peer-associations`: Associates a core network Connect peer with a device and optionally, with a link.
- `GetCustomerGatewayAssociations` — `GET /global-networks/{globalNetworkId}/customer-gateway-associations`: Gets the association information for customer gateways that are associated with devices and links…
- `AssociateCustomerGateway` — `POST /global-networks/{globalNetworkId}/customer-gateway-associations`: Associates a customer gateway with a device and optionally, with a link.
- `GetLinkAssociations` — `GET /global-networks/{globalNetworkId}/link-associations`: Gets the link associations for a device or a link.
- `AssociateLink` — `POST /global-networks/{globalNetworkId}/link-associations`: Associates a link to a device.
- `GetTransitGatewayConnectPeerAssociations` — `GET /global-networks/{globalNetworkId}/transit-gateway-connect-peer-associations`: Gets information about one or more of your transit gateway Connect peer associations in a global…
- `AssociateTransitGatewayConnectPeer` — `POST /global-networks/{globalNetworkId}/transit-gateway-connect-peer-associations`: Associates a transit gateway Connect peer with a device, and optionally, with a link.
- `CreateConnectAttachment` — `POST /connect-attachments`: Creates a core network Connect attachment from a specified core network attachment.
- `ListConnectPeers` — `GET /connect-peers`: Returns a list of core network Connect peers.
- `CreateConnectPeer` — `POST /connect-peers`: Creates a core network Connect peer for a specified core network connect attachment between a core…
- `GetConnections` — `GET /global-networks/{globalNetworkId}/connections`: Gets information about one or more of your connections in a global network.
- `CreateConnection` — `POST /global-networks/{globalNetworkId}/connections`: Creates a connection between two devices.
- `ListCoreNetworks` — `GET /core-networks`: Returns a list of owned and shared core networks.
- `CreateCoreNetwork` — `POST /core-networks`: Creates a core network as part of your global network, and optionally, with a core network policy.
- `GetDevices` — `GET /global-networks/{globalNetworkId}/devices`: Gets information about one or more of your devices in a global network.
- `CreateDevice` — `POST /global-networks/{globalNetworkId}/devices`: Creates a new device in a global network.
- `DescribeGlobalNetworks` — `GET /global-networks`: Describes one or more global networks.
- `CreateGlobalNetwork` — `POST /global-networks`: Creates a new, empty global network.
- `GetLinks` — `GET /global-networks/{globalNetworkId}/links`: Gets information about one or more links in a specified global network.
- `CreateLink` — `POST /global-networks/{globalNetworkId}/links`: Creates a new link for a specified site.
- `GetSites` — `GET /global-networks/{globalNetworkId}/sites`: Gets information about one or more of your sites in a global network.
- `CreateSite` — `POST /global-networks/{globalNetworkId}/sites`: Creates a new site in a global network.
- `CreateSiteToSiteVpnAttachment` — `POST /site-to-site-vpn-attachments`: Creates an Amazon Web Services site-to-site VPN attachment on an edge location of a core network.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-networkmanager-2019-07-05-openapi/`.
