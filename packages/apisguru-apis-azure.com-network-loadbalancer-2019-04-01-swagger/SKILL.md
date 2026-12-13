---
name: apisguru-apis-azure-com-network-loadbalancer-2019-04-01-swagger
description: Call the NetworkManagementClient API (version 2019-04-01, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-loadbalancer-2019-04-01-swagger. Use when a task mentions NetworkManagementClient or operations such as LoadBalancersListAll, LoadBalancersList, LoadBalancersGet.
---

# NetworkManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Azure Load Balancer API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Reach for this package when a request sounds like one of these:

- "List every load balancer in my Azure subscription." → `loadBalancersListAll` / `load_balancers_list_all`
- "Which load balancers are in this resource group?" → `loadBalancersList` / `load_balancers_list`
- "Show me the details of the load balancer called `lb1`." → `loadBalancersGet` / `load_balancers_get`
- "Create a load balancer, or replace its settings." → `loadBalancersCreateOrUpdate` / `load_balancers_create_or_update`
- "Add or change tags on a load balancer." → `loadBalancersUpdateTags` / `load_balancers_update_tags`
- "Delete this load balancer." → `loadBalancersDelete` / `load_balancers_delete`
- "Which backend address pools does the load balancer have?" → `loadBalancerBackendAddressPoolsList` / `load_balancer_backend_address_pools_list`
- "Inspect one backend address pool." → `loadBalancerBackendAddressPoolsGet` / `load_balancer_backend_address_pools_get`
- "What frontend IP configurations are attached?" → `loadBalancerFrontendIPConfigurationsList` / `load_balancer_frontend_ip_configurations_list`
- "Inspect one frontend IP configuration." → `loadBalancerFrontendIPConfigurationsGet` / `load_balancer_frontend_ip_configurations_get`
- "Show the inbound NAT rules of the load balancer." → `inboundNatRulesList` / `inbound_nat_rules_list`
- "Read, create, or delete one inbound NAT rule." → `inboundNatRulesGet`, `inboundNatRulesCreateOrUpdate`, `inboundNatRulesDelete` / `inbound_nat_rules_get`, `inbound_nat_rules_create_or_update`, `inbound_nat_rules_delete`
- "What load balancing rules route traffic?" → `loadBalancerLoadBalancingRulesList` / `load_balancer_load_balancing_rules_list`
- "Inspect one load balancing rule." → `loadBalancerLoadBalancingRulesGet` / `load_balancer_load_balancing_rules_get`
- "Which network interfaces are attached to the load balancer?" → `loadBalancerNetworkInterfacesList` / `load_balancer_network_interfaces_list`
- "List or inspect outbound rules." → `loadBalancerOutboundRulesList`, `loadBalancerOutboundRulesGet` / `load_balancer_outbound_rules_list`, `load_balancer_outbound_rules_get`
- "Show the health probes, or one probe's port and path." → `loadBalancerProbesList`, `loadBalancerProbesGet` / `load_balancer_probes_list`, `load_balancer_probes_get`

Do not use it for other Azure services: this package covers only the `Microsoft.Network/loadBalancers` resources of API version `2019-04-01`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-loadbalancer-2019-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id). Construct it with `new OrchidClient({ accessToken })` or `createClient({ accessToken })`.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-loadbalancer-2019-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `MCP_SERVER.callTool(name, input)` runs one.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azure_auth`). Pass an Azure AD access token as `accessToken`; the client sends it as `Authorization: Bearer <token>`.

Every call needs `subscriptionId`. Operations on a load balancer also need `resourceGroupName` and `loadBalancerName`, and item operations add the child resource name. MCP tools take that child name as `name`.

## Operations (21)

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
- `LoadBalancerOutboundRulesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/outboundRules`: Gets all the outbound rules in a load balancer.
- `LoadBalancerOutboundRulesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/outboundRules/{outboundRuleName}`: Gets the specified load balancer outbound rule.
- `LoadBalancerProbesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes`: Gets all the load balancer probes.
- `LoadBalancerProbesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}`: Gets load balancer probe.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-loadbalancer-2019-04-01-swagger/`.
