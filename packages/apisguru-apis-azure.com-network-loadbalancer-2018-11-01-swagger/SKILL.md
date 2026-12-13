---
name: apisguru-apis-azure-com-network-loadbalancer-2018-11-01-swagger
description: Call the Azure NetworkManagementClient load balancer API (version 2018-11-01, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-loadbalancer-2018-11-01-swagger. Use when a task mentions NetworkManagementClient, Azure load balancers, backend address pools, inbound NAT rules, probes or load balancing rules.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure load balancer management API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases that should bring you here (each one maps to a real operation):

- "list every load balancer in my Azure subscription" or "which load balancers exist in resource group rg1" → `LoadBalancers_ListAll`, `LoadBalancers_List`
- "show me the settings of load balancer lb1" or "delete load balancer lb1" → `LoadBalancers_Get`, `LoadBalancers_Delete`
- "create a load balancer with a Standard SKU" or "add a tag to load balancer lb1" → `LoadBalancers_CreateOrUpdate`, `LoadBalancers_UpdateTags`
- "what backend address pools does lb1 have" or "inspect backend pool be1" → `LoadBalancerBackendAddressPools_List`, `LoadBalancerBackendAddressPools_Get`
- "list the frontend IP configurations of lb1" or "which private IP does the frontend use" → `LoadBalancerFrontendIPConfigurations_List`, `LoadBalancerFrontendIPConfigurations_Get`
- "show the inbound NAT rules on lb1" or "open a NAT rule for port 3389" or "remove NAT rule natRule1.1" → `InboundNatRules_List`, `InboundNatRules_CreateOrUpdate`, `InboundNatRules_Delete`
- "which load balancing rules point at this probe" or "inspect rule1" → `LoadBalancerLoadBalancingRules_List`, `LoadBalancerLoadBalancingRules_Get`
- "what network interfaces are attached to lb1" → `LoadBalancerNetworkInterfaces_List`
- "list the outbound rules" or "show outbound rule rule1" → `LoadBalancerOutboundRules_List`, `LoadBalancerOutboundRules_Get`
- "is the health probe up" or "show probe1" → `LoadBalancerProbes_List`, `LoadBalancerProbes_Get`

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-loadbalancer-2018-11-01-swagger/src/client.ts`. Create it with `createClient({ accessToken })` or `new OrchidClient(options)`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-loadbalancer-2018-11-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema. Tool names use snake case, for example `load_balancers_list_all` or `load_balancer_probes_get`.
3. Base URL: `https://management.azure.com`. Pass `subscriptionId`, and for one load balancer also `resourceGroupName` and `loadBalancerName`.
4. Authentication: OAuth 2.0 (`azure_auth`, scope `user_impersonation`). Send the token as `accessToken`, or supply an `accessTokenProvider` function if the token has to be refreshed.
5. Errors: a failed HTTP call throws `ApiError`, which carries `status` and `body`. MCP handlers return `{ isError: true }` with the message as text instead.

## Operations (21)

- `LoadBalancers_ListAll` (`load_balancers_list_all`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers`: Gets all the load balancers in a subscription.
- `LoadBalancers_List` (`load_balancers_list`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers`: Gets all the load balancers in a resource group.
- `LoadBalancers_Get` (`load_balancers_get`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Gets the specified load balancer.
- `LoadBalancers_CreateOrUpdate` (`load_balancers_create_or_update`) — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Creates or updates a load balancer.
- `LoadBalancers_Delete` (`load_balancers_delete`) — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Deletes the specified load balancer.
- `LoadBalancers_UpdateTags` (`load_balancers_update_tags`) — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Updates a load balancer tags.
- `LoadBalancerBackendAddressPools_List` (`load_balancer_backend_address_pools_list`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools`: Gets all the load balancer backed address pools.
- `LoadBalancerBackendAddressPools_Get` (`load_balancer_backend_address_pools_get`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}`: Gets load balancer backend address pool.
- `LoadBalancerFrontendIPConfigurations_List` (`load_balancer_frontend_ip_configurations_list`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations`: Gets all the load balancer frontend IP configurations.
- `LoadBalancerFrontendIPConfigurations_Get` (`load_balancer_frontend_ip_configurations_get`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}`: Gets load balancer frontend IP configuration.
- `InboundNatRules_List` (`inbound_nat_rules_list`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules`: Gets all the inbound nat rules in a load balancer.
- `InboundNatRules_Get` (`inbound_nat_rules_get`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`: Gets the specified load balancer inbound nat rule.
- `InboundNatRules_CreateOrUpdate` (`inbound_nat_rules_create_or_update`) — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`: Creates or updates a load balancer inbound nat rule.
- `InboundNatRules_Delete` (`inbound_nat_rules_delete`) — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`: Deletes the specified load balancer inbound nat rule.
- `LoadBalancerLoadBalancingRules_List` (`load_balancer_load_balancing_rules_list`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules`: Gets all the load balancing rules in a load balancer.
- `LoadBalancerLoadBalancingRules_Get` (`load_balancer_load_balancing_rules_get`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}`: Gets the specified load balancer load balancing rule.
- `LoadBalancerNetworkInterfaces_List` (`load_balancer_network_interfaces_list`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/networkInterfaces`: Gets associated load balancer network interfaces.
- `LoadBalancerOutboundRules_List` (`load_balancer_outbound_rules_list`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/outboundRules`: Gets all the outbound rules in a load balancer.
- `LoadBalancerOutboundRules_Get` (`load_balancer_outbound_rules_get`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/outboundRules/{outboundRuleName}`: Gets the specified load balancer outbound rule.
- `LoadBalancerProbes_List` (`load_balancer_probes_list`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes`: Gets all the load balancer probes.
- `LoadBalancerProbes_Get` (`load_balancer_probes_get`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}`: Gets load balancer probe.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-loadbalancer-2018-11-01-swagger/`.
