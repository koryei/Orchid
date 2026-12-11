/**
 * Semantic MCP server for Amazon Route 53 Resolver (2018-04-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The tool surface is generated from one compact table: each row lists the
 * required request fields, then `|`, then the optional ones.
 *
 * Tool input is untrusted: it is sanitised against prototype pollution and
 * bounded in depth and size before the strict schema runs, string fields
 * reject CRLF and NUL characters, and every failure message is scrubbed of
 * credential-looking text.
 */
import { z } from "zod";
import {
  OPERATION_IDS,
  SERVICE_TARGET_PREFIX,
  Route53ResolverClient,
  type Invoke,
  type JsonObject,
} from "./client";
import { methodName } from "./naming";
import {
  MAX_PAYLOAD_BYTES,
  MAX_PAYLOAD_DEPTH,
  assertBoundedPayload,
  jsonDepth,
  redactSecrets,
  sanitizePayload,
} from "./hardening";

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const text = (max = 2048): z.ZodString =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^[^\u0000-\u001f\u007f]*$/, "Value contains a forbidden control character");
const idSchema = text(64);
const tagSchema = z.object({ Key: text(128), Value: z.string().max(256) });
const ipSchema = z.object({
  Ip: text(36).optional(),
  Port: z.number().int().min(0).max(65535).optional(),
  Ipv6: text(39).optional(),
});

const FIELD_SCHEMAS: Record<string, z.ZodTypeAny> = {
  Arn: text(), ResourceArn: text(), OutpostArn: text(255), DestinationArn: text(600),
  DomainFileUrl: text(1024), CreatorRequestId: text(255), Name: text(255), NextToken: text(),
  DomainName: text(256), SortBy: text(64), PreferredInstanceType: text(255),
  FirewallRuleGroupPolicy: text(30000), ResolverQueryLogConfigPolicy: text(30000),
  ResolverRulePolicy: text(30000), MaxResults: z.number().int().min(1).max(5000),
  Priority: z.number().int().min(0), InstanceCount: z.number().int().min(0),
  BlockOverrideTtl: z.number().int().min(0).max(604800),
  MutationProtection: z.enum(["ENABLED", "DISABLED"]),
  RuleType: z.enum(["FORWARD", "SYSTEM", "RECURSIVE"]),
  Action: z.enum(["ALLOW", "BLOCK", "ALERT"]),
  BlockResponse: z.enum(["NODATA", "NXDOMAIN", "OVERRIDE"]),
  BlockOverrideDnsType: z.enum(["CNAME"]), BlockOverrideDomain: text(255),
  Operation: z.enum(["ADD", "REMOVE", "REPLACE"]),
  Validation: z.enum(["ENABLE", "DISABLE", "USE_LOCAL_RESOURCE_SETTING"]),
  AutodefinedReverseFlag: z.enum(["ENABLE", "DISABLE", "USE_LOCAL_RESOURCE_SETTING"]),
  FirewallFailOpen: z.enum(["ENABLED", "DISABLED", "USE_LOCAL_RESOURCE_SETTING"]),
  Direction: z.enum(["INBOUND", "OUTBOUND"]),
  ResolverEndpointType: z.enum(["IPV6", "IPV4", "DUALSTACK"]),
  Status: z.enum(["COMPLETE", "DELETING", "UPDATING"]),
  SortOrder: z.enum(["ASCENDING", "DESCENDING"]),
  Tags: z.array(tagSchema).min(1), TagKeys: z.array(text(128)).min(1),
  Domains: z.array(text(255)).min(1), SecurityGroupIds: z.array(idSchema).min(1),
  IpAddresses: z.array(z.object({ SubnetId: text(32), Ip: text(36).optional(), Ipv6: text(39).optional() })).min(1),
  IpAddress: z.object({ IpId: idSchema.optional(), SubnetId: text(32).optional(), Ip: text(36).optional(), Ipv6: text(39).optional() }),
  UpdateIpAddresses: z.array(z.object({ IpId: idSchema, Ipv6: text(39) })).min(1),
  TargetIps: z.array(ipSchema).min(1),
  Filters: z.array(z.object({ Name: text(64), Values: z.array(text(600)) })),
  Config: z.object({ Name: text(255).optional(), TargetIps: z.array(ipSchema).optional(), ResolverEndpointId: idSchema.optional() }),
};

