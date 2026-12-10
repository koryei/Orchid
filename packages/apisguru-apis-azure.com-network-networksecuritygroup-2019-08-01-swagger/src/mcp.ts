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
import { withSubscription } from "./subscription";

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

/** Semantic MCP server exposing every operation of the Azure networkSecurityGroup API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionSchema = z
  .object({
    subscriptionId: z.string().min(1).optional().describe("Azure subscription id overriding the client default"),
  })
  .strict();

const resourceGroupSchema = z
  .object({
    resourceGroupName: z.string().min(1).describe("Name of the Azure resource group"),
    subscriptionId: z.string().min(1).optional().describe("Azure subscription id overriding the client default"),
  })
  .strict();

const nsgNameSchema = resourceGroupSchema.extend({
  networkSecurityGroupName: z.string().min(1).describe("Name of the network security group"),
});

const ruleNameSchema = nsgNameSchema.extend({
  securityRuleName: z.string().min(1).describe("Name of the security rule"),
});

const defaultRuleNameSchema = nsgNameSchema.extend({
  defaultSecurityRuleName: z.string().min(1).describe("Name of the default security rule"),
});

const getNsgSchema = nsgNameSchema.extend({
  expand: z.string().min(1).optional().describe("Expands referenced resources"),
});

const tagsSchema = nsgNameSchema.extend({
  tags: z.record(z.string()).optional().describe("Resource tags to merge onto the network security group"),
});

const securityRulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).optional().describe("Whether network traffic is allowed or denied"),
    direction: z.enum(["Inbound", "Outbound"]).optional().describe("Direction of the rule evaluation"),
    protocol: z.enum(["Tcp", "Udp", "Icmp", "Esp", "*", "Ah"]).optional().describe("Network protocol"),
    priority: z.number().int().min(100).max(4096).optional().describe("Rule priority between 100 and 4096"),
    description: z.string().max(140).optional().describe("Human readable rule description"),
    sourceAddressPrefix: z.string().optional().describe("CIDR or source IP range"),
    destinationAddressPrefix: z.string().optional().describe("CIDR or destination IP range"),
    sourcePortRange: z.string().optional().describe("Source port or range"),
    destinationPortRange: z.string().optional().describe("Destination port or range"),
    sourceAddressPrefixes: z.array(z.string()).optional().describe("Source address prefixes"),
    destinationAddressPrefixes: z.array(z.string()).optional().describe("Destination address prefixes"),
    sourcePortRanges: z.array(z.string()).optional().describe("Source port ranges"),
    destinationPortRanges: z.array(z.string()).optional().describe("Destination port ranges"),
  })
  .strict();

const securityRuleSchema = z
  .object({
    id: z.string().optional().describe("Resource id"),
    name: z.string().optional().describe("Rule name"),
    properties: securityRulePropertiesSchema.optional(),
  })
  .strict();

const nsgPropertiesSchema = z
  .object({
    securityRules: z.array(securityRuleSchema).optional().describe("Custom security rules"),
    resourceGuid: z.string().optional().describe("Resource GUID"),
  })
  .strict();

const nsgBodySchema = z
  .object({
    location: z.string().optional().describe("Azure region, e.g. eastus"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: nsgPropertiesSchema.optional(),
  })
  .strict();

const createNsgSchema = nsgNameSchema.extend({ body: nsgBodySchema });

const createRuleSchema = ruleNameSchema.extend({ body: securityRuleSchema });

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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
  const clientFor = (subscriptionId: string | undefined): OrchidClient =>
    withSubscription(client, subscriptionId);

  return [
    {
      name: "network_security_groups_list_all",
      description:
        "Gets all network security groups in a subscription. GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<NetworkSecurityGroupListResult> =>
          clientFor(parsed.subscriptionId).listAllNetworkSecurityGroups()
        ),
    },
    {
      name: "network_security_groups_list",
      description:
        "Gets all network security groups in a resource group. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<NetworkSecurityGroupListResult> =>
          clientFor(parsed.subscriptionId).listNetworkSecurityGroups(parsed.resourceGroupName)
        ),
    },
    {
      name: "network_security_groups_delete",
      description:
        "Deletes the specified network security group. DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: nsgNameSchema,
      handler: (input) =>
        run(nsgNameSchema, input, async (parsed): Promise<void> =>
          clientFor(parsed.subscriptionId).deleteNetworkSecurityGroup(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName
          )
        ),
    },
    {
      name: "network_security_groups_get",
      description:
        "Gets the specified network security group. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: getNsgSchema,
      handler: (input) =>
        run(getNsgSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          clientFor(parsed.subscriptionId).getNetworkSecurityGroup(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.expand
          )
        ),
    },
    {
      name: "network_security_groups_update_tags",
      description:
        "Updates a network security group tags. PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_UpdateTags",
      inputSchema: tagsSchema,
      handler: (input) =>
        run(tagsSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          clientFor(parsed.subscriptionId).updateNetworkSecurityGroupTags(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            { tags: parsed.tags }
          )
        ),
    },
    {
      name: "network_security_groups_create_or_update",
      description:
        "Creates or updates a network security group in the specified resource group. PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: createNsgSchema,
      handler: (input) =>
        run(createNsgSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          clientFor(parsed.subscriptionId).createOrUpdateNetworkSecurityGroup(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.body
          )
        ),
    },
    {
      name: "default_security_rules_list",
      description:
        "Gets all default security rules in a network security group. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules",
      operationId: "DefaultSecurityRules_List",
      inputSchema: nsgNameSchema,
      handler: (input) =>
        run(nsgNameSchema, input, async (parsed): Promise<SecurityRuleListResult> =>
          clientFor(parsed.subscriptionId).listDefaultSecurityRules(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName
          )
        ),
    },
    {
      name: "default_security_rules_get",
      description:
        "Get the specified default network security rule. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}",
      operationId: "DefaultSecurityRules_Get",
      inputSchema: defaultRuleNameSchema,
      handler: (input) =>
        run(defaultRuleNameSchema, input, async (parsed): Promise<SecurityRule> =>
          clientFor(parsed.subscriptionId).getDefaultSecurityRule(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.defaultSecurityRuleName
          )
        ),
    },
    {
      name: "security_rules_list",
      description:
        "Gets all security rules in a network security group. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules",
      operationId: "SecurityRules_List",
      inputSchema: nsgNameSchema,
      handler: (input) =>
        run(nsgNameSchema, input, async (parsed): Promise<SecurityRuleListResult> =>
          clientFor(parsed.subscriptionId).listSecurityRules(parsed.resourceGroupName, parsed.networkSecurityGroupName)
        ),
    },
    {
      name: "security_rules_delete",
      description:
        "Deletes the specified network security rule. DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_Delete",
      inputSchema: ruleNameSchema,
      handler: (input) =>
        run(ruleNameSchema, input, async (parsed): Promise<void> =>
          clientFor(parsed.subscriptionId).deleteSecurityRule(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.securityRuleName
          )
        ),
    },
    {
      name: "security_rules_get",
      description:
        "Get the specified network security rule. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_Get",
      inputSchema: ruleNameSchema,
      handler: (input) =>
        run(ruleNameSchema, input, async (parsed): Promise<SecurityRule> =>
          clientFor(parsed.subscriptionId).getSecurityRule(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.securityRuleName
          )
        ),
    },
    {
      name: "security_rules_create_or_update",
      description:
        "Creates or updates a security rule in the specified network security group. PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: createRuleSchema,
      handler: (input) =>
        run(createRuleSchema, input, async (parsed): Promise<SecurityRule> =>
          clientFor(parsed.subscriptionId).createOrUpdateSecurityRule(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.securityRuleName,
            parsed.body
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
