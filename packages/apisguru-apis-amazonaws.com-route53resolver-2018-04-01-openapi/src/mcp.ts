/**
 * Semantic MCP server for Amazon Route 53 Resolver (2018-04-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The tool surface is generated from one compact table: each row lists the
 * required request fields, then `|`, then the optional ones.
 */
import { z } from "zod";
import {
  OPERATION_IDS,
  SERVICE_TARGET_PREFIX,
  Route53ResolverClient,
  methodName,
  type JsonObject,
  type OperationId,
} from "./client";

const text = (max = 2048): z.ZodString => z.string().min(1).max(max);

const idSchema = text(64).describe("Opaque Resolver resource identifier.");

const tagSchema = z.object({
  Key: text(128),
  Value: z.string().max(256),
});

const ipSchema = z.object({
  Ip: text(36).optional(),
  Port: z.number().int().min(0).max(65535).optional(),
  Ipv6: text(39).optional(),
});

const FIELD_SCHEMAS: Record<string, z.ZodTypeAny> = {
  Arn: text().describe("Amazon Resource Name of a Resolver resource."),
  ResourceArn: text().describe("Amazon Resource Name of a Resolver resource."),
  OutpostArn: text(255).describe("ARN of the Outpost."),
  DestinationArn: text(600).describe("ARN of the query-log destination."),
  DomainFileUrl: text(1024).describe("S3 URL of a file of firewall domains."),
  CreatorRequestId: text(255).describe("Customer-chosen idempotency token."),
  Name: text(255).describe("Friendly resource name."),
  NextToken: text().describe("Opaque pagination token."),
  DomainName: text(256).describe("Domain name handled by the rule."),
  SortBy: text(64).describe("Field to sort list results by."),
  PreferredInstanceType: text(255).describe("EC2 instance type for the Outpost Resolver."),
  FirewallRuleGroupPolicy: text(30000).describe("IAM policy document for the rule group."),
  ResolverQueryLogConfigPolicy: text(30000).describe("IAM policy for the query-log config."),
  ResolverRulePolicy: text(30000).describe("IAM policy for the Resolver rule."),
  MaxResults: z.number().int().min(1).max(5000).describe("Maximum results in this page."),
  Priority: z.number().int().min(0).describe("Processing order, lower numbers first."),
  InstanceCount: z.number().int().min(0).describe("EC2 instances backing the Outpost Resolver."),
  BlockOverrideTtl: z.number().int().min(0).max(604800).describe("Override record TTL."),
  MutationProtection: z.enum(["ENABLED", "DISABLED"]).describe("Mutation protection state."),
  RuleType: z
    .enum(["FORWARD", "SYSTEM", "RECURSIVE"])
    .describe("FORWARD uses TargetIps, SYSTEM recurses."),
  Action: z.enum(["ALLOW", "BLOCK", "ALERT"]).describe("Firewall action for matching queries."),
  BlockResponse: z.enum(["NODATA", "NXDOMAIN", "OVERRIDE"]).describe("Response when blocking."),
  BlockOverrideDnsType: z.enum(["CNAME"]).describe("Type of the override record."),
  BlockOverrideDomain: text(255).describe("Custom DNS record returned for an OVERRIDE block."),
  Operation: z.enum(["ADD", "REMOVE", "REPLACE"]).describe("How to apply the domains."),
  Validation: z
    .enum(["ENABLE", "DISABLE", "USE_LOCAL_RESOURCE_SETTING"])
    .describe("DNSSEC validation state."),
  AutodefinedReverseFlag: z
    .enum(["ENABLE", "DISABLE", "USE_LOCAL_RESOURCE_SETTING"])
    .describe("Autodefined reverse lookup setting."),
  FirewallFailOpen: z
    .enum(["ENABLED", "DISABLED", "USE_LOCAL_RESOURCE_SETTING"])
    .describe("Fail-open behaviour of DNS Firewall."),
  Direction: z.enum(["INBOUND", "OUTBOUND"]).describe("Endpoint query direction."),
  ResolverEndpointType: z.enum(["IPV6", "IPV4", "DUALSTACK"]).describe("Endpoint address family."),
  Status: z.enum(["COMPLETE", "DELETING", "UPDATING"]).describe("Association status filter."),
  SortOrder: z.enum(["ASCENDING", "DESCENDING"]).describe("Order of sorted results."),
  Tags: z.array(tagSchema).min(1).describe("Tags to apply to the resource."),
  TagKeys: z.array(text(128)).min(1).describe("Tag keys to remove."),
  Domains: z.array(text(255)).min(1).describe("Domain specifications."),
  SecurityGroupIds: z.array(idSchema).min(1).describe("Security groups of the endpoint."),
  IpAddresses: z
    .array(z.object({ SubnetId: text(32), Ip: text(36).optional(), Ipv6: text(39).optional() }))
    .min(1)
    .describe("Subnets and addresses of the endpoint."),
  IpAddress: z
    .object({
      IpId: idSchema.optional(),
      SubnetId: text(32).optional(),
      Ip: text(36).optional(),
      Ipv6: text(39).optional(),
    })
    .describe("IP address to add to or remove from an endpoint."),
  UpdateIpAddresses: z
    .array(z.object({ IpId: idSchema, Ipv6: text(39) }))
    .min(1)
    .describe("IPv6 updates applied to the endpoint."),
  TargetIps: z.array(ipSchema).min(1).describe("Forwarding targets."),
  Filters: z
    .array(z.object({ Name: text(64), Values: z.array(text(600)) }))
    .describe("Filters narrowing a list operation."),
  Config: z
    .object({
      Name: text(255).optional(),
      TargetIps: z.array(ipSchema).optional(),
      ResolverEndpointId: idSchema.optional(),
    })
    .describe("New settings for the Resolver rule."),
};

