import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NetworkSecurityGroup,
  type NetworkSecurityGroupListResult,
  type SecurityRule,
  type SecurityRuleListResult,
  type TagsObject,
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

/** Semantic MCP server exposing every operation of the network security group API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2018-02-01-swagger";
const SERVER_VERSION = "2018-02-01";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const SUBSCRIPTION_GROUPS_PATH = `${SUBSCRIPTION_PATH}/providers/Microsoft.Network/networkSecurityGroups`;
const GROUP_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups`;
const GROUP_ITEM_PATH = `${GROUP_PATH}/{networkSecurityGroupName}`;
const DEFAULT_RULE_PATH = `${GROUP_ITEM_PATH}/defaultSecurityRules`;
const DEFAULT_RULE_ITEM_PATH = `${DEFAULT_RULE_PATH}/{defaultSecurityRuleName}`;
const RULE_PATH = `${GROUP_ITEM_PATH}/securityRules`;
const RULE_ITEM_PATH = `${RULE_PATH}/{securityRuleName}`;

const resourceGroup = z.string().min(1).describe("The name of the resource group.");
const nsgName = z.string().min(1).describe("The name of the network security group.");
const securityRuleName = z.string().min(1).describe("The name of the security rule.");

const tagsSchema = z.record(z.string()).describe("Resource tags as a string map.").optional();

const securityRulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).optional(),
    description: z.string().optional(),
    destinationAddressPrefix: z.string().optional(),
    destinationAddressPrefixes: z.array(z.string()).optional(),
    destinationPortRange: z.string().optional(),
    destinationPortRanges: z.array(z.string()).optional(),
    direction: z.enum(["Inbound", "Outbound"]).optional(),
    priority: z.number().int().optional(),
    protocol: z.enum(["Tcp", "Udp", "*"]).optional(),
    provisioningState: z.string().optional(),
    sourceAddressPrefix: z.string().optional(),
    sourceAddressPrefixes: z.array(z.string()).optional(),
    sourcePortRange: z.string().optional(),
    sourcePortRanges: z.array(z.string()).optional(),
  })
  .strict()
  .describe("Security rule properties.");

const securityRuleSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: securityRulePropertiesSchema.optional(),
  })
  .strict()
  .describe("Network security rule payload.");

const nsgPropertiesSchema = z
  .object({
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
    securityRules: z.array(securityRuleSchema).optional(),
    defaultSecurityRules: z.array(securityRuleSchema).optional(),
  })
  .strict()
  .describe("Network security group properties.");

const nsgSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: nsgPropertiesSchema.optional(),
  })
  .strict()
  .describe("Network security group payload.");

const noInputSchema = z.object({}).strict();

const groupSchema = z.object({ resourceGroupName: resourceGroup }).strict();
const groupItemSchema = z
  .object({ resourceGroupName: resourceGroup, networkSecurityGroupName: nsgName })
  .strict();
const groupGetSchema = z
  .object({
    resourceGroupName: resourceGroup,
    networkSecurityGroupName: nsgName,
    expand: z.string().min(1).optional().describe("Expands referenced resources."),
  })
  .strict();
const groupTagsSchema = z
  .object({
    resourceGroupName: resourceGroup,
    networkSecurityGroupName: nsgName,
    tags: tagsSchema,
  })
  .strict();
const groupCreateSchema = z
  .object({
    resourceGroupName: resourceGroup,
    networkSecurityGroupName: nsgName,
    networkSecurityGroup: nsgSchema,
  })
  .strict();
const defaultRuleItemSchema = z
  .object({
    resourceGroupName: resourceGroup,
    networkSecurityGroupName: nsgName,
    defaultSecurityRuleName: z.string().min(1).describe("The name of the default security rule."),
  })
  .strict();
const ruleItemSchema = z
  .object({
    resourceGroupName: resourceGroup,
    networkSecurityGroupName: nsgName,
    securityRuleName,
  })
  .strict();
const ruleCreateSchema = z
  .object({
    resourceGroupName: resourceGroup,
    networkSecurityGroupName: nsgName,
    securityRuleName,
    securityRule: securityRuleSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
      name: "list_all_network_security_groups",
      description: "Gets all network security groups in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_GROUPS_PATH,
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: noInputSchema,
      handler: (input) =>
        run(noInputSchema, input, async (): Promise<NetworkSecurityGroupListResult> =>
          client.listAllNetworkSecurityGroups()
        ),
    },
    {
      name: "list_network_security_groups",
      description: "Gets all network security groups in a resource group.",
      method: "GET",
      path: GROUP_PATH,
      operationId: "NetworkSecurityGroups_List",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<NetworkSecurityGroupListResult> =>
          client.listNetworkSecurityGroups(parsed.resourceGroupName)
        ),
    },
    {
      name: "delete_network_security_group",
      description: "Deletes the specified network security group.",
      method: "DELETE",
      path: GROUP_ITEM_PATH,
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: groupItemSchema,
      handler: (input) =>
        run(groupItemSchema, input, async (parsed): Promise<void> =>
          client.deleteNetworkSecurityGroup(parsed.resourceGroupName, parsed.networkSecurityGroupName)
        ),
    },
    {
      name: "get_network_security_group",
      description: "Gets the specified network security group.",
      method: "GET",
      path: GROUP_ITEM_PATH,
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: groupGetSchema,
      handler: (input) =>
        run(groupGetSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          client.getNetworkSecurityGroup(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            { expand: parsed.expand }
          )
        ),
    },
    {
      name: "update_network_security_group_tags",
      description: "Updates a network security group tags.",
      method: "PATCH",
      path: GROUP_ITEM_PATH,
      operationId: "NetworkSecurityGroups_UpdateTags",
      inputSchema: groupTagsSchema,
      handler: (input) =>
        run(groupTagsSchema, input, async (parsed): Promise<NetworkSecurityGroup> => {
          const body: TagsObject = { tags: parsed.tags };
          return client.updateNetworkSecurityGroupTags(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            body
          );
        }),
    },
    {
      name: "create_or_update_network_security_group",
      description: "Creates or updates a network security group in the specified resource group.",
      method: "PUT",
      path: GROUP_ITEM_PATH,
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: groupCreateSchema,
      handler: (input) =>
        run(groupCreateSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          client.createOrUpdateNetworkSecurityGroup(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.networkSecurityGroup
          )
        ),
    },
    {
      name: "list_default_security_rules",
      description: "Gets all default security rules in a network security group.",
      method: "GET",
      path: DEFAULT_RULE_PATH,
      operationId: "DefaultSecurityRules_List",
      inputSchema: groupItemSchema,
      handler: (input) =>
        run(groupItemSchema, input, async (parsed): Promise<SecurityRuleListResult> =>
          client.listDefaultSecurityRules(parsed.resourceGroupName, parsed.networkSecurityGroupName)
        ),
    },
    {
      name: "get_default_security_rule",
      description: "Get the specified default network security rule.",
      method: "GET",
      path: DEFAULT_RULE_ITEM_PATH,
      operationId: "DefaultSecurityRules_Get",
      inputSchema: defaultRuleItemSchema,
      handler: (input) =>
        run(defaultRuleItemSchema, input, async (parsed): Promise<SecurityRule> =>
          client.getDefaultSecurityRule(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.defaultSecurityRuleName
          )
        ),
    },
    {
      name: "list_security_rules",
      description: "Gets all security rules in a network security group.",
      method: "GET",
      path: RULE_PATH,
      operationId: "SecurityRules_List",
      inputSchema: groupItemSchema,
      handler: (input) =>
        run(groupItemSchema, input, async (parsed): Promise<SecurityRuleListResult> =>
          client.listSecurityRules(parsed.resourceGroupName, parsed.networkSecurityGroupName)
        ),
    },
    {
      name: "delete_security_rule",
      description: "Deletes the specified network security rule.",
      method: "DELETE",
      path: RULE_ITEM_PATH,
      operationId: "SecurityRules_Delete",
      inputSchema: ruleItemSchema,
      handler: (input) =>
        run(ruleItemSchema, input, async (parsed): Promise<void> =>
          client.deleteSecurityRule(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.securityRuleName
          )
        ),
    },
    {
      name: "get_security_rule",
      description: "Get the specified network security rule.",
      method: "GET",
      path: RULE_ITEM_PATH,
      operationId: "SecurityRules_Get",
      inputSchema: ruleItemSchema,
      handler: (input) =>
        run(ruleItemSchema, input, async (parsed): Promise<SecurityRule> =>
          client.getSecurityRule(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.securityRuleName
          )
        ),
    },
    {
      name: "create_or_update_security_rule",
      description: "Creates or updates a security rule in the specified network security group.",
      method: "PUT",
      path: RULE_ITEM_PATH,
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: ruleCreateSchema,
      handler: (input) =>
        run(ruleCreateSchema, input, async (parsed): Promise<SecurityRule> =>
          client.createOrUpdateSecurityRule(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.securityRuleName,
            parsed.securityRule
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
