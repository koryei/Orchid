---
name: apisguru-apis-amazonaws-com-elasticloadbalancing-2012-06-0-c3f34
description: Call the Elastic Load Balancing API (version 2012-06-01, 58 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-elasticloadbalancing-2012-06-01-openapi. Use when a task mentions Elastic Load Balancing or operations such as GETAddTags, POSTAddTags, GETApplySecurityGroupsToLoadBalancer.
---

# Elastic Load Balancing

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Elastic Load Balancing API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-elasticloadbalancing-2012-06-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-elasticloadbalancing-2012-06-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://elasticloadbalancing.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 58 shown)

- `GETAddTags` — `GET /#Action=AddTags`: Adds the specified tags to the specified load balancer.
- `POSTAddTags` — `POST /#Action=AddTags`: Adds the specified tags to the specified load balancer.
- `GETApplySecurityGroupsToLoadBalancer` — `GET /#Action=ApplySecurityGroupsToLoadBalancer`: Associates one or more security groups with your load balancer in a virtual private cloud (VPC).
- `POSTApplySecurityGroupsToLoadBalancer` — `POST /#Action=ApplySecurityGroupsToLoadBalancer`: Associates one or more security groups with your load balancer in a virtual private cloud (VPC).
- `GETAttachLoadBalancerToSubnets` — `GET /#Action=AttachLoadBalancerToSubnets`: Adds one or more subnets to the set of configured subnets for the specified load balancer.
- `POSTAttachLoadBalancerToSubnets` — `POST /#Action=AttachLoadBalancerToSubnets`: Adds one or more subnets to the set of configured subnets for the specified load balancer.
- `GETConfigureHealthCheck` — `GET /#Action=ConfigureHealthCheck`: Specifies the health check settings to use when evaluating the health state of your EC2 instances.
- `POSTConfigureHealthCheck` — `POST /#Action=ConfigureHealthCheck`: Specifies the health check settings to use when evaluating the health state of your EC2 instances.
- `GETCreateAppCookieStickinessPolicy` — `GET /#Action=CreateAppCookieStickinessPolicy`: Generates a stickiness policy with sticky session lifetimes that follow that of an…
- `POSTCreateAppCookieStickinessPolicy` — `POST /#Action=CreateAppCookieStickinessPolicy`: Generates a stickiness policy with sticky session lifetimes that follow that of an…
- `GETCreateLBCookieStickinessPolicy` — `GET /#Action=CreateLBCookieStickinessPolicy`: Generates a stickiness policy with sticky session lifetimes controlled by the lifetime of the…
- `POSTCreateLBCookieStickinessPolicy` — `POST /#Action=CreateLBCookieStickinessPolicy`: Generates a stickiness policy with sticky session lifetimes controlled by the lifetime of the…
- `GETCreateLoadBalancer` — `GET /#Action=CreateLoadBalancer`: Creates a Classic Load Balancer.
- `POSTCreateLoadBalancer` — `POST /#Action=CreateLoadBalancer`: Creates a Classic Load Balancer.
- `GETCreateLoadBalancerListeners` — `GET /#Action=CreateLoadBalancerListeners`: Creates one or more listeners for the specified load balancer.
- `POSTCreateLoadBalancerListeners` — `POST /#Action=CreateLoadBalancerListeners`: Creates one or more listeners for the specified load balancer.
- `GETCreateLoadBalancerPolicy` — `GET /#Action=CreateLoadBalancerPolicy`: Creates a policy with the specified attributes for the specified load balancer.
- `POSTCreateLoadBalancerPolicy` — `POST /#Action=CreateLoadBalancerPolicy`: Creates a policy with the specified attributes for the specified load balancer.
- `GETDeleteLoadBalancer` — `GET /#Action=DeleteLoadBalancer`: Deletes the specified load balancer.
- `POSTDeleteLoadBalancer` — `POST /#Action=DeleteLoadBalancer`: Deletes the specified load balancer.
- `GETDeleteLoadBalancerListeners` — `GET /#Action=DeleteLoadBalancerListeners`: Deletes the specified listeners from the specified load balancer.
- `POSTDeleteLoadBalancerListeners` — `POST /#Action=DeleteLoadBalancerListeners`: Deletes the specified listeners from the specified load balancer.
- `GETDeleteLoadBalancerPolicy` — `GET /#Action=DeleteLoadBalancerPolicy`: Deletes the specified policy from the specified load balancer.
- `POSTDeleteLoadBalancerPolicy` — `POST /#Action=DeleteLoadBalancerPolicy`: Deletes the specified policy from the specified load balancer.
- `GETDeregisterInstancesFromLoadBalancer` — `GET /#Action=DeregisterInstancesFromLoadBalancer`: Deregisters the specified instances from the specified load balancer.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-elasticloadbalancing-2012-06-01-openapi/`.
