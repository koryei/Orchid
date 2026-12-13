---
name: apisguru-apis-azure-com-network-loadbalancer-2017-06-01-swagger
description: Call the NetworkManagementClient API (version 2017-06-01, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-loadbalancer-2017-06-01-swagger. Use when a task mentions NetworkManagementClient or operations such as LoadBalancersListAll, LoadBalancersList, LoadBalancersGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Concrete triggers, drawn from the API's real operations:

- "List every load balancer in my Azure subscription" → `listAllLoadBalancers` (MCP tool `load_balancers_list_all`).
- "Show the load balancers in resource group `rg1`" → `listLoadBalancers` (`load_balancers_list`).
- "Get load balancer `lb1`, including its child resources" → `getLoadBalancer` with `expand` (`load_balancers_get`).
- "Create or update a load balancer from this JSON" → `createOrUpdateLoadBalancer` (`load_balancers_create_or_update`).
- "Delete load balancer `lb1`" → `deleteLoadBalancer` (`load_balancers_delete`).
- "Which backend address pools does this load balancer have?" → `listBackendAddressPools`, or `getBackendAddressPool` for one by name.
- "What frontend IP configurations are attached?" → `listFrontendIPConfigurations`, or `getFrontendIPConfiguration` for one by name.
- "List the inbound NAT rules" / "add or change one inbound NAT rule" / "remove an inbound NAT rule" → `listInboundNatRules`, `getInboundNatRule`, `createOrUpdateInboundNatRule`, `deleteInboundNatRule`.
- "Show the load balancing rules" → `listLoadBalancingRules`, or `getLoadBalancingRule` for one by name.
- "Which network interfaces are behind this load balancer?" → `listLoadBalancerNetworkInterfaces`.
- "Check the health probes" → `listProbes`, or `getProbe` for one probe by name.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-loadbalancer-2017-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-loadbalancer-2017-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azure_auth`). Pass a bearer token with the `token` client option, or supply `getAuthHeader` if the token needs refreshing.
5. `subscriptionId` is required, either as a client option or per call. Every request also sends `api-version=2017-06-01`.
6. Failures with `429`, `502`, `503` or `504` are retried; other non-2xx responses throw an `ApiError` with `status` and `body`.

## Operations (18)

- `LoadBalancersListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers`: Gets all the load balancers in a subscription.
- `LoadBalancersList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers`: Gets all the load balancers in a resource group.
- `LoadBalancersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Gets the specified load balancer.
- `LoadBalancersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Creates or updates a load balancer.
- `LoadBalancersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Deletes the specified load balancer.
- `LoadBalancerBackendAddressPoolsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools`: Gets all the load balancer backed address pools.
- `LoadBalancerBackendAddressPoolsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}`: Gets load balancer backend address pool.
- `LoadBalancerFrontendIPConfigurationsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations`: Gets all the load balancer frontend IP configurations.
- `LoadBalancerFrontendIPConfigurationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}`: Gets load balancer frontend IP configuration.
- `InboundNatRulesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules`: Gets all the inbound nat rules in a load balancer.
- `InboundNatRulesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`: Gets the specified load balancer inbound nat rule.
- `InboundNatRulesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`: Creates or updates a load balancer inbound nat rule.
- `InboundNatRulesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`: Deletes the specified load balancer inbound nat rule.
- `LoadBalancerLoadBalancingRulesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules`: Gets all the load balancing rules in a load balancer.
- `LoadBalancerLoadBalancingRulesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}`: Gets the specified load balancer load balancing rule.
- `LoadBalancerNetworkInterfacesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/networkInterfaces`: Gets associated load balancer network interfaces.
- `LoadBalancerProbesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes`: Gets all the load balancer probes.
- `LoadBalancerProbesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}`: Gets load balancer probe.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-loadbalancer-2017-06-01-swagger/`.
