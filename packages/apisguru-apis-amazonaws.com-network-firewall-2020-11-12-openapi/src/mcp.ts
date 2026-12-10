/**
 * Semantic MCP server for AWS Network Firewall (2020-11-12).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  NetworkFirewallClient,
  getOperation,
  type JsonObject,
} from "./client";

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
  .describe("Tag keys to remove from the resource.");

const ruleGroupTypeSchema = z
  .enum(["STATELESS", "STATEFUL"])
  .describe("Whether the rule group contains stateless or stateful rules.");

const capacitySchema = z
  .number()
  .int()
  .min(0)
  .describe("Maximum operating resources the rule group can use; fixed at creation.");

const ruleBodySchema = z
  .record(z.unknown())
  .describe("Rule group rules: RuleVariables, ReferenceSets, RulesSource and StatefulRuleOptions.");

const rulesStringSchema = z
  .string()
  .max(2_000_000)
  .describe("Suricata flat-format rules, one rule per line.");

const policyBodySchema = z
  .record(z.unknown())
  .describe("Firewall policy definition: rule group references, default actions and options.");

const tlsConfigurationSchema = z
  .record(z.unknown())
  .describe("TLS inspection configuration: server certificate configurations and scopes.");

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
            .record(z.string())
            .describe("Destination location, e.g. { logGroup: \"alert-log-group\" }."),
        })
      )
      .describe("Logging destinations of the firewall."),
  })
  .describe("Logging configuration for a firewall.");

const dryRunSchema = booleanSchema
  .optional()
  .describe("When true, validates the request without changing any resource.");

const sourceMetadataSchema = z
  .record(z.unknown())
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

/** Strict Zod input schema of every MCP tool, keyed by operation id. */
const SCHEMAS: Record<string, z.ZodTypeAny> = {
  AssociateFirewallPolicy: z.object({
    UpdateToken: updateTokenSchema.optional(),
    FirewallArn: arnSchema.optional(),
    FirewallName: nameSchema.optional(),
    FirewallPolicyArn: arnSchema,
  }),
  AssociateSubnets: z.object({
    UpdateToken: updateTokenSchema.optional(),
    FirewallArn: arnSchema.optional(),
    FirewallName: nameSchema.optional(),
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
  DeleteFirewall: z.object({
    FirewallName: nameSchema.optional(),
    FirewallArn: arnSchema.optional(),
  }),
  DeleteFirewallPolicy: z.object({
    FirewallPolicyName: nameSchema.optional(),
    FirewallPolicyArn: arnSchema.optional(),
  }),
  DeleteResourcePolicy: z.object({ ResourceArn: arnSchema }),
  DeleteRuleGroup: z.object({
    RuleGroupName: nameSchema.optional(),
    RuleGroupArn: arnSchema.optional(),
    Type: optionalTypeSchema,
  }),
  DeleteTLSInspectionConfiguration: z.object({
    TLSInspectionConfigurationArn: arnSchema.optional(),
    TLSInspectionConfigurationName: nameSchema.optional(),
  }),
  DescribeFirewall: z.object({
    FirewallName: nameSchema.optional(),
    FirewallArn: arnSchema.optional(),
  }),
  DescribeFirewallPolicy: z.object({
    FirewallPolicyName: nameSchema.optional(),
    FirewallPolicyArn: arnSchema.optional(),
  }),
  DescribeLoggingConfiguration: z.object({
    FirewallArn: arnSchema.optional(),
    FirewallName: nameSchema.optional(),
  }),
  DescribeResourcePolicy: z.object({ ResourceArn: arnSchema }),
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
    FirewallArn: arnSchema.optional(),
    FirewallName: nameSchema.optional(),
    SubnetIds: z.array(subnetIdSchema).min(1).describe("Subnet identifiers to disassociate."),
  }),
  ListFirewallPolicies: z.object({
    NextToken: nextTokenSchema,
    MaxResults: maxResultsSchema,
  }),
  ListFirewalls: z.object({
    NextToken: nextTokenSchema,
    VpcIds: z.array(vpcIdSchema).optional().describe("Only list firewalls for these VPCs."),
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
    Policy: z.string().min(1).max(395_000).describe("IAM policy document to attach to the resource."),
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
    FirewallArn: arnSchema.optional(),
    FirewallName: nameSchema.optional(),
    DeleteProtection: booleanSchema.describe("True protects the firewall against deletion."),
  }),
  UpdateFirewallDescription: z.object({
    UpdateToken: updateTokenSchema.optional(),
    FirewallArn: arnSchema.optional(),
    FirewallName: nameSchema.optional(),
    Description: descriptionSchema.optional(),
  }),
  UpdateFirewallEncryptionConfiguration: z.object({
    UpdateToken: updateTokenSchema.optional(),
    FirewallArn: arnSchema.optional(),
    FirewallName: nameSchema.optional(),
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
    FirewallArn: arnSchema.optional(),
    FirewallName: nameSchema.optional(),
    FirewallPolicyChangeProtection: booleanSchema.describe(
      "True protects the firewall against firewall policy changes."
    ),
  }),
  UpdateLoggingConfiguration: z.object({
    FirewallArn: arnSchema.optional(),
    FirewallName: nameSchema.optional(),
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
    FirewallArn: arnSchema.optional(),
    FirewallName: nameSchema.optional(),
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

let sharedClient: NetworkFirewallClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): NetworkFirewallClient {
  if (sharedClient === null) {
    sharedClient = new NetworkFirewallClient();
  }
  return sharedClient;
}

type ClientInvoker = (body: JsonObject) => Promise<JsonObject>;

function invokerFor(operationId: string): ClientInvoker {
  const methodName = `${operationId.charAt(0).toLowerCase()}${operationId.slice(1)}`;
  return async (body: JsonObject): Promise<JsonObject> => {
    const client = getSharedClient();
    const target = (client as unknown as Record<string, unknown>)[methodName];
    if (typeof target !== "function") {
      throw new Error(`SDK method ${methodName} is not available`);
    }
    const invoke = target as ClientInvoker;
    return invoke.call(client, body);
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = Object.entries(SCHEMAS).map(([operationId, inputSchema]) => {
  const operation = getOperation(operationId);
  if (operation === undefined) {
    throw new Error(`No OpenAPI operation registered for ${operationId}`);
  }
  const invoke = invokerFor(operationId);
  return {
    name: operationId,
    description: operation.description,
    method: operation.method,
    path: operation.path,
    inputSchema,
    handler: (input: unknown, client?: NetworkFirewallClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      if (client === undefined) {
        return invoke(parsed);
      }
      const methodName = `${operationId.charAt(0).toLowerCase()}${operationId.slice(1)}`;
      const target = (client as unknown as Record<string, unknown>)[methodName];
      if (typeof target !== "function") {
        throw new Error(`SDK method ${methodName} is not available`);
      }
      const call = target as ClientInvoker;
      return call.call(client, parsed);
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