for (const field of [
  "FirewallRuleGroupId", "FirewallDomainListId", "FirewallRuleGroupAssociationId",
  "ResolverEndpointId", "ResolverQueryLogConfigId", "ResolverQueryLogConfigAssociationId",
  "ResolverRuleId", "ResolverRuleAssociationId", "ResourceId", "VpcId", "VPCId", "Id",
]) {
  FIELD_SCHEMAS[field] = idSchema;
}

const INPUT_TABLE = `
AssociateFirewallRuleGroup CreatorRequestId FirewallRuleGroupId VpcId Priority Name | MutationProtection Tags
AssociateResolverEndpointIpAddress ResolverEndpointId IpAddress
AssociateResolverQueryLogConfig ResolverQueryLogConfigId ResourceId
AssociateResolverRule ResolverRuleId VPCId | Name
CreateFirewallDomainList CreatorRequestId Name | Tags
CreateFirewallRule CreatorRequestId FirewallRuleGroupId FirewallDomainListId Priority Action Name | BlockResponse BlockOverrideDomain BlockOverrideDnsType BlockOverrideTtl
CreateFirewallRuleGroup CreatorRequestId Name | Tags
CreateOutpostResolver CreatorRequestId Name PreferredInstanceType OutpostArn | InstanceCount Tags
CreateResolverEndpoint CreatorRequestId SecurityGroupIds Direction IpAddresses | Name Tags ResolverEndpointType OutpostArn PreferredInstanceType
CreateResolverQueryLogConfig Name DestinationArn CreatorRequestId | Tags
CreateResolverRule CreatorRequestId RuleType DomainName | Name TargetIps ResolverEndpointId Tags
DeleteFirewallDomainList FirewallDomainListId
DeleteFirewallRule FirewallRuleGroupId FirewallDomainListId
DeleteFirewallRuleGroup FirewallRuleGroupId
DeleteOutpostResolver Id
DeleteResolverEndpoint ResolverEndpointId
DeleteResolverQueryLogConfig ResolverQueryLogConfigId
DeleteResolverRule ResolverRuleId
DisassociateFirewallRuleGroup FirewallRuleGroupAssociationId
DisassociateResolverEndpointIpAddress ResolverEndpointId IpAddress
DisassociateResolverQueryLogConfig ResolverQueryLogConfigId ResourceId
DisassociateResolverRule VPCId ResolverRuleId
GetFirewallConfig ResourceId
GetFirewallDomainList FirewallDomainListId
GetFirewallRuleGroup FirewallRuleGroupId
GetFirewallRuleGroupAssociation FirewallRuleGroupAssociationId
GetFirewallRuleGroupPolicy Arn
GetOutpostResolver Id
GetResolverConfig ResourceId
GetResolverDnssecConfig ResourceId
GetResolverEndpoint ResolverEndpointId
GetResolverQueryLogConfig ResolverQueryLogConfigId
GetResolverQueryLogConfigAssociation ResolverQueryLogConfigAssociationId
GetResolverQueryLogConfigPolicy Arn
GetResolverRule ResolverRuleId
GetResolverRuleAssociation ResolverRuleAssociationId
GetResolverRulePolicy Arn
ImportFirewallDomains FirewallDomainListId Operation DomainFileUrl
ListFirewallConfigs | MaxResults NextToken
ListFirewallDomainLists | MaxResults NextToken
ListFirewallDomains FirewallDomainListId | MaxResults NextToken
ListFirewallRuleGroupAssociations | FirewallRuleGroupId VpcId Priority Status MaxResults NextToken
ListFirewallRuleGroups | MaxResults NextToken
ListFirewallRules FirewallRuleGroupId | Priority Action MaxResults NextToken
ListOutpostResolvers | OutpostArn MaxResults NextToken
ListResolverConfigs | MaxResults NextToken
ListResolverDnssecConfigs | MaxResults NextToken Filters
ListResolverEndpointIpAddresses ResolverEndpointId | MaxResults NextToken
ListResolverEndpoints | MaxResults NextToken Filters
ListResolverQueryLogConfigAssociations | MaxResults NextToken Filters SortBy SortOrder
ListResolverQueryLogConfigs | MaxResults NextToken Filters SortBy SortOrder
ListResolverRuleAssociations | MaxResults NextToken Filters
ListResolverRules | MaxResults NextToken Filters
ListTagsForResource ResourceArn | MaxResults NextToken
PutFirewallRuleGroupPolicy Arn FirewallRuleGroupPolicy
PutResolverQueryLogConfigPolicy Arn ResolverQueryLogConfigPolicy
PutResolverRulePolicy Arn ResolverRulePolicy
TagResource ResourceArn Tags
UntagResource ResourceArn TagKeys
UpdateFirewallConfig ResourceId FirewallFailOpen
UpdateFirewallDomains FirewallDomainListId Operation Domains
UpdateFirewallRule FirewallRuleGroupId FirewallDomainListId | Priority Action BlockResponse BlockOverrideDomain BlockOverrideDnsType BlockOverrideTtl Name
UpdateFirewallRuleGroupAssociation FirewallRuleGroupAssociationId | Priority MutationProtection Name
UpdateOutpostResolver Id | Name InstanceCount PreferredInstanceType
UpdateResolverConfig ResourceId AutodefinedReverseFlag
UpdateResolverDnssecConfig ResourceId Validation
UpdateResolverEndpoint ResolverEndpointId | Name ResolverEndpointType UpdateIpAddresses
UpdateResolverRule ResolverRuleId Config
`;

