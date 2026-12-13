---
name: apisguru-apis-azure-com-network-loadbalancer-2017-08-01-swagger
description: Call the NetworkManagementClient API (version 2017-08-01, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-loadbalancer-2017-08-01-swagger. Use when a task mentions NetworkManagementClient, Azure load balancers, backend address pools, frontend IP configurations, inbound NAT rules, load balancing rules or probes.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use this package when a task needs to read or change Azure load balancers through the Network management API and you want a typed client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should trigger it:

- "List every load balancer in my subscription." → `load_balancers_list_all`
- "Which load balancers are in resource group `rg1`?" → `load_balancers_list`
- "Show me the load balancer `lb`." → `load_balancers_get`
- "Create or update a load balancer with this JSON." → `load_balancers_create_or_update`
- "Delete the load balancer `lb`." → `load_balancers_delete`
- "What backend address pools does `lb` have?" → `load_balancer_backend_address_pools_list`
- "Get backend pool `be1` of `lb`." → `load_balancer_backend_address_pools_get`
- "List the frontend IP configurations of `lb`." → `load_balancer_frontend_ip_configurations_list`
- "Show frontend IP configuration `fe1`." → `load_balancer_frontend_ip_configurations_get`
- "List the inbound NAT rules of `lb`." → `inbound_nat_rules_list`
- "Add an inbound NAT rule forwarding port 3390 to 3389." → `inbound_nat_rules_create_or_update`
- "Delete inbound NAT rule `natRule1.1`." → `inbound_nat_rules_delete`
- "Inspect inbound NAT rule `natRule1.1`." → `inbound_nat_rules_get`
- "List the load balancing rules of `lb`." → `load_balancer_load_balancing_rules_list`
- "Show load balancing rule `rule1`." → `load_balancer_load_balancing_rules_get`
- "Which network interfaces are attached to `lb`?" → `load_balancer_network_interfaces_list`
- "List the health probes of `lb`." → `load_balancer_probes_list`
- "Show probe `probe1`." → `load_balancer_probes_get`

Do not use it for other Azure services (virtual networks, public IP addresses, network interfaces as standalone resources): this document only covers load balancers and their child resources.

## How to use it

1. SDK: the client lives in `src/client.ts`. Create it with `createClient(options)` or `new OrchidClient(options)`. `SDK_ENDPOINTS` lists every operation as `{ method, path, operationId }`.
2. MCP: the tools live in `src/mcp.ts`. `MCP_TOOLS` holds one tool per operation, each with a strict Zod input schema and a handler that calls the SDK. `MCP_SERVER` is a ready server; `createMcpTools(client)` and `createMcpServer(client)` bind the tools to your own client.
3. Base URL: `https://management.azure.com`. Override it with the `baseUrl` option.
4. Authentication: OAuth 2.0 via the `azure_auth` security scheme (scope `user_impersonation`). Pass `accessToken`, or an `auth` token source with a `refresh` method so that a `401` can be retried with a fresh token.
5. Subscription: pass `subscriptionId` to the client once, or per call. Every path starts with `/subscriptions/{subscriptionId}`.
6. Child resources: operations on a pool, configuration, rule or probe take the child name as `childResourceName`.

## Operations (18)

- `LoadBalancers_ListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers`: Gets all the load balancers in a subscription.
- `LoadBalancers_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers`: Gets all the load balancers in a resource group.
- `LoadBalancers_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Gets the specified load balancer. Accepts `expand`.
- `LoadBalancers_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Creates or updates a load balancer.
- `LoadBalancers_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`: Deletes the specified load balancer.
- `LoadBalancerBackendAddressPools_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools`: Gets all the load balancer backend address pools.
- `LoadBalancerBackendAddressPools_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}`: Gets one load balancer backend address pool.
- `LoadBalancerFrontendIPConfigurations_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations`: Gets all the load balancer frontend IP configurations.
- `LoadBalancerFrontendIPConfigurations_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}`: Gets one load balancer frontend IP configuration.
- `InboundNatRules_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules`: Gets all the inbound NAT rules in a load balancer.
- `InboundNatRules_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`: Gets the specified load balancer inbound NAT rule. Accepts `expand`.
- `InboundNatRules_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`: Creates or updates a load balancer inbound NAT rule.
- `InboundNatRules_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`: Deletes the specified load balancer inbound NAT rule.
- `LoadBalancerLoadBalancingRules_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules`: Gets all the load balancing rules in a load balancer.
- `LoadBalancerLoadBalancingRules_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}`: Gets the specified load balancer load balancing rule.
- `LoadBalancerNetworkInterfaces_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/networkInterfaces`: Gets the network interfaces associated with a load balancer.
- `LoadBalancerProbes_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes`: Gets all the load balancer probes.
- `LoadBalancerProbes_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}`: Gets one load balancer probe.

## Things to know

- Every request sends `api-version` (default `2017-08-01`) and, when a token is set, an `Authorization: Bearer` header.
- `429`, `502`, `503` and `504` responses are retried twice by default, waiting for `Retry-After` when the service sends it. A `401` triggers one shared token refresh if the client has a refresh handler.
- Errors are thrown as `ApiError` (with `status`, `body` and `retryAfterMs`), `TimeoutError` or `SecurityError`. In MCP, they come back as `isError: true` with the status as a prefix, for example `401: HTTP 401 ...`.
- Path parameters are URL-encoded and checked: empty values, control characters, backslashes and dot segments are refused.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-loadbalancer-2017-08-01-swagger/`, or `bun run typecheck` for the strict TypeScript build.
