import { z } from "zod";
import {
  ApiError,
  NetworkSecurityGroupClient,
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

/** Semantic MCP server exposing every operation of the network security groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_OP = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups";
const GROUP_OP = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups";
const GROUP_ITEM_OP = `${GROUP_OP}/{networkSecurityGroupName}`;
const DEFAULT_RULES_OP = `${GROUP_ITEM_OP}/defaultSecurityRules`;
const DEFAULT_RULE_ITEM_OP = `${DEFAULT_RULES_OP}/{defaultSecurityRuleName}`;
const RULES_OP = `${GROUP_ITEM_OP}/securityRules`;
const RULE_ITEM_OP = `${RULES_OP}/{securityRuleName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const networkSecurityGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the network security group");

const securityRuleNameSchema = z.string().min(1).describe("The name of the security rule");

const defaultSecurityRuleNameSchema = z
  .string()
  .min(1)
  .describe("The name of the default security rule");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2018-06-01");

const expandSchema = z.string().optional().describe("Expands referenced resources");

const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Resource tags as a string to string map");

const securityRulePropertiesSchema = z
  .object({
    description: z.string().optional(),
    protocol: z.enum(["Tcp", "Udp", "*"]).optional(),
    sourcePortRange: z.string().optional(),
    destinationPortRange: z.string().optional(),
    sourceAddressPrefix: z.string().optional(),
    destinationAddressPrefix: z.string().optional(),
    sourcePortRanges: z.array(z.string()).optional(),
    destinationPortRanges: z.array(z.string()).optional(),
    sourceAddressPrefixes: z.array(z.string()).optional(),
    destinationAddressPrefixes: z.array(z.string()).optional(),
    access: z.enum(["Allow", "Deny"]).optional(),
    priority: z.number().int().optional(),
    direction: z.enum(["Inbound", "Outbound"]).optional(),
    provisioningState: z.string().optional(),
  })
  .strict();

const securityRuleSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    etag: z.string().optional(),
    tags: tagsSchema,
    properties: securityRulePropertiesSchema.optional(),
  })
  .strict()
  .describe("Network security rule");

const networkSecurityGroupSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    etag: z.string().optional(),
    tags: tagsSchema,
    properties: z
      .object({
        resourceGuid: z.string().optional(),
        provisioningState: z.string().optional(),
        securityRules: z.array(securityRuleSchema).optional(),
        defaultSecurityRules: z.array(securityRuleSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Network security group resource");

const tagsObjectSchema = z
  .object({ tags: tagsSchema })
  .strict()
  .describe("Tags object for patch operations");

const commonShape = {
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
};

const subscriptionScopeSchema = z.object({ ...commonShape }).strict();

const groupScopeSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    ...commonShape,
  })
  .strict();

const groupItemSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    ...commonShape,
  })
  .strict();

const groupGetSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    expand: expandSchema,
    ...commonShape,
  })
  .strict();

const groupBodySchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    body: networkSecurityGroupSchema,
    ...commonShape,
  })
  .strict();

const groupTagsSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    body: tagsObjectSchema,
    ...commonShape,
  })
  .strict();

const defaultRuleSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    defaultSecurityRuleName: defaultSecurityRuleNameSchema,
    ...commonShape,
  })
  .strict();

const ruleItemSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: securityRuleNameSchema,
    ...commonShape,
  })
  .strict();

const ruleBodySchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: securityRuleNameSchema,
    body: securityRuleSchema,
    ...commonShape,
  })
  .strict();

type SubscriptionScopeInput = z.infer<typeof subscriptionScopeSchema>;
type GroupScopeInput = z.infer<typeof groupScopeSchema>;
type GroupItemInput = z.infer<typeof groupItemSchema>;
type GroupGetInput = z.infer<typeof groupGetSchema>;
type GroupBodyInput = z.infer<typeof groupBodySchema>;
type GroupTagsInput = z.infer<typeof groupTagsSchema>;
type DefaultRuleInput = z.infer<typeof defaultRuleSchema>;
type RuleItemInput = z.infer<typeof ruleItemSchema>;
type RuleBodyInput = z.infer<typeof ruleBodySchema>;

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
export function createMcpTools(client: NetworkSecurityGroupClient): readonly McpTool[] {
  return [
    {
      name: "list_all_network_security_groups",
      description: `Gets all network security groups in a subscription from GET ${SUBSCRIPTION_OP}.`,
      method: "GET",
      path: SUBSCRIPTION_OP,
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed: SubscriptionScopeInput): Promise<NetworkSecurityGroupListResult> =>
          client.listAllNetworkSecurityGroups({ ...parsed })
        ),
    },
    {
      name: "list_network_security_groups",
      description: `Gets all network security groups in a resource group from GET ${GROUP_OP}.`,
      method: "GET",
      path: GROUP_OP,
      operationId: "NetworkSecurityGroups_List",
      inputSchema: groupScopeSchema,
      handler: (input) =>
        run(groupScopeSchema, input, async (parsed: GroupScopeInput): Promise<NetworkSecurityGroupListResult> =>
          client.listNetworkSecurityGroups({ ...parsed })
        ),
    },
    {
      name: "get_network_security_group",
      description: `Gets the specified network security group from GET ${GROUP_ITEM_OP}.`,
      method: "GET",
      path: GROUP_ITEM_OP,
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: groupGetSchema,
      handler: (input) =>
        run(groupGetSchema, input, async (parsed: GroupGetInput): Promise<NetworkSecurityGroup> =>
          client.getNetworkSecurityGroup({ ...parsed })
        ),
    },
    {
      name: "create_or_update_network_security_group",
      description: `Creates or updates a network security group with PUT ${GROUP_ITEM_OP}.`,
      method: "PUT",
      path: GROUP_ITEM_OP,
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: groupBodySchema,
      handler: (input) =>
        run(groupBodySchema, input, async (parsed: GroupBodyInput): Promise<NetworkSecurityGroup> =>
          client.createOrUpdateNetworkSecurityGroup({ ...parsed })
        ),
    },
    {
      name: "update_network_security_group_tags",
      description: `Updates a network security group tags with PATCH ${GROUP_ITEM_OP}.`,
      method: "PATCH",
      path: GROUP_ITEM_OP,
      operationId: "NetworkSecurityGroups_UpdateTags",
      inputSchema: groupTagsSchema,
      handler: (input) =>
        run(groupTagsSchema, input, async (parsed: GroupTagsInput): Promise<NetworkSecurityGroup> =>
          client.updateNetworkSecurityGroupTags({ ...parsed })
        ),
    },
    {
      name: "delete_network_security_group",
      description: `Deletes the specified network security group with DELETE ${GROUP_ITEM_OP}.`,
      method: "DELETE",
      path: GROUP_ITEM_OP,
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: groupItemSchema,
      handler: (input) =>
        run(groupItemSchema, input, async (parsed: GroupItemInput): Promise<void> =>
          client.deleteNetworkSecurityGroup({ ...parsed })
        ),
    },
    {
      name: "list_default_security_rules",
      description: `Gets all default security rules in a network security group from GET ${DEFAULT_RULES_OP}.`,
      method: "GET",
      path: DEFAULT_RULES_OP,
      operationId: "DefaultSecurityRules_List",
      inputSchema: groupItemSchema,
      handler: (input) =>
        run(groupItemSchema, input, async (parsed: GroupItemInput): Promise<SecurityRuleListResult> =>
          client.listDefaultSecurityRules({ ...parsed })
        ),
    },
    {
      name: "get_default_security_rule",
      description: `Gets the specified default network security rule from GET ${DEFAULT_RULE_ITEM_OP}.`,
      method: "GET",
      path: DEFAULT_RULE_ITEM_OP,
      operationId: "DefaultSecurityRules_Get",
      inputSchema: defaultRuleSchema,
      handler: (input) =>
        run(defaultRuleSchema, input, async (parsed: DefaultRuleInput): Promise<SecurityRule> =>
          client.getDefaultSecurityRule({ ...parsed })
        ),
    },
    {
      name: "list_security_rules",
      description: `Gets all security rules in a network security group from GET ${RULES_OP}.`,
      method: "GET",
      path: RULES_OP,
      operationId: "SecurityRules_List",
      inputSchema: groupItemSchema,
      handler: (input) =>
        run(groupItemSchema, input, async (parsed: GroupItemInput): Promise<SecurityRuleListResult> =>
          client.listSecurityRules({ ...parsed })
        ),
    },
    {
      name: "get_security_rule",
      description: `Gets the specified network security rule from GET ${RULE_ITEM_OP}.`,
      method: "GET",
      path: RULE_ITEM_OP,
      operationId: "SecurityRules_Get",
      inputSchema: ruleItemSchema,
      handler: (input) =>
        run(ruleItemSchema, input, async (parsed: RuleItemInput): Promise<SecurityRule> =>
          client.getSecurityRule({ ...parsed })
        ),
    },
    {
      name: "create_or_update_security_rule",
      description: `Creates or updates a security rule with PUT ${RULE_ITEM_OP}.`,
      method: "PUT",
      path: RULE_ITEM_OP,
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: ruleBodySchema,
      handler: (input) =>
        run(ruleBodySchema, input, async (parsed: RuleBodyInput): Promise<SecurityRule> =>
          client.createOrUpdateSecurityRule({ ...parsed })
        ),
    },
    {
      name: "delete_security_rule",
      description: `Deletes the specified network security rule with DELETE ${RULE_ITEM_OP}.`,
      method: "DELETE",
      path: RULE_ITEM_OP,
      operationId: "SecurityRules_Delete",
      inputSchema: ruleItemSchema,
      handler: (input) =>
        run(ruleItemSchema, input, async (parsed: RuleItemInput): Promise<void> =>
          client.deleteSecurityRule({ ...parsed })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkSecurityGroupClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkSecurityGroupClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkSecurityGroupClient());