const INPUT_SPECS: Record<string, string> = {};
for (const line of INPUT_TABLE.trim().split("\n")) {
  const [operationId, ...fields] = line.trim().split(/\s+/);
  if (operationId !== undefined) {
    INPUT_SPECS[operationId] = fields.join(" ");
  }
}

function fieldNames(spec: string | undefined): string[] {
  return (spec ?? "").trim().split(/\s+/).filter(Boolean);
}

function fieldSchema(field: string): z.ZodTypeAny {
  const schema = FIELD_SCHEMAS[field];
  if (schema === undefined) {
    throw new Error(`No schema registered for request field ${field}`);
  }
  return schema;
}

function buildInputSchema(operationId: string): z.ZodTypeAny {
  const [requiredPart, optionalPart] = (INPUT_SPECS[operationId] ?? "").split("|");
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of fieldNames(requiredPart)) {
    shape[field] = fieldSchema(field);
  }
  for (const field of fieldNames(optionalPart)) {
    shape[field] = fieldSchema(field).optional();
  }
  return z.object(shape).strict().superRefine((value, ctx) => {
    if (jsonDepth(value, MAX_PAYLOAD_DEPTH) > MAX_PAYLOAD_DEPTH) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Payload nesting is too deep" });
      return;
    }
    if (JSON.stringify(value).length > MAX_PAYLOAD_BYTES) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Payload is too large" });
    }
  });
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
export function toolPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/**
 * Validates raw tool input: prototype-polluting keys are stripped, depth and
 * size are bounded, then the strict per-operation schema runs.
 *
 * @throws Error with a credential-free message when the input is refused.
 */
export function parseToolInput(inputSchema: z.ZodTypeAny, input: unknown): JsonObject {
  assertBoundedPayload(input);
  const parsed = inputSchema.safeParse(sanitizePayload(input));
  if (!parsed.success) {
    const issue = parsed.error.issues[0]?.message ?? "rejected";
    throw new Error(redactSecrets(`Invalid input: ${CONTROL_CHARS.test(issue) ? "rejected" : issue}`));
  }
  return parsed.data as JsonObject;
}

function defineTool(operationId: string): McpTool {
  const inputSchema = buildInputSchema(operationId);
  const words = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return {
    name: operationId,
    description: `Route53Resolver ${operationId}: ${words}. Calls the ${operationId} API operation and returns its JSON response.`,
    method: "POST",
    path: toolPath(operationId),
    inputSchema,
    handler: async (input: unknown, client?: Route53ResolverClient): Promise<unknown> => {
      const parsed = parseToolInput(inputSchema, input);
      const active = client ?? getSharedClient();
      const methods = active as unknown as Record<string, Invoke>;
      const method = methods[methodName(operationId)];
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
    throw new Error(`Unknown MCP tool: ${redactSecrets(name).slice(0, 64)}`);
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