for (const field of [
  "FirewallRuleGroupId",
  "FirewallDomainListId",
  "FirewallRuleGroupAssociationId",
  "ResolverEndpointId",
  "ResolverQueryLogConfigId",
  "ResolverQueryLogConfigAssociationId",
  "ResolverRuleId",
  "ResolverRuleAssociationId",
  "ResourceId",
  "VpcId",
  "VPCId",
  "Id",
]) {
  FIELD_SCHEMAS[field] = idSchema;
}

const INPUT_SPECS: Record<OperationId, string> = {
  AssociateFirewallRuleGroup:
    "CreatorRequestId FirewallRuleGroupId VpcId Priority Name | MutationProtection Tags",
  AssociateResolverEndpointIpAddress: "ResolverEndpointId IpAddress",
  AssociateResolverQueryLogConfig: "ResolverQueryLogConfigId ResourceId",
  AssociateResolverRule: "ResolverRuleId VPCId | Name",
  CreateFirewallDomainList: "CreatorRequestId Name | Tags",
  CreateFirewallRule:
    "CreatorRequestId FirewallRuleGroupId FirewallDomainListId Priority Action Name | BlockResponse BlockOverrideDomain BlockOverrideDnsType BlockOverrideTtl",
  CreateFirewallRuleGroup: "CreatorRequestId Name | Tags",
  CreateOutpostResolver:
    "CreatorRequestId Name PreferredInstanceType OutpostArn | InstanceCount Tags",
  CreateResolverEndpoint:
    "CreatorRequestId SecurityGroupIds Direction IpAddresses | Name Tags ResolverEndpointType OutpostArn PreferredInstanceType",
  CreateResolverQueryLogConfig: "Name DestinationArn CreatorRequestId | Tags",
  CreateResolverRule:
    "CreatorRequestId RuleType DomainName | Name TargetIps ResolverEndpointId Tags",
  DeleteFirewallDomainList: "FirewallDomainListId",
  DeleteFirewallRule: "FirewallRuleGroupId FirewallDomainListId",
  DeleteFirewallRuleGroup: "FirewallRuleGroupId",
  DeleteOutpostResolver: "Id",
  DeleteResolverEndpoint: "ResolverEndpointId",
  DeleteResolverQueryLogConfig: "ResolverQueryLogConfigId",
  DeleteResolverRule: "ResolverRuleId",
  DisassociateFirewallRuleGroup: "FirewallRuleGroupAssociationId",
  DisassociateResolverEndpointIpAddress: "ResolverEndpointId IpAddress",
  DisassociateResolverQueryLogConfig: "ResolverQueryLogConfigId ResourceId",
  DisassociateResolverRule: "VPCId ResolverRuleId",
  GetFirewallConfig: "ResourceId",
  GetFirewallDomainList: "FirewallDomainListId",
  GetFirewallRuleGroup: "FirewallRuleGroupId",
  GetFirewallRuleGroupAssociation: "FirewallRuleGroupAssociationId",
  GetFirewallRuleGroupPolicy: "Arn",
  GetOutpostResolver: "Id",
  GetResolverConfig: "ResourceId",
  GetResolverDnssecConfig: "ResourceId",
  GetResolverEndpoint: "ResolverEndpointId",
  GetResolverQueryLogConfig: "ResolverQueryLogConfigId",
  GetResolverQueryLogConfigAssociation: "ResolverQueryLogConfigAssociationId",
  GetResolverQueryLogConfigPolicy: "Arn",
  GetResolverRule: "ResolverRuleId",
  GetResolverRuleAssociation: "ResolverRuleAssociationId",
  GetResolverRulePolicy: "Arn",
  ImportFirewallDomains: "FirewallDomainListId Operation DomainFileUrl",
  ListFirewallConfigs: "| MaxResults NextToken",
  ListFirewallDomainLists: "| MaxResults NextToken",
  ListFirewallDomains: "FirewallDomainListId | MaxResults NextToken",
  ListFirewallRuleGroupAssociations:
    "| FirewallRuleGroupId VpcId Priority Status MaxResults NextToken",
  ListFirewallRuleGroups: "| MaxResults NextToken",
  ListFirewallRules: "FirewallRuleGroupId | Priority Action MaxResults NextToken",
  ListOutpostResolvers: "| OutpostArn MaxResults NextToken",
  ListResolverConfigs: "| MaxResults NextToken",
  ListResolverDnssecConfigs: "| MaxResults NextToken Filters",
  ListResolverEndpointIpAddresses: "ResolverEndpointId | MaxResults NextToken",
  ListResolverEndpoints: "| MaxResults NextToken Filters",
  ListResolverQueryLogConfigAssociations: "| MaxResults NextToken Filters SortBy SortOrder",
  ListResolverQueryLogConfigs: "| MaxResults NextToken Filters SortBy SortOrder",
  ListResolverRuleAssociations: "| MaxResults NextToken Filters",
  ListResolverRules: "| MaxResults NextToken Filters",
  ListTagsForResource: "ResourceArn | MaxResults NextToken",
  PutFirewallRuleGroupPolicy: "Arn FirewallRuleGroupPolicy",
  PutResolverQueryLogConfigPolicy: "Arn ResolverQueryLogConfigPolicy",
  PutResolverRulePolicy: "Arn ResolverRulePolicy",
  TagResource: "ResourceArn Tags",
  UntagResource: "ResourceArn TagKeys",
  UpdateFirewallConfig: "ResourceId FirewallFailOpen",
  UpdateFirewallDomains: "FirewallDomainListId Operation Domains",
  UpdateFirewallRule:
    "FirewallRuleGroupId FirewallDomainListId | Priority Action BlockResponse BlockOverrideDomain BlockOverrideDnsType BlockOverrideTtl Name",
  UpdateFirewallRuleGroupAssociation:
    "FirewallRuleGroupAssociationId | Priority MutationProtection Name",
  UpdateOutpostResolver: "Id | Name InstanceCount PreferredInstanceType",
  UpdateResolverConfig: "ResourceId AutodefinedReverseFlag",
  UpdateResolverDnssecConfig: "ResourceId Validation",
  UpdateResolverEndpoint: "ResolverEndpointId | Name ResolverEndpointType UpdateIpAddresses",
  UpdateResolverRule: "ResolverRuleId Config",
};

