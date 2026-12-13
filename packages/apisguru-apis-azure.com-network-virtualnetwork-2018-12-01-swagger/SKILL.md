---
name: apisguru-apis-azure-com-network-virtualnetwork-2018-12-01-3c7b3
description: Manage Azure virtual networks, subnets and peerings (API version 2018-12-01, 17 operations) from TypeScript or through MCP tools, using the zero-dependency Orchid package apisguru-apis-azure.com-network-virtualnetwork-2018-12-01-swagger.
---

# Azure Virtual Network

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task is about Azure virtual networks and their parts: listing networks, reading one, creating or deleting one, tagging one, checking whether a private IP address is free, listing subnets, peerings or usage, or preparing a subnet for a service.

Trigger phrases that should lead an assistant here:

- "List every virtual network in my Azure subscription."
- "Show the virtual networks in resource group `rg1`."
- "Get the details of virtual network `vnet1` in `rg1`."
- "Create a virtual network with the address space 10.0.0.0/16."
- "Add or change the tags on a virtual network."
- "Delete virtual network `vnet1`."
- "Is 10.0.1.4 still free in this virtual network?"
- "How many addresses of this virtual network are in use?"
- "List the subnets of `vnet1`, or get subnet `subnet1`."
- "Create a subnet with the prefix 10.0.1.0/24, or delete it."
- "Prepare a subnet for a service by applying network intent policies."
- "List the peerings of `vnet1`, or connect two virtual networks with a peering."

Do not use it for other Azure services, such as virtual machines, storage or DNS zones.

## How to use it

The package is `@orchid/apisguru-apis-azure.com-network-virtualnetwork-2018-12-01-swagger`, and the code lives in `packages/apisguru-apis-azure.com-network-virtualnetwork-2018-12-01-swagger/`.

1. **SDK.** Import `VirtualNetworkClient` or `createClient` from `src/client.ts` (both are also re-exported from `src/index.ts`). Create the client with `{ token }`, where the token is an Azure AD OAuth 2.0 access token. `SDK_ENDPOINTS` lists every operation as a method, a path and an operation id. Each client method returns the parsed JSON typed by the interfaces in the same file.
2. **MCP.** `MCP_TOOLS` in `src/mcp.ts` has one tool per operation, each with a strict Zod input schema, and `createMcpServer(client)` builds a server with `listTools` and `callTool`. Tool names use snake case, such as `virtual_networks_list` or `subnets_get`.
3. **Base URL.** `https://management.azure.com`. Override it with `baseUrl` only if you point at a proxy or a mock.
4. **Authentication.** OAuth 2.0 bearer token in `Authorization: Bearer <token>` (the OpenAPI scheme is `azure_auth`). This package does not fetch or refresh the token; obtain it from Azure AD yourself.
5. **API version.** Every request sends `api-version=2018-12-01`.
6. **Parameters.** Path values go in one object, such as `{ subscriptionId, resourceGroupName, virtualNetworkName }`. Methods that create or update resources also take a `body`; `getVirtualNetwork` and `getSubnet` take an optional `expand` string. Every method takes an optional `{ signal }` last.

```ts
import { createClient } from "@orchid/apisguru-apis-azure.com-network-virtualnetwork-2018-12-01-swagger";

const client = createClient({ token: process.env.AZURE_TOKEN });
const usage = await client.listVirtualNetworkUsage({
  subscriptionId: "sub",
  resourceGroupName: "rg1",
  virtualNetworkName: "vnet1",
});
console.log(usage.value);
```

## Operations (17)

- `VirtualNetworks_ListAll` (SDK `listAllVirtualNetworks`, MCP `virtual_networks_list_all`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks`: gets all virtual networks in a subscription.
- `VirtualNetworks_List` (`listVirtualNetworks`, `virtual_networks_list`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks`: gets all virtual networks in a resource group.
- `VirtualNetworks_Get` (`getVirtualNetwork`, `virtual_networks_get`) — `GET .../virtualNetworks/{virtualNetworkName}`: gets one virtual network.
- `VirtualNetworks_CreateOrUpdate` (`createOrUpdateVirtualNetwork`, `virtual_networks_create_or_update`) — `PUT .../virtualNetworks/{virtualNetworkName}`: creates or updates a virtual network.
- `VirtualNetworks_UpdateTags` (`updateVirtualNetworkTags`, `virtual_networks_update_tags`) — `PATCH .../virtualNetworks/{virtualNetworkName}`: updates the tags of a virtual network.
- `VirtualNetworks_Delete` (`deleteVirtualNetwork`, `virtual_networks_delete`) — `DELETE .../virtualNetworks/{virtualNetworkName}`: deletes a virtual network.
- `VirtualNetworks_CheckIPAddressAvailability` (`checkIPAddressAvailability`, `virtual_networks_check_ip_address_availability`) — `GET .../virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability`: checks whether a private IP address is available.
- `VirtualNetworks_ListUsage` (`listVirtualNetworkUsage`, `virtual_networks_list_usage`) — `GET .../virtualNetworks/{virtualNetworkName}/usages`: lists usage statistics.
- `Subnets_List` (`listSubnets`, `subnets_list`) — `GET .../virtualNetworks/{virtualNetworkName}/subnets`: gets all subnets in a virtual network.
- `Subnets_Get` (`getSubnet`, `subnets_get`) — `GET .../subnets/{subnetName}`: gets the specified subnet.
- `Subnets_CreateOrUpdate` (`createOrUpdateSubnet`, `subnets_create_or_update`) — `PUT .../subnets/{subnetName}`: creates or updates a subnet.
- `Subnets_Delete` (`deleteSubnet`, `subnets_delete`) — `DELETE .../subnets/{subnetName}`: deletes the specified subnet.
- `Subnets_PrepareNetworkPolicies` (`prepareNetworkPolicies`, `subnets_prepare_network_policies`) — `POST .../subnets/{subnetName}/PrepareNetworkPolicies`: prepares a subnet by applying network intent policies.
- `VirtualNetworkPeerings_List` (`listVirtualNetworkPeerings`, `virtual_network_peerings_list`) — `GET .../virtualNetworkPeerings`: gets all peerings in a virtual network.
- `VirtualNetworkPeerings_Get` (`getVirtualNetworkPeering`, `virtual_network_peerings_get`) — `GET .../virtualNetworkPeerings/{virtualNetworkPeeringName}`: gets the specified peering.
- `VirtualNetworkPeerings_CreateOrUpdate` (`createOrUpdateVirtualNetworkPeering`, `virtual_network_peerings_create_or_update`) — `PUT .../virtualNetworkPeerings/{virtualNetworkPeeringName}`: creates or updates a peering.
- `VirtualNetworkPeerings_Delete` (`deleteVirtualNetworkPeering`, `virtual_network_peerings_delete`) — `DELETE .../virtualNetworkPeerings/{virtualNetworkPeeringName}`: deletes the specified peering.

Each row's path starts after `https://management.azure.com/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/`; `...` stands for that prefix. The first operation is the exception, because it is scoped to the subscription.

## Failures to expect

- A non-2xx response throws `ApiError` with a `status` and a `body`. 429, 502, 503 and 504 are retried twice first; other 4xx responses are not retried.
- Each attempt times out after 15 seconds, and a caller `signal` can cancel the request.
- The MCP handlers never throw: they return `{ isError: true }` with the message, prefixed by the HTTP status when there is one.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-virtualnetwork-2018-12-01-swagger/`. The tests use a mock `fetch` and make no network calls.
