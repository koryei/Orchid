---
name: apisguru-apis-azure-com-network-loadbalancer-2017-11-01-swagger
description: Call the NetworkManagementClient API (version 2017-11-01, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-loadbalancer-2017-11-01-swagger. Use when a task mentions NetworkManagementClient or operations such as LoadBalancersListAll, LoadBalancersList, LoadBalancersGet.
---

# NetworkManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Example requests that should lead you here:

- "List every load balancer in my subscription." → `load_balancers_list_all` (`LoadBalancersListAll`)
- "Which load balancers are in this resource group?" → `load_balancers_list` (`LoadBalancersList`)
- "Show me one load balancer, with its expanded properties." → `load_balancers_get` (`LoadBalancersGet`)
- "Create a load balancer, or replace the existing one." → `load_balancers_create_or_update` (`LoadBalancersCreateOrUpdate`)
- "Add a tag to this load balancer." → `load_balancers_update_tags` (`LoadBalancersUpdateTags`)
- "Delete this load balancer." → `load_balancers_delete` (`LoadBalancersDelete`)
- "Which backend address pools does this load balancer have?" → `backend_address_pools_list` (`LoadBalancerBackendAddressPoolsList`)
- "Show the frontend IP configurations of this load balancer." → `frontend_ip_configurations_list` (`LoadBalancerFrontendIPConfigurationsList`)
- "List the inbound NAT rules on this load balancer." → `inbound_nat_rules_list` (`InboundNatRulesList`)
- "Create or update an inbound NAT rule." → `inbound_nat_rules_create_or_update` (`InboundNatRulesCreateOrUpdate`)
- "What load balancing rules are attached to this load balancer?" → `load_balancing_rules_list` (`LoadBalancerLoadBalancingRulesList`)
- "Which network interfaces are behind this load balancer?" → `load_balancer_network_interfaces_list` (`LoadBalancerNetworkInterfacesList`)
- "Show the health probes of this load balancer." → `load_balancer_probes_list` (`LoadBalancerProbesList`)

Do not use it for other Azure services (virtual machines, storage, DNS) or for a different load balancer API version.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-loadbalancer-2017-11-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id). Create a client with `createClient(options)` and call a method such as `client.list({ subscriptionId, resourceGroupName })`.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-loadbalancer-2017-11-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema. `findTool("load_balancer_probes_get")` returns a single tool by name.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`). This package does not obtain tokens; pass an access token in the `headers` option, for example `{ Authorization: "Bearer <token>" }`.
5. Every request carries `api-version=2017-11-01`; override it with the `apiVersion` option.
6. Failures throw `ApiError` with `status` and `body`. The client retries `429`, `502`, `503` and `504` responses up to `maxRetries` times (2 by default).

## Operations (19)

- `LoadBalancersListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers`: Gets all the load balancers in a subscription.
- `LoadBalancersList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers`: Gets all the load balancers in a resource group.
- `LoadBalancersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Gets the specified load balancer.
- `LoadBalancersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Creates or updates a load balancer.
- `LoadBalancersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Deletes the specified load balancer.
- `LoadBalancersUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Updates a load balancer tags.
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

## Naming note

Child resources are addressed by a single `name` field in the SDK, not by their own parameter name. For example, `client.getProbe({ subscriptionId, resourceGroupName, loadBalancerName, name: "probe-lb" })` fills `{probeName}` in the path.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-loadbalancer-2017-11-01-swagger/`.
