---
name: apisguru-apis-amazonaws-com-elasticloadbalancingv2-2015-12-bdb66
description: Call the Elastic Load Balancing API (version 2015-12-01, 68 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-elasticloadbalancingv2-2015-12-01-openapi. Use when a task mentions Elastic Load Balancing or operations such as GETAddListenerCertificates, POSTAddListenerCertificates, GETAddTags.
---

# Elastic Load Balancing

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Elastic Load Balancing API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-elasticloadbalancingv2-2015-12-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-elasticloadbalancingv2-2015-12-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://elasticloadbalancing.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 68 shown)

- `GETAddListenerCertificates` — `GET /#Action=AddListenerCertificates`: Adds the specified SSL server certificate to the certificate list for the specified HTTPS or TLS…
- `POSTAddListenerCertificates` — `POST /#Action=AddListenerCertificates`: Adds the specified SSL server certificate to the certificate list for the specified HTTPS or TLS…
- `GETAddTags` — `GET /#Action=AddTags`: Adds the specified tags to the specified Elastic Load Balancing resource.
- `POSTAddTags` — `POST /#Action=AddTags`: Adds the specified tags to the specified Elastic Load Balancing resource.
- `GETCreateListener` — `GET /#Action=CreateListener`: Creates a listener for the specified Application Load Balancer, Network Load Balancer, or Gateway…
- `POSTCreateListener` — `POST /#Action=CreateListener`: Creates a listener for the specified Application Load Balancer, Network Load Balancer, or Gateway…
- `GETCreateLoadBalancer` — `GET /#Action=CreateLoadBalancer`: Creates an Application Load Balancer, Network Load Balancer, or Gateway Load Balancer.
- `POSTCreateLoadBalancer` — `POST /#Action=CreateLoadBalancer`: Creates an Application Load Balancer, Network Load Balancer, or Gateway Load Balancer.
- `GETCreateRule` — `GET /#Action=CreateRule`: Creates a rule for the specified listener.
- `POSTCreateRule` — `POST /#Action=CreateRule`: Creates a rule for the specified listener.
- `GETCreateTargetGroup` — `GET /#Action=CreateTargetGroup`: Creates a target group.
- `POSTCreateTargetGroup` — `POST /#Action=CreateTargetGroup`: Creates a target group.
- `GETDeleteListener` — `GET /#Action=DeleteListener`: Deletes the specified listener.
- `POSTDeleteListener` — `POST /#Action=DeleteListener`: Deletes the specified listener.
- `GETDeleteLoadBalancer` — `GET /#Action=DeleteLoadBalancer`: Deletes the specified Application Load Balancer, Network Load Balancer, or Gateway Load Balancer.
- `POSTDeleteLoadBalancer` — `POST /#Action=DeleteLoadBalancer`: Deletes the specified Application Load Balancer, Network Load Balancer, or Gateway Load Balancer.
- `GETDeleteRule` — `GET /#Action=DeleteRule`: Deletes the specified rule.
- `POSTDeleteRule` — `POST /#Action=DeleteRule`: Deletes the specified rule.
- `GETDeleteTargetGroup` — `GET /#Action=DeleteTargetGroup`: Deletes the specified target group.
- `POSTDeleteTargetGroup` — `POST /#Action=DeleteTargetGroup`: Deletes the specified target group.
- `GETDeregisterTargets` — `GET /#Action=DeregisterTargets`: Deregisters the specified targets from the specified target group.
- `POSTDeregisterTargets` — `POST /#Action=DeregisterTargets`: Deregisters the specified targets from the specified target group.
- `GETDescribeAccountLimits` — `GET /#Action=DescribeAccountLimits`: Describes the current Elastic Load Balancing resource limits for your Amazon Web Services account.
- `POSTDescribeAccountLimits` — `POST /#Action=DescribeAccountLimits`: Describes the current Elastic Load Balancing resource limits for your Amazon Web Services account.
- `GETDescribeListenerCertificates` — `GET /#Action=DescribeListenerCertificates`: Describes the default certificate and the certificate list for the specified HTTPS or TLS listener.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-elasticloadbalancingv2-2015-12-01-openapi/`.
