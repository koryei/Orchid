---
name: apisguru-apis-azure-com-network-loadbalancer-2017-09-01-swagger
description: Call the Azure Network Load Balancer API (NetworkManagementClient, version 2017-09-01, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-loadbalancer-2017-09-01-swagger. Use when a task mentions NetworkManagementClient or load balancer operations such as LoadBalancers_ListAll, LoadBalancers_Get, or LoadBalancerProbes_List.
---

# NetworkManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Azure load balancer API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases, each mapped to a real operation:

- "list every load balancer in my subscription" → `LoadBalancers_ListAll` (`load_balancers_list_all`)
- "list the load balancers in resource group rg1" → `LoadBalancers_List` (`load_balancers_list`)
- "get load balancer lb" → `LoadBalancers_Get` (`load_balancers_get`)
- "create or update this load balancer" → `LoadBalancers_CreateOrUpdate` (`load_balancers_create_or_update`)
- "tag load balancer lb with env=prod" → `LoadBalancers_UpdateTags` (`load_balancers_update_tags`)
- "delete load balancer lb" → `LoadBalancers_Delete` (`load_balancers_delete`)
- "show the backend address pools of lb" → `LoadBalancerBackendAddressPools_List` and `LoadBalancerBackendAddressPools_Get`
- "which frontend IP configurations does lb have" → `LoadBalancerFrontendIPConfigurations_List` and `LoadBalancerFrontendIPConfigurations_Get`
- "list the inbound NAT rules", "add an inbound NAT rule", "remove an inbound NAT rule" → `InboundNatRules_List`, `InboundNatRules_CreateOrUpdate`, `InboundNatRules_Delete`
- "show the load balancing rules of lb" → `LoadBalancerLoadBalancingRules_List` and `LoadBalancerLoadBalancingRules_Get`
- "which network interfaces are behind lb" → `LoadBalancerNetworkInterfaces_List`
- "show the health probes of lb" → `LoadBalancerProbes_List` and `LoadBalancerProbes_Get`

Do not use it for other Azure services, or when the task never touches a load balancer.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-loadbalancer-2017-09-01-swagger/src/client.ts`. `OrchidClient` (or `createClient`) has one method per operation, and `SDK_ENDPOINTS` lists every operation as method, path and operation id.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-loadbalancer-2017-09-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `createMcpServer(client)` gives you `listTools()` and `callTool(name, input)`.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azure_auth`). Pass a bearer token as `accessToken`, either a string or a function that returns one; concurrent requests share a single refresh.
5. Subscription id: pass it to the constructor, or rely on the MCP tools, which take `subscriptionId` on every call.

Minimal SDK call:

```ts
import { OrchidClient } from "@orchid/apisguru-apis-azure.com-network-loadbalancer-2017-09-01-swagger";

const client = new OrchidClient({ subscriptionId: "subid", accessToken: "your-azure-access-token" });
const { value = [] } = await client.listAllLoadBalancers();
```

## Operations (19)

- `LoadBalancers_ListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers`: Gets all the load balancers in a subscription.
- `LoadBalancers_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers`: Gets all the load balancers in a resource group.
- `LoadBalancers_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Gets the specified load balancer.
- `LoadBalancers_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Creates or updates a load balancer.
- `LoadBalancers_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Deletes the specified load balancer.
- `LoadBalancers_UpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Updates the tags of a load balancer.
- `LoadBalancerBackendAddressPools_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools`: Gets all the backend address pools of a load balancer.
- `LoadBalancerBackendAddressPools_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}`: Gets one backend address pool.
- `LoadBalancerFrontendIPConfigurations_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations`: Gets all the frontend IP configurations of a load balancer.
- `LoadBalancerFrontendIPConfigurations_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}`: Gets one frontend IP configuration.
- `InboundNatRules_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules`: Gets all the inbound NAT rules in a load balancer.
- `InboundNatRules_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`: Gets the specified inbound NAT rule.
- `InboundNatRules_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`: Creates or updates an inbound NAT rule.
- `InboundNatRules_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`: Deletes an inbound NAT rule.
- `LoadBalancerLoadBalancingRules_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules`: Gets all the load balancing rules in a load balancer.
- `LoadBalancerLoadBalancingRules_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}`: Gets the specified load balancing rule.
- `LoadBalancerNetworkInterfaces_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/networkInterfaces`: Gets the network interfaces associated with a load balancer.
- `LoadBalancerProbes_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes`: Gets all the probes of a load balancer.
- `LoadBalancerProbes_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}`: Gets one probe.

## Things to watch

- Every call needs the `api-version` query parameter. The client sends `2017-09-01` unless you set `apiVersion`.
- Several operations are long running in Azure (create, update, delete). The client returns when Azure answers, not when the resource is ready.
- Failures throw `ApiError` with `status` and `body`. Through MCP they come back as `{ isError: true }` text that starts with the HTTP status.
- Path parameters are checked for traversal and header values for injection before a request leaves the process.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-loadbalancer-2017-09-01-swagger/`.