function fieldSchema(field: string): z.ZodTypeAny {
  const schema = FIELD_SCHEMAS[field];
  if (schema === undefined) {
    throw new Error(`No schema registered for request field ${field}`);
  }
  return schema;
}

function fieldNames(spec: string | undefined): string[] {
  return (spec ?? "").trim().split(/\s+/).filter(Boolean);
}

function buildInputSchema(operationId: OperationId): z.ZodTypeAny {
  const [requiredPart, optionalPart] = INPUT_SPECS[operationId].split("|");
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of fieldNames(requiredPart)) {
    shape[field] = fieldSchema(field);
  }
  for (const field of fieldNames(optionalPart)) {
    shape[field] = fieldSchema(field).optional();
  }
  return z.object(shape).strict();
}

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

function describeOperation(operationId: OperationId): string {
  const words = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return `Route53Resolver ${operationId}: ${words}. Calls the ${operationId} API operation and returns its JSON response.`;
}

function defineTool(operationId: OperationId): McpTool {
  const inputSchema = buildInputSchema(operationId);
  return {
    name: operationId,
    description: describeOperation(operationId),
    method: "POST",
    path: toolPath(operationId),
    inputSchema,
    handler: async (input: unknown, client?: Route53ResolverClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      const method = active[methodName(operationId)];
      if (typeof method !== "function") {
        throw new Error(`SDK method for ${operationId} is missing`);
      }
      return method.call(active, parsed);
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
