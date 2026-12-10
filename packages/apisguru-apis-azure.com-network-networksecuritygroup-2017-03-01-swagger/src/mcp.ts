import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NetworkSecurityGroup,
  type NetworkSecurityGroupListResult,
  type SecurityRule,
  type SecurityRuleListResult,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Azure Network Security Group API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2017-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const NSG_SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups";
const NSG_RESOURCE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups";
const NSG_PATH = `${NSG_RESOURCE_PATH}/{networkSecurityGroupName}`;
const RULES_PATH = `${NSG_PATH}/securityRules`;
const RULE_PATH = `${RULES_PATH}/{securityRuleName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-03-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const networkSecurityGroupNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the network security group");

const securityRuleNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the security rule");

const accessSchema = z.enum(["Allow", "Deny"]).describe("Whether network traffic is allowed or denied");

const directionSchema = z.enum(["Inbound", "Outbound"]).describe("The direction the rule is evaluated on");

const protocolSchema = z.enum(["Tcp", "Udp", "*"]).describe("Network protocol this rule applies to");

const securityRulePropertiesSchema = z
  .object({
    access: accessSchema,
    description: z.string().max(140).optional().describe("A description for this rule"),
    destinationAddressPrefix: z.string().min(1).describe("The destination address prefix"),
    destinationPortRange: z.string().min(1).optional().describe("The destination port or range"),
    direction: directionSchema,
    priority: z.number().int().min(100).max(4096).optional().describe("The priority of the rule"),
    protocol: protocolSchema,
    provisioningState: z.string().optional().describe("The provisioning state of the resource"),
    sourceAddressPrefix: z.string().min(1).describe("The source address prefix"),
    sourcePortRange: z.string().min(1).optional().describe("The source port or range"),
  })
  .strict();

const subResourceSchema = z.object({ id: z.string().optional() }).strict();

const securityRuleSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    properties: securityRulePropertiesSchema.optional(),
  })
  .strict();

const nsgPropertiesSchema = z
  .object({
    defaultSecurityRules: z.array(securityRuleSchema).optional(),
    networkInterfaces: z.array(subResourceSchema).optional(),
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
    securityRules: z.array(securityRuleSchema).optional(),
    subnets: z.array(subResourceSchema).optional(),
  })
  .strict();

const networkSecurityGroupSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    properties: nsgPropertiesSchema.optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const nsgListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const nsgSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const nsgGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    expand: z.string().min(1).optional().describe("Expands referenced resources"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const nsgWriteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    networkSecurityGroup: networkSecurityGroupSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const ruleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: securityRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const ruleWriteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: securityRuleNameSchema,
    securityRule: securityRuleSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "network_security_groups_list_all",
      description: "Gets all network security groups in a subscription.",
      method: "GET",
      path: NSG_SUBSCRIPTION_PATH,
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<NetworkSecurityGroupListResult> =>
          client.listAll({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "network_security_groups_list",
      description: "Gets all network security groups in a resource group.",
      method: "GET",
      path: NSG_RESOURCE_PATH,
      operationId: "NetworkSecurityGroups_List",
      inputSchema: nsgListSchema,
      handler: (input) =>
        run(nsgListSchema, input, async (parsed): Promise<NetworkSecurityGroupListResult> =>
          client.list(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "network_security_groups_delete",
      description: "Deletes the specified network security group (long running operation).",
      method: "DELETE",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, async (parsed): Promise<null> => {
          await client.deleteNetworkSecurityGroup(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "network_security_groups_get",
      description: "Gets the specified network security group.",
      method: "GET",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: nsgGetSchema,
      handler: (input) =>
        run(nsgGetSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          client.get(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
            },
            { apiVersion: parsed.apiVersion, expand: parsed.expand }
          )
        ),
    },
    {
      name: "network_security_groups_create_or_update",
      description:
        "Creates or updates a network security group in the specified resource group (long running operation).",
      method: "PUT",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: nsgWriteSchema,
      handler: (input) =>
        run(nsgWriteSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          client.createOrUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
            },
            parsed.networkSecurityGroup,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "security_rules_list",
      description: "Gets all security rules in a network security group.",
      method: "GET",
      path: RULES_PATH,
      operationId: "SecurityRules_List",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, async (parsed): Promise<SecurityRuleListResult> =>
          client.listSecurityRules(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "security_rules_delete",
      description: "Deletes the specified network security rule (long running operation).",
      method: "DELETE",
      path: RULE_PATH,
      operationId: "SecurityRules_Delete",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, async (parsed): Promise<null> => {
          await client.deleteSecurityRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              securityRuleName: parsed.securityRuleName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "security_rules_get",
      description: "Get the specified network security rule.",
      method: "GET",
      path: RULE_PATH,
      operationId: "SecurityRules_Get",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, async (parsed): Promise<SecurityRule> =>
          client.getSecurityRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              securityRuleName: parsed.securityRuleName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "security_rules_create_or_update",
      description: "Creates or updates a security rule in the specified network security group (long running operation).",
      method: "PUT",
      path: RULE_PATH,
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: ruleWriteSchema,
      handler: (input) =>
        run(ruleWriteSchema, input, async (parsed): Promise<SecurityRule> =>
          client.createOrUpdateSecurityRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              securityRuleName: parsed.securityRuleName,
            },
            parsed.securityRule,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
