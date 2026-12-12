---
name: apisguru-apis-amazonaws-com-privatenetworks-2021-12-03-openapi
description: Call the AWS Private 5G API (version 2021-12-03, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-privatenetworks-2021-12-03-openapi. Use when a task mentions AWS Private 5G or operations such as AcknowledgeOrderReceipt, ActivateDeviceIdentifier, ActivateNetworkSite.
---

# AWS Private 5G

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Private 5G API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-privatenetworks-2021-12-03-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-privatenetworks-2021-12-03-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://private-networks.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 26 shown)

- `AcknowledgeOrderReceipt` — `POST /v1/orders/acknowledge`: Acknowledges that the specified network order was received.
- `ActivateDeviceIdentifier` — `POST /v1/device-identifiers/activate`: Activates the specified device identifier.
- `ActivateNetworkSite` — `POST /v1/network-sites/activate`: Activates the specified network site.
- `ConfigureAccessPoint` — `POST /v1/network-resources/configure`: Configures the specified network resource.
- `CreateNetwork` — `POST /v1/networks`: Creates a network.
- `CreateNetworkSite` — `POST /v1/network-sites`: Creates a network site.
- `DeactivateDeviceIdentifier` — `POST /v1/device-identifiers/deactivate`: Deactivates the specified device identifier.
- `GetNetwork` — `GET /v1/networks/{networkArn}`: Gets the specified network.
- `DeleteNetwork` — `DELETE /v1/networks/{networkArn}`: Deletes the specified network.
- `GetNetworkSite` — `GET /v1/network-sites/{networkSiteArn}`: Gets the specified network site.
- `DeleteNetworkSite` — `DELETE /v1/network-sites/{networkSiteArn}`: Deletes the specified network site.
- `GetDeviceIdentifier` — `GET /v1/device-identifiers/{deviceIdentifierArn}`: Gets the specified device identifier.
- `GetNetworkResource` — `GET /v1/network-resources/{networkResourceArn}`: Gets the specified network resource.
- `GetOrder` — `GET /v1/orders/{orderArn}`: Gets the specified order.
- `ListDeviceIdentifiers` — `POST /v1/device-identifiers/list`: Lists device identifiers.
- `ListNetworkResources` — `POST /v1/network-resources`: Lists network resources.
- `ListNetworkSites` — `POST /v1/network-sites/list`: Lists network sites.
- `ListNetworks` — `POST /v1/networks/list`: Lists networks.
- `ListOrders` — `POST /v1/orders/list`: Lists orders.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists the tags for the specified resource.
- `TagResource` — `POST /tags/{resourceArn}`: Adds tags to the specified resource.
- `Ping` — `GET /ping`: Checks the health of the service.
- `StartNetworkResourceUpdate` — `POST /v1/network-resources/update`: Use this action to do the following tasks: Update the duration and renewal status of the…
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes tags from the specified resource.
- `UpdateNetworkSite` — `PUT /v1/network-sites/site`: Updates the specified network site.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-privatenetworks-2021-12-03-openapi/`.
