/**
 * Operation table of the AWS Network Firewall API (2020-11-12).
 *
 * Every OpenAPI operation is one short row: operation id, one-line
 * description and a flag for the paginated reads. The SDK endpoints, the MCP
 * tools and the parity tests are all derived from these rows, so the surface
 * cannot drift between them.
 */

/** `[operationId, description, paginated]` rows, in documented order. */
export const ROWS = [
  ["AssociateFirewallPolicy", "Associates a firewall policy with a firewall."],
  ["AssociateSubnets", "Associates the specified VPC subnets with a firewall."],
  ["CreateFirewall", "Creates a firewall and its accompanying status object."],
  ["CreateFirewallPolicy", "Creates a firewall policy."],
  ["CreateRuleGroup", "Creates a stateless or stateful rule group."],
  ["CreateTLSInspectionConfiguration", "Creates a TLS inspection configuration."],
  ["DeleteFirewall", "Deletes the specified firewall and its status."],
  ["DeleteFirewallPolicy", "Deletes the specified firewall policy."],
  ["DeleteResourcePolicy", "Deletes a resource policy."],
  ["DeleteRuleGroup", "Deletes the specified rule group."],
  ["DeleteTLSInspectionConfiguration", "Deletes the specified TLS inspection configuration."],
  ["DescribeFirewall", "Returns the data objects for the specified firewall."],
  ["DescribeFirewallPolicy", "Returns the data objects for the specified firewall policy."],
  ["DescribeLoggingConfiguration", "Returns the logging configuration of a firewall."],
  ["DescribeResourcePolicy", "Retrieves a resource policy."],
  ["DescribeRuleGroup", "Returns the data objects for the specified rule group."],
  ["DescribeRuleGroupMetadata", "Returns high-level metadata about a rule group."],
  ["DescribeTLSInspectionConfiguration", "Returns the data objects for a TLS inspection configuration."],
  ["DisassociateSubnets", "Removes the specified subnet associations from a firewall."],
  ["ListFirewallPolicies", "Retrieves metadata for the firewall policies you defined.", 1],
  ["ListFirewalls", "Retrieves metadata for the firewalls you defined.", 1],
  ["ListRuleGroups", "Retrieves metadata for the rule groups you defined.", 1],
  ["ListTLSInspectionConfigurations", "Retrieves metadata for the TLS inspection configurations.", 1],
  ["ListTagsForResource", "Retrieves the tags associated with the specified resource.", 1],
  ["PutResourcePolicy", "Creates or updates an IAM policy for a rule group or firewall policy."],
  ["TagResource", "Adds the specified tags to the specified resource."],
  ["UntagResource", "Removes the tags with the specified keys from a resource."],
  ["UpdateFirewallDeleteProtection", "Modifies the delete protection flag of a firewall."],
  ["UpdateFirewallDescription", "Modifies the description of a firewall."],
  ["UpdateFirewallEncryptionConfiguration", "Updates the encryption configuration of a firewall."],
  ["UpdateFirewallPolicy", "Updates the properties of a firewall policy."],
  ["UpdateFirewallPolicyChangeProtection", "Modifies the policy change protection flag of a firewall."],
  ["UpdateLoggingConfiguration", "Sets the logging configuration for a firewall."],
  ["UpdateRuleGroup", "Updates the rule settings for a rule group."],
  ["UpdateSubnetChangeProtection", "Modifies the subnet change protection flag of a firewall."],
  ["UpdateTLSInspectionConfiguration", "Updates a TLS inspection configuration."],
] as const;

/** Operation id of every row. */
export type OperationId = (typeof ROWS)[number][0];
