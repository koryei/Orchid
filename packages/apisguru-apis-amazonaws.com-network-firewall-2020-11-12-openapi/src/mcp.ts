/**
 * Semantic MCP server for AWS Network Firewall (2020-11-12).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 *
 * Hostile input is bounded before it can reach a regex or a merge: free-form
 * payloads must pass the same depth, node, key and string limits as the SDK
 * transport, rule text is capped by bytes and lines, and validation errors are
 * summarised without echoing the offending value.
 */
import { z } from "zod";
import { NetworkFirewallClient, SDK_ENDPOINTS, type JsonObject } from "./client";
import { redactSecrets, sanitizePayload } from "./security";

/** Maximum number of rules accepted in one rule group text. */
const MAX_RULE_LINES = 20_000;
/** Maximum length of one rule line. */
const MAX_RULE_LINE = 4_000;

const arnSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^arn:aws.*/)
  .describe("Amazon Resource Name (ARN) of the resource.");

const nameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("Descriptive resource name: letters, digits and hyphens.");

const updateTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Optimistic locking token from a previous read of the resource.");

const subnetIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^subnet-[0-9a-f]+$/)
  .describe("Identifier of a VPC subnet, e.g. subnet-0123456789abcdef0.");

const subnetMappingsSchema = z
  .array(
    z.object({
      SubnetId: subnetIdSchema,
      IPAddressType: z
        .enum(["DUALSTACK", "IPV4", "IPV6"])
        .optional()
        .describe("IP address family of the subnet; cannot change after creation."),
    })
  )
  .min(1)
  .max(64)
  .describe("Subnets that Network Firewall uses for firewall endpoints, one per Availability Zone.");

const vpcIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^vpc-[0-9a-f]+$/)
  .describe("Identifier of the VPC where the firewall is created.");

const booleanSchema = z.boolean();

const descriptionSchema = z.string().max(512).describe("Human readable description of the resource.");

const tagSchema = z.object({
  Key: z.string().min(1).max(128).describe("Tag key."),
  Value: z.string().max(256).describe("Tag value."),
});

const tagListSchema = z
  .array(tagSchema)
  .min(1)
  .max(200)
  .describe("Key/value pairs to associate with the resource.");

const tagKeyListSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(200)
  .describe("Tag keys to remove from the resource.");

const ruleGroupTypeSchema = z
  .enum(["STATELESS", "STATEFUL"])
  .describe("Whether the rule group contains stateless or stateful rules.");

const capacitySchema = z
  .number()
  .int()
  .min(0)
  .describe("Maximum operating resources the rule group can use; fixed at creation.");

/**
 * Bounded free-form payload schema.
 *
 * The predicate runs on the raw input, before any copy is made, so a hostile
 * `__proto__` / `constructor` key, an over-deep structure or an oversized
 * string is refused instead of being merged into a parsed object.
 */
const payloadSchema = z
  .custom<Record<string, unknown>>(
    (value) => {
      if (typeof value !== "object" || value === null || Array.isArray(value)) {
        return false;
      }
      try {
        sanitizePayload(value);
        return true;
      } catch {
        return false;
      }
    },
    { message: "Unsafe payload: refused key, nesting depth, size or value type." }
  )
  .describe("Free-form JSON object, bounded in depth, key count and string length.");

const ruleBodySchema = payloadSchema.describe(
  "Rule group rules: RuleVariables, ReferenceSets, RulesSource and StatefulRuleOptions."
);

const rulesStringSchema = z
  .string()
  .max(2_000_000)
  .refine((value) => !value.includes("\u0000"), {
    message: "Rule text must not contain NUL characters.",
  })
  .refine((value) => value.split("\n").length <= MAX_RULE_LINES, {
    message: `Rule text must contain at most ${MAX_RULE_LINES} lines.`,
  })
  .refine((value) => value.split("\n").every((line) => line.length <= MAX_RULE_LINE), {
    message: `Every rule line must be at most ${MAX_RULE_LINE} characters.`,
  })
  .describe("Suricata flat-format rules, one rule per line.");

const policyBodySchema = payloadSchema.describe(
  "Firewall policy definition: rule group references, default actions and options."
);

