---
name: apisguru-apis-amazonaws-com-network-firewall-2020-11-12-openapi
description: Call the AWS Network Firewall API (version 2020-11-12, 36 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi. Use when a task mentions AWS Network Firewall or operations such as AssociateFirewallPolicy, AssociateSubnets, CreateFirewall.
---

# AWS Network Firewall

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Network Firewall API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://network-firewall.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 36 shown)

- `AssociateFirewallPolicy` — `POST /#X-Amz-Target=NetworkFirewall_20201112.AssociateFirewallPolicy`: Associates a FirewallPolicy to a Firewall .
- `AssociateSubnets` — `POST /#X-Amz-Target=NetworkFirewall_20201112.AssociateSubnets`: Associates the specified subnets in the Amazon VPC to the firewall.
- `CreateFirewall` — `POST /#X-Amz-Target=NetworkFirewall_20201112.CreateFirewall`: Creates an Network Firewall Firewall and accompanying FirewallStatus for a VPC.
- `CreateFirewallPolicy` — `POST /#X-Amz-Target=NetworkFirewall_20201112.CreateFirewallPolicy`: Creates the firewall policy for the firewall according to the specifications.
- `CreateRuleGroup` — `POST /#X-Amz-Target=NetworkFirewall_20201112.CreateRuleGroup`: Creates the specified stateless or stateful rule group, which includes the rules for network…
- `CreateTLSInspectionConfiguration` — `POST /#X-Amz-Target=NetworkFirewall_20201112.CreateTLSInspectionConfiguration`: Creates an Network Firewall TLS inspection configuration.
- `DeleteFirewall` — `POST /#X-Amz-Target=NetworkFirewall_20201112.DeleteFirewall`: Deletes the specified Firewall and its FirewallStatus .
- `DeleteFirewallPolicy` — `POST /#X-Amz-Target=NetworkFirewall_20201112.DeleteFirewallPolicy`: Deletes the specified FirewallPolicy .
- `DeleteResourcePolicy` — `POST /#X-Amz-Target=NetworkFirewall_20201112.DeleteResourcePolicy`: Deletes a resource policy that you created in a PutResourcePolicy request.
- `DeleteRuleGroup` — `POST /#X-Amz-Target=NetworkFirewall_20201112.DeleteRuleGroup`: Deletes the specified RuleGroup .
- `DeleteTLSInspectionConfiguration` — `POST /#X-Amz-Target=NetworkFirewall_20201112.DeleteTLSInspectionConfiguration`: Deletes the specified TLSInspectionConfiguration .
- `DescribeFirewall` — `POST /#X-Amz-Target=NetworkFirewall_20201112.DescribeFirewall`: Returns the data objects for the specified firewall.
- `DescribeFirewallPolicy` — `POST /#X-Amz-Target=NetworkFirewall_20201112.DescribeFirewallPolicy`: Returns the data objects for the specified firewall policy.
- `DescribeLoggingConfiguration` — `POST /#X-Amz-Target=NetworkFirewall_20201112.DescribeLoggingConfiguration`: Returns the logging configuration for the specified firewall.
- `DescribeResourcePolicy` — `POST /#X-Amz-Target=NetworkFirewall_20201112.DescribeResourcePolicy`: Retrieves a resource policy that you created in a PutResourcePolicy request.
- `DescribeRuleGroup` — `POST /#X-Amz-Target=NetworkFirewall_20201112.DescribeRuleGroup`: Returns the data objects for the specified rule group.
- `DescribeRuleGroupMetadata` — `POST /#X-Amz-Target=NetworkFirewall_20201112.DescribeRuleGroupMetadata`: High-level information about a rule group, returned by operations like create and describe.
- `DescribeTLSInspectionConfiguration` — `POST /#X-Amz-Target=NetworkFirewall_20201112.DescribeTLSInspectionConfiguration`: Returns the data objects for the specified TLS inspection configuration.
- `DisassociateSubnets` — `POST /#X-Amz-Target=NetworkFirewall_20201112.DisassociateSubnets`: Removes the specified subnet associations from the firewall.
- `ListFirewallPolicies` — `POST /#X-Amz-Target=NetworkFirewall_20201112.ListFirewallPolicies`: Retrieves the metadata for the firewall policies that you have defined.
- `ListFirewalls` — `POST /#X-Amz-Target=NetworkFirewall_20201112.ListFirewalls`: Retrieves the metadata for the firewalls that you have defined.
- `ListRuleGroups` — `POST /#X-Amz-Target=NetworkFirewall_20201112.ListRuleGroups`: Retrieves the metadata for the rule groups that you have defined.
- `ListTLSInspectionConfigurations` — `POST /#X-Amz-Target=NetworkFirewall_20201112.ListTLSInspectionConfigurations`: Retrieves the metadata for the TLS inspection configurations that you have defined.
- `ListTagsForResource` — `POST /#X-Amz-Target=NetworkFirewall_20201112.ListTagsForResource`: Retrieves the tags associated with the specified resource.
- `PutResourcePolicy` — `POST /#X-Amz-Target=NetworkFirewall_20201112.PutResourcePolicy`: Creates or updates an IAM policy for your rule group or firewall policy.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi/`.
