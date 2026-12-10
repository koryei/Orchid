/**
 * Semantic MCP server for Amazon Route 53 Resolver (2018-04-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  OPERATION_IDS,
  SERVICE_TARGET_PREFIX,
  Route53ResolverClient,
  type JsonObject,
  type OperationId,
} from "./client";

const resourceIdSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Opaque Resolver resource identifier, e.g. rslvr-in-0123456789abcdef0.");

const arnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Amazon Resource Name of a Resolver resource.");

const nameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Friendly name that identifies the resource in the Route 53 console.");

const creatorRequestIdSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Customer-chosen idempotency token; retries with the same token run once.");

const nextTokenSchema = z
  .string()
  .min(1)
  .describe("Opaque pagination token returned by a previous list call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(5000)
  .describe("Maximum number of results to return in this page.");

const prioritySchema = z
  .number()
  .int()
  .min(0)
  .describe("Processing order; rule groups and rules with lower numbers are evaluated first.");

const mutationProtectionSchema = z
  .enum(["ENABLED", "DISABLED"])
  .describe("When ENABLED the association cannot be modified or removed by accident.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag name."),
    Value: z.string().max(256).describe("Tag value."),
  })
  .describe("One tag applied to a Resolver resource.");

const tagListSchema = z
  .array(tagSchema)
  .max(200)
  .describe("Tags to apply to the resource.");

const tagKeyListSchema = z
  .array(z.string().min(1).max(128))
  .max(200)
  .describe("Tag keys to remove from the resource.");

const ipAddressUpdateSchema = z
  .object({
    IpId: resourceIdSchema.optional(),
    SubnetId: z.string().min(1).max(32).optional().describe("Subnet that contains the address."),
    Ip: z.string().min(7).max(36).optional().describe("New IPv4 address."),
    Ipv6: z.string().min(7).max(39).optional().describe("New IPv6 address."),
  })
  .describe("IP address to add to or remove from an endpoint.");

const ipAddressRequestSchema = z
  .object({
    SubnetId: z.string().min(1).max(32).describe("Subnet that contains the address."),
    Ip: z.string().min(7).max(36).optional().describe("IPv4 address for DNS queries."),
    Ipv6: z.string().min(7).max(39).optional().describe("IPv6 address for DNS queries."),
  })
  .describe("IP address requested for a new Resolver endpoint.");

const ipAddressesRequestSchema = z
  .array(ipAddressRequestSchema)
  .min(1)
  .max(20)
  .describe("Subnets and IP addresses the endpoint will use.");

const updateIpAddressesSchema = z
  .array(
    z
      .object({
        IpId: resourceIdSchema,
        Ipv6: z.string().min(7).max(39).describe("IPv6 address to use for DNS queries."),
      })
      .describe("IPv6 address to attach to an existing endpoint IP.")
  )
  .max(50)
  .describe("IP address updates applied when moving an endpoint to dual-stack.");

const directionSchema = z
  .enum(["INBOUND", "OUTBOUND"])
  .describe("INBOUND forwards queries from your network to the VPC; OUTBOUND the reverse.");

const securityGroupIdsSchema = z
  .array(resourceIdSchema)
  .min(1)
  .describe("Security groups that control access to the endpoint.");

const endpointTypeSchema = z
  .enum(["IPV6", "IPV4", "DUALSTACK"])
  .describe("IP address family used by the endpoint.");

const outpostArnSchema = z.string().min(1).max(255).describe("ARN of the Outpost.");

const instanceTypeSchema = z.string().min(1).max(255).describe("Amazon EC2 instance type.");

const instanceCountSchema = z
  .number()
  .int()
  .min(0)
  .describe("Number of EC2 instances backing the Resolver on the Outpost.");

const ruleTypeSchema = z
  .enum(["FORWARD", "SYSTEM", "RECURSIVE"])
  .describe("FORWARD sends queries to TargetIps; SYSTEM lets Resolver recurse.");

const domainNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Domain name whose DNS queries are handled by the rule.");

const targetListSchema = z
  .array(
    z
      .object({
        Ip: z.string().min(7).max(36).optional().describe("IPv4 address to forward to."),
        Port: z.number().int().min(0).max(65535).optional().describe("Port to forward to."),
        Ipv6: z.string().min(7).max(39).optional().describe("IPv6 address to forward to."),
      })
      .describe("One forwarding target.")
  )
  .min(1)
  .describe("IPs that Resolver forwards DNS queries to.");

const destinationArnSchema = z
  .string()
  .min(1)
  .max(600)
  .describe("ARN of the S3 bucket, CloudWatch Logs group or Firehose stream receiving query logs.");

const domainOperationSchema = z
  .enum(["ADD", "REMOVE", "REPLACE"])
  .describe("How to apply the domains; ImportFirewallDomains only accepts REPLACE.");

const domainsSchema = z
  .array(z.string().min(1).max(255))
  .min(1)
  .describe("Domain specifications, optionally prefixed with an asterisk.");

const domainFileUrlSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("S3 URL of a text file containing one domain per line.");

const actionSchema = z
  .enum(["ALLOW", "BLOCK", "ALERT"])
  .describe("Action DNS Firewall takes when a query matches the rule.");

const blockResponseSchema = z
  .enum(["NODATA", "NXDOMAIN", "OVERRIDE"])
  .describe("Response returned when the rule action is BLOCK.");

const blockOverrideDomainSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Custom DNS record returned for an OVERRIDE block response.");

const blockOverrideDnsTypeSchema = z
  .enum(["CNAME"])
  .describe("Type of the override record.");

const blockOverrideTtlSchema = z
  .number()
  .int()
  .min(0)
  .max(604800)
  .describe("Seconds the override record may be cached.");

const associationStatusSchema = z
  .enum(["COMPLETE", "DELETING", "UPDATING"])
  .describe("Association status to filter on.");

const filtersSchema = z
  .array(
    z
      .object({
        Name: z.string().min(1).max(64).describe("Filter name, e.g. Direction or Status."),
        Values: z.array(z.string().min(1).max(600)).describe("Values to match."),
      })
      .describe("One filter of a list operation.")
  )
  .describe("Optional filters narrowing a list operation.");

const sortBySchema = z.string().min(1).max(64).describe("Field to sort list results by.");

const sortOrderSchema = z.enum(["ASCENDING", "DESCENDING"]).describe("Order of sorted results.");

const policySchema = z
  .string()
  .min(1)
  .max(30000)
  .describe("IAM policy document granting access to the shared resource.");

const firewallFailOpenSchema = z
  .enum(["ENABLED", "DISABLED", "USE_LOCAL_RESOURCE_SETTING"])
  .describe("How DNS Firewall behaves when it cannot evaluate a query.");

const autodefinedReverseFlagSchema = z
  .enum(["ENABLE", "DISABLE", "USE_LOCAL_RESOURCE_SETTING"])
  .describe("Whether Resolver creates autodefined rules for reverse DNS lookups.");

const validationSchema = z
  .enum(["ENABLE", "DISABLE", "USE_LOCAL_RESOURCE_SETTING"])
  .describe("DNSSEC validation state to apply to the VPC.");

const resolverRuleConfigSchema = z
  .object({
    Name: nameSchema.optional(),
    TargetIps: targetListSchema.optional(),
    ResolverEndpointId: resourceIdSchema.optional(),
  })
  .describe("New settings for the Resolver rule.");

const fieldSchemas: Record<string, z.ZodTypeAny> = {
  Arn: arnSchema,
  ResourceArn: arnSchema,
  OutpostArn: outpostArnSchema,
  DestinationArn: destinationArnSchema,
  DomainFileUrl: domainFileUrlSchema,
  CreatorRequestId: creatorRequestIdSchema,
  Name: nameSchema,
  NextToken: nextTokenSchema,
  MaxResults: maxResultsSchema,
  Priority: prioritySchema,
  MutationProtection: mutationProtectionSchema,
  Tags: tagListSchema,
  TagKeys: tagKeyListSchema,
  IpAddress: ipAddressUpdateSchema,
  IpAddresses: ipAddressesRequestSchema,
  UpdateIpAddresses: updateIpAddressesSchema,
  Direction: directionSchema,
  SecurityGroupIds: securityGroupIdsSchema,
  ResolverEndpointType: endpointTypeSchema,
  PreferredInstanceType: instanceTypeSchema,
  InstanceCount: instanceCountSchema,
  RuleType: ruleTypeSchema,
  DomainName: domainNameSchema,
  TargetIps: targetListSchema,
  Operation: domainOperationSchema,
  Domains: domainsSchema,
  Action: actionSchema,
  BlockResponse: blockResponseSchema,
  BlockOverrideDomain: blockOverrideDomainSchema,
  BlockOverrideDnsType: blockOverrideDnsTypeSchema,
  BlockOverrideTtl: blockOverrideTtlSchema,
  Status: associationStatusSchema,
  Filters: filtersSchema,
  SortBy: sortBySchema,
  SortOrder: sortOrderSchema,
  FirewallRuleGroupPolicy: policySchema,
  ResolverQueryLogConfigPolicy: policySchema,
  ResolverRulePolicy: policySchema,
  FirewallFailOpen: firewallFailOpenSchema,
  AutodefinedReverseFlag: autodefinedReverseFlagSchema,
  Validation: validationSchema,
  Config: resolverRuleConfigSchema,
  FirewallRuleGroupId: resourceIdSchema,
  FirewallDomainListId: resourceIdSchema,
  FirewallRuleGroupAssociationId: resourceIdSchema,
  ResolverEndpointId: resourceIdSchema,
  ResolverQueryLogConfigId: resourceIdSchema,
  ResolverQueryLogConfigAssociationId: resourceIdSchema,
  ResolverRuleId: resourceIdSchema,
  ResolverRuleAssociationId: resourceIdSchema,
  ResourceId: resourceIdSchema,
  VpcId: resourceIdSchema,
  VPCId: resourceIdSchema,
  Id: resourceIdSchema,
};

interface InputSpec {
  readonly required: readonly string[];
  readonly optional?: readonly string[];
}

const INPUT_SPECS: Record<OperationId, InputSpec> = {
  AssociateFirewallRuleGroup: {
    required: ["CreatorRequestId", "FirewallRuleGroupId", "VpcId", "Priority", "Name"],
    optional: ["MutationProtection", "Tags"],
  },
  AssociateResolverEndpointIpAddress: { required: ["ResolverEndpointId", "IpAddress"] },
  AssociateResolverQueryLogConfig: { required: ["ResolverQueryLogConfigId", "ResourceId"] },
  AssociateResolverRule: { required: ["ResolverRuleId", "VPCId"], optional: ["Name"] },
  CreateFirewallDomainList: { required: ["CreatorRequestId", "Name"], optional: ["Tags"] },
  CreateFirewallRule: {
    required: ["CreatorRequestId", "FirewallRuleGroupId", "FirewallDomainListId", "Priority", "Action", "Name"],
    optional: ["BlockResponse", "BlockOverrideDomain", "BlockOverrideDnsType", "BlockOverrideTtl"],
  },
  CreateFirewallRuleGroup: { required: ["CreatorRequestId", "Name"], optional: ["Tags"] },
  CreateOutpostResolver: {
    required: ["CreatorRequestId", "Name", "PreferredInstanceType", "OutpostArn"],
    optional: ["InstanceCount", "Tags"],
  },
  CreateResolverEndpoint: {
    required: ["CreatorRequestId", "SecurityGroupIds", "Direction", "IpAddresses"],
    optional: ["Name", "Tags", "ResolverEndpointType", "OutpostArn", "PreferredInstanceType"],
  },
  CreateResolverQueryLogConfig: { required: ["Name", "DestinationArn", "CreatorRequestId"], optional: ["Tags"] },
  CreateResolverRule: {
    required: ["CreatorRequestId", "RuleType", "DomainName"],
    optional: ["Name", "TargetIps", "ResolverEndpointId", "Tags"],
  },
  DeleteFirewallDomainList: { required: ["FirewallDomainListId"] },
  DeleteFirewallRule: { required: ["FirewallRuleGroupId", "FirewallDomainListId"] },
  DeleteFirewallRuleGroup: { required: ["FirewallRuleGroupId"] },
  DeleteOutpostResolver: { required: ["Id"] },
  DeleteResolverEndpoint: { required: ["ResolverEndpointId"] },
  DeleteResolverQueryLogConfig: { required: ["ResolverQueryLogConfigId"] },
  DeleteResolverRule: { required: ["ResolverRuleId"] },
  DisassociateFirewallRuleGroup: { required: ["FirewallRuleGroupAssociationId"] },
  DisassociateResolverEndpointIpAddress: { required: ["ResolverEndpointId", "IpAddress"] },
  DisassociateResolverQueryLogConfig: { required: ["ResolverQueryLogConfigId", "ResourceId"] },
  DisassociateResolverRule: { required: ["VPCId", "ResolverRuleId"] },
  GetFirewallConfig: { required: ["ResourceId"] },
  GetFirewallDomainList: { required: ["FirewallDomainListId"] },
  GetFirewallRuleGroup: { required: ["FirewallRuleGroupId"] },
  GetFirewallRuleGroupAssociation: { required: ["FirewallRuleGroupAssociationId"] },
  GetFirewallRuleGroupPolicy: { required: ["Arn"] },
  GetOutpostResolver: { required: ["Id"] },
  GetResolverConfig: { required: ["ResourceId"] },
  GetResolverDnssecConfig: { required: ["ResourceId"] },
  GetResolverEndpoint: { required: ["ResolverEndpointId"] },
  GetResolverQueryLogConfig: { required: ["ResolverQueryLogConfigId"] },
  GetResolverQueryLogConfigAssociation: { required: ["ResolverQueryLogConfigAssociationId"] },
  GetResolverQueryLogConfigPolicy: { required: ["Arn"] },
  GetResolverRule: { required: ["ResolverRuleId"] },
  GetResolverRuleAssociation: { required: ["ResolverRuleAssociationId"] },
  GetResolverRulePolicy: { required: ["Arn"] },
  ImportFirewallDomains: { required: ["FirewallDomainListId", "Operation", "DomainFileUrl"] },
  ListFirewallConfigs: { required: [], optional: ["MaxResults", "NextToken"] },
  ListFirewallDomainLists: { required: [], optional: ["MaxResults", "NextToken"] },
  ListFirewallDomains: { required: ["FirewallDomainListId"], optional: ["MaxResults", "NextToken"] },
  ListFirewallRuleGroupAssociations: {
    required: [],
    optional: ["FirewallRuleGroupId", "VpcId", "Priority", "Status", "MaxResults", "NextToken"],
  },
  ListFirewallRuleGroups: { required: [], optional: ["MaxResults", "NextToken"] },
  ListFirewallRules: {
    required: ["FirewallRuleGroupId"],
    optional: ["Priority", "Action", "MaxResults", "NextToken"],
  },
  ListOutpostResolvers: { required: [], optional: ["OutpostArn", "MaxResults", "NextToken"] },
  ListResolverConfigs: { required: [], optional: ["MaxResults", "NextToken"] },
  ListResolverDnssecConfigs: { required: [], optional: ["MaxResults", "NextToken", "Filters"] },
  ListResolverEndpointIpAddresses: {
    required: ["ResolverEndpointId"],
    optional: ["MaxResults", "NextToken"],
  },
  ListResolverEndpoints: { required: [], optional: ["MaxResults", "NextToken", "Filters"] },
  ListResolverQueryLogConfigAssociations: {
    required: [],
    optional: ["MaxResults", "NextToken", "Filters", "SortBy", "SortOrder"],
  },
  ListResolverQueryLogConfigs: {
    required: [],
    optional: ["MaxResults", "NextToken", "Filters", "SortBy", "SortOrder"],
  },
  ListResolverRuleAssociations: { required: [], optional: ["MaxResults", "NextToken", "Filters"] },
  ListResolverRules: { required: [], optional: ["MaxResults", "NextToken", "Filters"] },
  ListTagsForResource: { required: ["ResourceArn"], optional: ["MaxResults", "NextToken"] },
  PutFirewallRuleGroupPolicy: { required: ["Arn", "FirewallRuleGroupPolicy"] },
  PutResolverQueryLogConfigPolicy: { required: ["Arn", "ResolverQueryLogConfigPolicy"] },
  PutResolverRulePolicy: { required: ["Arn", "ResolverRulePolicy"] },
  TagResource: { required: ["ResourceArn", "Tags"] },
  UntagResource: { required: ["ResourceArn", "TagKeys"] },
  UpdateFirewallConfig: { required: ["ResourceId", "FirewallFailOpen"] },
  UpdateFirewallDomains: { required: ["FirewallDomainListId", "Operation", "Domains"] },
  UpdateFirewallRule: {
    required: ["FirewallRuleGroupId", "FirewallDomainListId"],
    optional: [
      "Priority",
      "Action",
      "BlockResponse",
      "BlockOverrideDomain",
      "BlockOverrideDnsType",
      "BlockOverrideTtl",
      "Name",
    ],
  },
  UpdateFirewallRuleGroupAssociation: {
    required: ["FirewallRuleGroupAssociationId"],
    optional: ["Priority", "MutationProtection", "Name"],
  },
  UpdateOutpostResolver: {
    required: ["Id"],
    optional: ["Name", "InstanceCount", "PreferredInstanceType"],
  },
  UpdateResolverConfig: { required: ["ResourceId", "AutodefinedReverseFlag"] },
  UpdateResolverDnssecConfig: { required: ["ResourceId", "Validation"] },
  UpdateResolverEndpoint: {
    required: ["ResolverEndpointId"],
    optional: ["Name", "ResolverEndpointType", "UpdateIpAddresses"],
  },
  UpdateResolverRule: { required: ["ResolverRuleId", "Config"] },
};

const DESCRIPTIONS: Record<OperationId, string> = {
  AssociateFirewallRuleGroup:
    "Associates a DNS Firewall rule group with a VPC so the VPC's DNS traffic is filtered.",
  AssociateResolverEndpointIpAddress:
    "Adds one IP address (or subnet) to an inbound or outbound Resolver endpoint.",
  AssociateResolverQueryLogConfig:
    "Associates an Amazon VPC with a Resolver query logging configuration.",
  AssociateResolverRule: "Associates a Resolver rule with a VPC so matching queries are forwarded.",
  CreateFirewallDomainList: "Creates an empty DNS Firewall domain list.",
  CreateFirewallRule: "Creates a DNS Firewall rule inside a rule group.",
  CreateFirewallRuleGroup: "Creates an empty DNS Firewall rule group.",
  CreateOutpostResolver: "Creates a Route 53 Resolver on an Outpost.",
  CreateResolverEndpoint: "Creates an inbound or outbound Resolver endpoint.",
  CreateResolverQueryLogConfig: "Creates a Resolver query logging configuration.",
  CreateResolverRule: "Creates a Resolver rule that routes DNS queries for one domain.",
  DeleteFirewallDomainList: "Deletes the specified DNS Firewall domain list.",
  DeleteFirewallRule: "Deletes the specified DNS Firewall rule.",
  DeleteFirewallRuleGroup: "Deletes the specified DNS Firewall rule group.",
  DeleteOutpostResolver: "Deletes a Resolver on an Outpost.",
  DeleteResolverEndpoint: "Deletes a Resolver endpoint and its network interfaces.",
  DeleteResolverQueryLogConfig: "Deletes a Resolver query logging configuration.",
  DeleteResolverRule: "Deletes a Resolver rule that is no longer associated with any VPC.",
  DisassociateFirewallRuleGroup: "Removes a DNS Firewall rule group association from a VPC.",
  DisassociateResolverEndpointIpAddress:
    "Removes one IP address from an inbound or outbound Resolver endpoint.",
  DisassociateResolverQueryLogConfig:
    "Disassociates an Amazon VPC from a query logging configuration.",
  DisassociateResolverRule: "Removes the association between a Resolver rule and a VPC.",
  GetFirewallConfig: "Retrieves the DNS Firewall configuration of a single VPC.",
  GetFirewallDomainList: "Retrieves the specified DNS Firewall domain list.",
  GetFirewallRuleGroup: "Retrieves the specified DNS Firewall rule group.",
  GetFirewallRuleGroupAssociation: "Retrieves one firewall rule group association.",
  GetFirewallRuleGroupPolicy: "Returns the IAM sharing policy of a firewall rule group.",
  GetOutpostResolver: "Gets information about a Resolver running on an Outpost.",
  GetResolverConfig: "Retrieves the Resolver behaviour configuration of a VPC.",
  GetResolverDnssecConfig: "Gets DNSSEC validation information for a specified resource.",
  GetResolverEndpoint: "Gets information about a specified Resolver endpoint.",
  GetResolverQueryLogConfig: "Gets information about a query logging configuration.",
  GetResolverQueryLogConfigAssociation:
    "Gets information about a VPC to query logging configuration association.",
  GetResolverQueryLogConfigPolicy: "Gets the sharing policy of a query logging configuration.",
  GetResolverRule: "Gets information about a specified Resolver rule.",
  GetResolverRuleAssociation: "Gets information about a Resolver rule to VPC association.",
  GetResolverRulePolicy: "Gets the sharing policy of a specified Resolver rule.",
  ImportFirewallDomains: "Imports domains from an S3 file into a DNS Firewall domain list.",
  ListFirewallConfigs: "Lists the DNS Firewall configurations defined in the account.",
  ListFirewallDomainLists: "Lists the DNS Firewall domain lists defined in the account.",
  ListFirewallDomains: "Lists the domains defined in one DNS Firewall domain list.",
  ListFirewallRuleGroupAssociations: "Lists the firewall rule group associations in the account.",
  ListFirewallRuleGroups: "Lists the DNS Firewall rule groups in the account.",
  ListFirewallRules: "Lists the rules defined in one DNS Firewall rule group.",
  ListOutpostResolvers: "Lists the Resolvers on Outposts created by the current account.",
  ListResolverConfigs: "Lists the Resolver configurations defined in the account.",
  ListResolverDnssecConfigs: "Lists the DNSSEC validation configurations in the account.",
  ListResolverEndpointIpAddresses: "Lists the IP addresses used by one Resolver endpoint.",
  ListResolverEndpoints: "Lists the Resolver endpoints created by the current account.",
  ListResolverQueryLogConfigAssociations:
    "Lists the associations between VPCs and query logging configurations.",
  ListResolverQueryLogConfigs: "Lists the query logging configurations in the account.",
  ListResolverRuleAssociations: "Lists the associations between Resolver rules and VPCs.",
  ListResolverRules: "Lists the Resolver rules created by the current account.",
  ListTagsForResource: "Lists the tags associated with the specified resource.",
  PutFirewallRuleGroupPolicy: "Attaches an IAM sharing policy to a firewall rule group.",
  PutResolverQueryLogConfigPolicy:
    "Attaches an IAM sharing policy to a query logging configuration.",
  PutResolverRulePolicy: "Attaches an IAM sharing policy to a Resolver rule.",
  TagResource: "Adds one or more tags to the specified resource.",
  UntagResource: "Removes one or more tags from the specified resource.",
  UpdateFirewallConfig: "Updates the DNS Firewall fail-open behaviour of a VPC.",
  UpdateFirewallDomains: "Adds to, removes from or replaces the domains of a domain list.",
  UpdateFirewallRule: "Updates the specified DNS Firewall rule.",
  UpdateFirewallRuleGroupAssociation: "Changes one firewall rule group association.",
  UpdateOutpostResolver: "Updates the instance count, type or name of a Resolver on an Outpost.",
  UpdateResolverConfig: "Updates the Resolver behaviour configuration of a VPC.",
  UpdateResolverDnssecConfig: "Updates the DNSSEC validation configuration of a VPC.",
  UpdateResolverEndpoint: "Updates the name or IP address type of a Resolver endpoint.",
  UpdateResolverRule: "Updates the settings of a specified Resolver rule.",
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: Route53ResolverClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: Route53ResolverClient) => Promise<unknown>;
}

type AnyMethod = (body: JsonObject, options?: { signal?: AbortSignal }) => Promise<unknown>;

let sharedClient: Route53ResolverClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): Route53ResolverClient {
  if (sharedClient === null) {
    sharedClient = new Route53ResolverClient();
  }
  return sharedClient;
}

/** Operation selector path of one operation, matching SDK_ENDPOINTS. */
export function toolPath(operationId: OperationId): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** camelCase SDK method name that implements `operationId`. */
export function methodName(operationId: OperationId): keyof Route53ResolverClient {
  const camel = `${operationId.charAt(0).toLowerCase()}${operationId.slice(1)}`;
  return camel as keyof Route53ResolverClient;
}

function buildInputSchema(spec: InputSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of spec.required) {
    shape[field] = requireField(field);
  }
  for (const field of spec.optional ?? []) {
    shape[field] = requireField(field).optional();
  }
  return z.object(shape).strict();
}

function requireField(field: string): z.ZodTypeAny {
  const schema = fieldSchemas[field];
  if (schema === undefined) {
    throw new Error(`No schema registered for request field ${field}`);
  }
  return schema;
}

function defineTool(operationId: OperationId): McpTool {
  return {
    name: operationId,
    description: DESCRIPTIONS[operationId],
    method: "POST",
    path: toolPath(operationId),
    inputSchema: buildInputSchema(INPUT_SPECS[operationId]),
    handler: async (input: unknown, client?: Route53ResolverClient): Promise<unknown> => {
      const parsed = buildInputSchema(INPUT_SPECS[operationId]).parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      const method = active[methodName(operationId)];
      if (typeof method !== "function") {
        throw new Error(`SDK method for ${operationId} is missing`);
      }
      return (method as AnyMethod).call(active, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATION_IDS.map((operationId) => defineTool(operationId));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: Route53ResolverClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