const tlsConfigurationSchema = payloadSchema.describe(
  "TLS inspection configuration: server certificate configurations and scopes."
);

const encryptionSchema = z
  .object({
    KeyId: z.string().min(1).max(2048).optional().describe("KMS key identifier or ARN."),
    Type: z
      .enum(["CUSTOMER_KMS", "AWS_OWNED_KMS_KEY"])
      .describe("Whether to use a customer managed key or the AWS owned key."),
  })
  .describe("KMS encryption settings for the resource.");

const loggingConfigurationSchema = z
  .object({
    LogDestinationConfigs: z
      .array(
        z.object({
          LogType: z.enum(["ALERT", "FLOW"]).describe("Type of log to send."),
          LogDestinationType: z
            .enum(["S3", "CloudWatchLogs", "KinesisDataFirehose"])
            .describe("Storage service that receives the logs."),
          LogDestination: z
            .record(z.string().max(2048))
            .describe("Destination location, e.g. { logGroup: \"alert-log-group\" }."),
        })
      )
      .max(16)
      .describe("Logging destinations of the firewall."),
  })
  .describe("Logging configuration for a firewall.");

const dryRunSchema = booleanSchema
  .optional()
  .describe("When true, validates the request without changing any resource.");

const sourceMetadataSchema = payloadSchema
  .optional()
  .describe("Metadata about the managed rule group this rule group is copied from.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .optional()
  .describe("Pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Maximum number of objects to return, between 1 and 100.");

const scopeSchema = z
  .enum(["MANAGED", "ACCOUNT"])
  .optional()
  .describe("ACCOUNT returns your rule groups, MANAGED returns AWS managed rule groups.");

const managedTypeSchema = z
  .enum(["AWS_MANAGED_THREAT_SIGNATURES", "AWS_MANAGED_DOMAIN_LISTS"])
  .optional()
  .describe("Category of the AWS managed rule group.");

const optionalTypeSchema = ruleGroupTypeSchema.optional();

const firewallIdentity = {
  FirewallArn: arnSchema.optional(),
  FirewallName: nameSchema.optional(),
};

const resourcePolicyBody = z.object({ ResourceArn: arnSchema });

/** Strict Zod input schema of every MCP tool, keyed by operation id. */
const SCHEMAS: Record<string, z.ZodTypeAny> = {
  AssociateFirewallPolicy: z.object({
    UpdateToken: updateTokenSchema.optional(),
    ...firewallIdentity,
    FirewallPolicyArn: arnSchema,
  }),
  AssociateSubnets: z.object({
    UpdateToken: updateTokenSchema.optional(),
    ...firewallIdentity,
    SubnetMappings: subnetMappingsSchema,
  }),
  CreateFirewall: z.object({
    FirewallName: nameSchema,
    FirewallPolicyArn: arnSchema,
    VpcId: vpcIdSchema,
    SubnetMappings: subnetMappingsSchema,
    DeleteProtection: booleanSchema.optional(),
    SubnetChangeProtection: booleanSchema.optional(),
    FirewallPolicyChangeProtection: booleanSchema.optional(),
    Description: descriptionSchema.optional(),
    Tags: tagListSchema.optional(),
    EncryptionConfiguration: encryptionSchema.optional(),
  }),
  CreateFirewallPolicy: z.object({
    FirewallPolicyName: nameSchema,
    FirewallPolicy: policyBodySchema,
    Description: descriptionSchema.optional(),
    Tags: tagListSchema.optional(),
    DryRun: dryRunSchema,
    EncryptionConfiguration: encryptionSchema.optional(),
  }),
  CreateRuleGroup: z.object({
    RuleGroupName: nameSchema,
    RuleGroup: ruleBodySchema.optional(),
    Rules: rulesStringSchema.optional(),
    Type: ruleGroupTypeSchema,
    Description: descriptionSchema.optional(),
    Capacity: capacitySchema,
    Tags: tagListSchema.optional(),
    DryRun: dryRunSchema,
    EncryptionConfiguration: encryptionSchema.optional(),
    SourceMetadata: sourceMetadataSchema,
  }),
  CreateTLSInspectionConfiguration: z.object({
    TLSInspectionConfigurationName: nameSchema,
    TLSInspectionConfiguration: tlsConfigurationSchema,
    Description: descriptionSchema.optional(),
    Tags: tagListSchema.optional(),
    EncryptionConfiguration: encryptionSchema.optional(),
  }),
  DeleteFirewall: z.object({ ...firewallIdentity }),
  DeleteFirewallPolicy: z.object({
    FirewallPolicyName: nameSchema.optional(),
    FirewallPolicyArn: arnSchema.optional(),
  }),
  DeleteResourcePolicy: resourcePolicyBody,
  DeleteRuleGroup: z.object({
    RuleGroupName: nameSchema.optional(),
    RuleGroupArn: arnSchema.optional(),
    Type: optionalTypeSchema,
  }),
  DeleteTLSInspectionConfiguration: z.object({
    TLSInspectionConfigurationArn: arnSchema.optional(),
    TLSInspectionConfigurationName: nameSchema.optional(),
  }),
  DescribeFirewall: z.object({ ...firewallIdentity }),
  DescribeFirewallPolicy: z.object({
    FirewallPolicyName: nameSchema.optional(),
    FirewallPolicyArn: arnSchema.optional(),
  }),
  DescribeLoggingConfiguration: z.object({ ...firewallIdentity }),
  DescribeResourcePolicy: resourcePolicyBody,
  DescribeRuleGroup: z.object({
    RuleGroupName: nameSchema.optional(),
    RuleGroupArn: arnSchema.optional(),
    Type: optionalTypeSchema,
  }),
  DescribeRuleGroupMetadata: z.object({
    RuleGroupName: nameSchema.optional(),
    RuleGroupArn: arnSchema.optional(),
    Type: optionalTypeSchema,
  }),
  DescribeTLSInspectionConfiguration: z.object({
    TLSInspectionConfigurationArn: arnSchema.optional(),
    TLSInspectionConfigurationName: nameSchema.optional(),
  }),
  DisassociateSubnets: z.object({
    UpdateToken: updateTokenSchema.optional(),
    ...firewallIdentity,
    SubnetIds: z
      .array(subnetIdSchema)
      .min(1)
      .max(64)
      .describe("Subnet identifiers to disassociate."),
  }),
  ListFirewallPolicies: z.object({
    NextToken: nextTokenSchema,
    MaxResults: maxResultsSchema,
  }),
  ListFirewalls: z.object({
    NextToken: nextTokenSchema,
    VpcIds: z
      .array(vpcIdSchema)
      .max(64)
      .optional()
      .describe("Only list firewalls for these VPCs."),
    MaxResults: maxResultsSchema,
  }),
  ListRuleGroups: z.object({
    NextToken: nextTokenSchema,
    MaxResults: maxResultsSchema,
    Scope: scopeSchema,
    ManagedType: managedTypeSchema,
    Type: optionalTypeSchema,
  }),
  ListTLSInspectionConfigurations: z.object({
    NextToken: nextTokenSchema,
    MaxResults: maxResultsSchema,
  }),
  ListTagsForResource: z.object({
    NextToken: nextTokenSchema,
    MaxResults: maxResultsSchema,
    ResourceArn: arnSchema,
  }),
  PutResourcePolicy: z.object({
    ResourceArn: arnSchema,
    Policy: z
      .string()
      .min(1)
      .max(395_000)
      .describe("IAM policy document to attach to the resource."),
  }),
  TagResource: z.object({
    ResourceArn: arnSchema,
    Tags: tagListSchema,
  }),
  UntagResource: z.object({
    ResourceArn: arnSchema,
    TagKeys: tagKeyListSchema,
  }),
  UpdateFirewallDeleteProtection: z.object({
    UpdateToken: updateTokenSchema.optional(),
    ...firewallIdentity,
    DeleteProtection: booleanSchema.describe("True protects the firewall against deletion."),
  }),
  UpdateFirewallDescription: z.object({
    UpdateToken: updateTokenSchema.optional(),
    ...firewallIdentity,
    Description: descriptionSchema.optional(),
  }),
  UpdateFirewallEncryptionConfiguration: z.object({
    UpdateToken: updateTokenSchema.optional(),
    ...firewallIdentity,
    EncryptionConfiguration: encryptionSchema.optional(),
  }),
  UpdateFirewallPolicy: z.object({
    UpdateToken: updateTokenSchema,
    FirewallPolicyArn: arnSchema.optional(),
    FirewallPolicyName: nameSchema.optional(),
    FirewallPolicy: policyBodySchema,
    Description: descriptionSchema.optional(),
    DryRun: dryRunSchema,
    EncryptionConfiguration: encryptionSchema.optional(),
  }),
  UpdateFirewallPolicyChangeProtection: z.object({
    UpdateToken: updateTokenSchema.optional(),
    ...firewallIdentity,
    FirewallPolicyChangeProtection: booleanSchema.describe(
      "True protects the firewall against firewall policy changes."
    ),
  }),
  UpdateLoggingConfiguration: z.object({
    ...firewallIdentity,
    LoggingConfiguration: loggingConfigurationSchema.optional(),
  }),
  UpdateRuleGroup: z.object({
    UpdateToken: updateTokenSchema,
    RuleGroupArn: arnSchema.optional(),
    RuleGroupName: nameSchema.optional(),
    RuleGroup: ruleBodySchema.optional(),
    Rules: rulesStringSchema.optional(),
    Type: optionalTypeSchema,
    Description: descriptionSchema.optional(),
    DryRun: dryRunSchema,
    EncryptionConfiguration: encryptionSchema.optional(),
    SourceMetadata: sourceMetadataSchema,
  }),
  UpdateSubnetChangeProtection: z.object({
    UpdateToken: updateTokenSchema.optional(),
    ...firewallIdentity,
    SubnetChangeProtection: booleanSchema.describe(
      "True protects the firewall against subnet association changes."
    ),
  }),
  UpdateTLSInspectionConfiguration: z.object({
    TLSInspectionConfigurationArn: arnSchema.optional(),
    TLSInspectionConfigurationName: nameSchema.optional(),
    TLSInspectionConfiguration: tlsConfigurationSchema,
    Description: descriptionSchema.optional(),
    EncryptionConfiguration: encryptionSchema.optional(),
    UpdateToken: updateTokenSchema,
  }),
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: NetworkFirewallClient) => Promise<unknown>;
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: NetworkFirewallClient;
}

