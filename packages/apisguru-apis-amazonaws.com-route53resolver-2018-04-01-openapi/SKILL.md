---
name: apisguru-apis-amazonaws-com-route53resolver-2018-04-01-openapi
description: Call the Amazon Route 53 Resolver API (version 2018-04-01, 68 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-route53resolver-2018-04-01-openapi. Use when a task mentions Amazon Route 53 Resolver or operations such as AssociateFirewallRuleGroup, AssociateResolverEndpointIpAddress, AssociateResolverQueryLogConfig.
---

# Amazon Route 53 Resolver

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Route 53 Resolver API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-route53resolver-2018-04-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-route53resolver-2018-04-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://route53resolver.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 68 shown)

- `AssociateFirewallRuleGroup` — `POST /#X-Amz-Target=Route53Resolver.AssociateFirewallRuleGroup`: Associates a FirewallRuleGroup with a VPC, to provide DNS filtering for the VPC.
- `AssociateResolverEndpointIpAddress` — `POST /#X-Amz-Target=Route53Resolver.AssociateResolverEndpointIpAddress`: Adds IP addresses to an inbound or an outbound Resolver endpoint.
- `AssociateResolverQueryLogConfig` — `POST /#X-Amz-Target=Route53Resolver.AssociateResolverQueryLogConfig`: Associates an Amazon VPC with a specified query logging configuration.
- `AssociateResolverRule` — `POST /#X-Amz-Target=Route53Resolver.AssociateResolverRule`: Associates a Resolver rule with a VPC.
- `CreateFirewallDomainList` — `POST /#X-Amz-Target=Route53Resolver.CreateFirewallDomainList`: Creates an empty firewall domain list for use in DNS Firewall rules.
- `CreateFirewallRule` — `POST /#X-Amz-Target=Route53Resolver.CreateFirewallRule`: Creates a single DNS Firewall rule in the specified rule group, using the specified domain list.
- `CreateFirewallRuleGroup` — `POST /#X-Amz-Target=Route53Resolver.CreateFirewallRuleGroup`: Creates an empty DNS Firewall rule group for filtering DNS network traffic in a VPC.
- `CreateOutpostResolver` — `POST /#X-Amz-Target=Route53Resolver.CreateOutpostResolver`: Creates an Route 53 Resolver on an Outpost.
- `CreateResolverEndpoint` — `POST /#X-Amz-Target=Route53Resolver.CreateResolverEndpoint`: Creates a Resolver endpoint.
- `CreateResolverQueryLogConfig` — `POST /#X-Amz-Target=Route53Resolver.CreateResolverQueryLogConfig`: Creates a Resolver query logging configuration, which defines where you want Resolver to save DNS…
- `CreateResolverRule` — `POST /#X-Amz-Target=Route53Resolver.CreateResolverRule`: For DNS queries that originate in your VPCs, specifies which Resolver endpoint the queries pass…
- `DeleteFirewallDomainList` — `POST /#X-Amz-Target=Route53Resolver.DeleteFirewallDomainList`: Deletes the specified domain list.
- `DeleteFirewallRule` — `POST /#X-Amz-Target=Route53Resolver.DeleteFirewallRule`: Deletes the specified firewall rule.
- `DeleteFirewallRuleGroup` — `POST /#X-Amz-Target=Route53Resolver.DeleteFirewallRuleGroup`: Deletes the specified firewall rule group.
- `DeleteOutpostResolver` — `POST /#X-Amz-Target=Route53Resolver.DeleteOutpostResolver`: Deletes a Resolver on the Outpost.
- `DeleteResolverEndpoint` — `POST /#X-Amz-Target=Route53Resolver.DeleteResolverEndpoint`: Deletes a Resolver endpoint.
- `DeleteResolverQueryLogConfig` — `POST /#X-Amz-Target=Route53Resolver.DeleteResolverQueryLogConfig`: Deletes a query logging configuration.
- `DeleteResolverRule` — `POST /#X-Amz-Target=Route53Resolver.DeleteResolverRule`: Deletes a Resolver rule.
- `DisassociateFirewallRuleGroup` — `POST /#X-Amz-Target=Route53Resolver.DisassociateFirewallRuleGroup`: Disassociates a FirewallRuleGroup from a VPC, to remove DNS filtering from the VPC.
- `DisassociateResolverEndpointIpAddress` — `POST /#X-Amz-Target=Route53Resolver.DisassociateResolverEndpointIpAddress`: Removes IP addresses from an inbound or an outbound Resolver endpoint.
- `DisassociateResolverQueryLogConfig` — `POST /#X-Amz-Target=Route53Resolver.DisassociateResolverQueryLogConfig`: Disassociates a VPC from a query logging configuration.
- `DisassociateResolverRule` — `POST /#X-Amz-Target=Route53Resolver.DisassociateResolverRule`: Removes the association between a specified Resolver rule and a specified VPC.
- `GetFirewallConfig` — `POST /#X-Amz-Target=Route53Resolver.GetFirewallConfig`: Retrieves the configuration of the firewall behavior provided by DNS Firewall for a single VPC…
- `GetFirewallDomainList` — `POST /#X-Amz-Target=Route53Resolver.GetFirewallDomainList`: Retrieves the specified firewall domain list.
- `GetFirewallRuleGroup` — `POST /#X-Amz-Target=Route53Resolver.GetFirewallRuleGroup`: Retrieves the specified firewall rule group.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-route53resolver-2018-04-01-openapi/`.
