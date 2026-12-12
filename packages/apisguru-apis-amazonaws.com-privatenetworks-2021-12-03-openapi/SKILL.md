---
name: apisguru-apis-amazonaws-com-privatenetworks-2021-12-03-openapi
description: Call the AWS Private 5G API (version 2021-12-03, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-privatenetworks-2021-12-03-openapi. Use when a task mentions AWS Private 5G, private mobile network, network sites, radio units, device identifiers, orders, or operations such as CreateNetwork, ListNetworkSites, ConfigureAccessPoint.
---

# AWS Private 5G

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the AWS Private 5G API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## Trigger phrases

Reach for this package when a request sounds like one of these. Each one maps to a real operation.

- "Create a private 5G network called `demo`" → `CreateNetwork`
- "List my networks, or the network sites of a network" → `ListNetworks`, `ListNetworkSites`
- "Add a network site to a network" → `CreateNetworkSite`
- "What is the status of this network site?" → `GetNetworkSite`
- "Change the description of a network site" → `UpdateNetworkSite`
- "Update the plan for a network site" → `UpdateNetworkSitePlan`
- "Activate a network site and ship it to this address" → `ActivateNetworkSite`
- "Set the position and CPI credentials of an access point" → `ConfigureAccessPoint`
- "List the radio units of a network" → `ListNetworkResources`
- "Return or replace a radio unit" → `StartNetworkResourceUpdate`
- "Change the commitment period of a radio unit" → `StartNetworkResourceUpdate` with `updateType: "COMMITMENT"`
- "Activate or deactivate a device identifier (SIM)" → `ActivateDeviceIdentifier`, `DeactivateDeviceIdentifier`
- "List the orders for a network" → `ListOrders`
- "Acknowledge this order" → `AcknowledgeOrderReceipt`
- "Tag or untag a resource" → `TagResource`, `ListTagsForResource`, `UntagResource`
- "Is the service healthy?" → `Ping`
- "Delete a network site, then the network" → `DeleteNetworkSite`, `DeleteNetwork`

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-privatenetworks-2021-12-03-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and `createClient()` returns a `PrivateNetworksClient` with one typed method per operation.
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-privatenetworks-2021-12-03-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; `callTool(name, input, client?)` runs one by name.
3. Base URL: `https://private-networks.{region}.amazonaws.com`, with `us-east-1` as the default region. The spec also lists an `http://` endpoint and China endpoints under `amazonaws.com.cn`.
4. Authentication: AWS Signature Version 4. The spec declares it as an API key named `hmac` in the `Authorization` header. The SDK does not sign requests; pass the signed headers in `headers`.

## Operations (26)

- `AcknowledgeOrderReceipt` — `POST /v1/orders/acknowledge`: Acknowledges that the specified network order was received.
- `ActivateDeviceIdentifier` — `POST /v1/device-identifiers/activate`: Activates the specified device identifier.
- `ActivateNetworkSite` — `POST /v1/network-sites/activate`: Activates the specified network site.
- `ConfigureAccessPoint` — `POST /v1/network-resources/configure`: Configures the specified network resource.
- `CreateNetwork` — `POST /v1/networks`: Creates a network.
- `CreateNetworkSite` — `POST /v1/network-sites`: Creates a network site.
- `DeactivateDeviceIdentifier` — `POST /v1/device-identifiers/deactivate`: Deactivates the specified device identifier.
- `DeleteNetwork` — `DELETE /v1/networks/{networkArn}`: Deletes the specified network.
- `GetNetwork` — `GET /v1/networks/{networkArn}`: Gets the specified network.
- `DeleteNetworkSite` — `DELETE /v1/network-sites/{networkSiteArn}`: Deletes the specified network site.
- `GetNetworkSite` — `GET /v1/network-sites/{networkSiteArn}`: Gets the specified network site.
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
- `StartNetworkResourceUpdate` — `POST /v1/network-resources/update`: Updates a radio unit's commitment, or starts a replacement or return.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes tags from the specified resource.
- `UpdateNetworkSite` — `PUT /v1/network-sites/site`: Updates the specified network site.
- `UpdateNetworkSitePlan` — `PUT /v1/network-sites/plan`: Updates the specified network site plan.

## Limits worth knowing

ARN arguments are at most 2048 characters, `maxResults` is 1 to 20, and a tag map holds 1 to 50 entries. The MCP schemas enforce these bounds before a request is sent.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-privatenetworks-2021-12-03-openapi/`.