/** Callable SDK method signature shared by every generated operation method. */
type Invoke = (body: JsonObject) => Promise<JsonObject>;

let shared: NetworkFirewallClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): NetworkFirewallClient {
  if (shared === null) {
    shared = new NetworkFirewallClient();
  }
  return shared;
}

function methodName(operationId: string): string {
  return `${operationId.charAt(0).toLowerCase()}${operationId.slice(1)}`;
}

function invokeOn(client: NetworkFirewallClient, operationId: string): Invoke {
  const name = methodName(operationId);
  const target = (client as unknown as Record<string, unknown>)[name];
  if (typeof target !== "function") {
    throw new Error(`SDK method ${name} is not available`);
  }
  const call = target as Invoke;
  return (body: JsonObject): Promise<JsonObject> => call.call(client, body);
}

/**
 * Parses `input` with `schema`, throwing a credential-free message that lists
 * only the failing paths and codes, never the offending values.
 */
function parseStrict(schema: z.ZodTypeAny, input: unknown): JsonObject {
  const result = schema.safeParse(input);
  if (result.success) {
    return result.data as JsonObject;
  }
  const details = result.error.issues
    .slice(0, 5)
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.code}`)
    .join("; ");
  throw new Error(`Invalid input: ${redactSecrets(details)}`);
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((endpoint) => {
  const schema = SCHEMAS[endpoint.operationId];
  if (schema === undefined) {
    throw new Error(`No Zod schema registered for ${endpoint.operationId}`);
  }
  return {
    name: endpoint.operationId,
    description: endpoint.operationId.replace(/([a-z])([A-Z])/g, "$1 $2"),
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: schema,
    handler: (input: unknown, client?: NetworkFirewallClient): Promise<unknown> => {
      const parsed = parseStrict(schema, input);
      return invokeOn(client ?? getSharedClient(), endpoint.operationId)(parsed);
    },
  };
});

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: NetworkFirewallClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${redactSecrets(name)}`);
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
