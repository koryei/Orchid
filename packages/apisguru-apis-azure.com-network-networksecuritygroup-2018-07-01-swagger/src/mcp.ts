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

/** Summary entry returned by {@link McpServer.listTools}. */
export interface McpToolSummary {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Azure NSG API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolSummary[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const networkSecurityGroupName = z.string().min(1).describe("The name of the network security group.");
const securityRuleName = z.string().min(1).describe("The name of the security rule.");
const defaultSecurityRuleName = z.string().min(1).describe("The name of the default security rule.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter (default 2018-07-01).");
const expand = z.string().min(1).optional().describe("Expands referenced resources.");

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const securityRulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).optional(),
    description: z.string().max(140).optional(),
    destinationAddressPrefix: z.string().optional(),
    destinationAddressPrefixes: z.array(z.string()).optional(),
    destinationPortRange: z.string().optional(),
    destinationPortRanges: z.array(z.string()).optional(),
    direction: z.enum(["Inbound", "Outbound"]).optional(),
    priority: z.number().int().min(100).max(4096).optional(),
    protocol: z.enum(["Tcp", "Udp", "*"]).optional(),
    provisioningState: z.string().optional(),
    sourceAddressPrefix: z.string().optional(),
    sourceAddressPrefixes: z.array(z.string()).optional(),
    sourcePortRange: z.string().optional(),
    sourcePortRanges: z.array(z.string()).optional(),
  })
  .strict()
  .describe("Security rule resource.");

const securityRuleSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: securityRulePropertiesSchema.optional(),
  })
  .strict()
  .describe("Network security rule.");

const networkSecurityGroupPropertiesSchema = z
  .object({
    defaultSecurityRules: z.array(securityRuleSchema).optional(),
    networkInterfaces: z.array(z.object({ id: z.string().optional() }).strict()).optional(),
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
    securityRules: z.array(securityRuleSchema).optional(),
    subnets: z.array(z.object({ id: z.string().optional() }).strict()).optional(),
  })
  .strict()
  .describe("Network security group properties.");

const networkSecurityGroupSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: networkSecurityGroupPropertiesSchema.optional(),
  })
  .strict()
  .describe("Network security group resource.");

const tagsObjectSchema = z
  .object({
    tags: tagsSchema.optional(),
  })
  .strict()
  .describe("Tags object for patch operations.");

const listAllSchema = z.object({ subscriptionId, apiVersion }).strict();
const listSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const groupNameSchema = z
  .object({ subscriptionId, resourceGroupName, networkSecurityGroupName, apiVersion })
  .strict();
const groupGetSchema = z
  .object({ subscriptionId, resourceGroupName, networkSecurityGroupName, apiVersion, expand })
  .strict();
const ruleNameSchema = z
  .object({ subscriptionId, resourceGroupName, networkSecurityGroupName, securityRuleName, apiVersion })
  .strict();
const defaultRuleNameSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    networkSecurityGroupName,
    defaultSecurityRuleName,
    apiVersion,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined || data === null) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(
      new Error(parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; "))
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "network_security_groups_list_all",
      description:
        "Gets all network security groups in a subscription. Operation NetworkSecurityGroups_ListAll on GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<NetworkSecurityGroupListResult> =>
          client.listAllNetworkSecurityGroups(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "network_security_groups_list",
      description:
        "Gets all network security groups in a resource group. Operation NetworkSecurityGroups_List on GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<NetworkSecurityGroupListResult> =>
          client.listNetworkSecurityGroups(parsed.subscriptionId, parsed.resourceGroupName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_security_groups_delete",
      description:
        "Deletes the specified network security group. Operation NetworkSecurityGroups_Delete on DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: groupNameSchema,
      handler: (input) =>
        run(groupNameSchema, input, async (parsed): Promise<void> =>
          client.deleteNetworkSecurityGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_security_groups_get",
      description:
        "Gets the specified network security group. Operation NetworkSecurityGroups_Get on GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: groupGetSchema,
      handler: (input) =>
        run(groupGetSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          client.getNetworkSecurityGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            { apiVersion: parsed.apiVersion, expand: parsed.expand }
          )
        ),
    },
    {
      name: "network_security_groups_update_tags",
      description:
        "Updates a network security group tags. Operation NetworkSecurityGroups_UpdateTags on PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_UpdateTags",
      inputSchema: groupNameSchema.extend({ body: tagsObjectSchema }),
      handler: (input) =>
        run(groupNameSchema.extend({ body: tagsObjectSchema }), input, async (parsed): Promise<NetworkSecurityGroup> =>
          client.updateNetworkSecurityGroupTags(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.body as TagsObject,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_security_groups_create_or_update",
      description:
        "Creates or updates a network security group in the specified resource group. Operation NetworkSecurityGroups_CreateOrUpdate on PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: groupNameSchema.extend({ body: networkSecurityGroupSchema }),
      handler: (input) =>
        run(
          groupNameSchema.extend({ body: networkSecurityGroupSchema }),
          input,
          async (parsed): Promise<NetworkSecurityGroup> =>
            client.createOrUpdateNetworkSecurityGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName,
              parsed.body as NetworkSecurityGroup,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "default_security_rules_list",
      description:
        "Gets all default security rules in a network security group. Operation DefaultSecurityRules_List on GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules",
      operationId: "DefaultSecurityRules_List",
      inputSchema: groupNameSchema,
      handler: (input) =>
        run(groupNameSchema, input, async (parsed): Promise<SecurityRuleListResult> =>
          client.listDefaultSecurityRules(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "default_security_rules_get",
      description:
        "Get the specified default network security rule. Operation DefaultSecurityRules_Get on GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}",
      operationId: "DefaultSecurityRules_Get",
      inputSchema: defaultRuleNameSchema,
      handler: (input) =>
        run(defaultRuleNameSchema, input, async (parsed): Promise<SecurityRule> =>
          client.getDefaultSecurityRule(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.defaultSecurityRuleName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "security_rules_list",
      description:
        "Gets all security rules in a network security group. Operation SecurityRules_List on GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules",
      operationId: "SecurityRules_List",
      inputSchema: groupNameSchema,
      handler: (input) =>
        run(groupNameSchema, input, async (parsed): Promise<SecurityRuleListResult> =>
          client.listSecurityRules(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "security_rules_delete",
      description:
        "Deletes the specified network security rule. Operation SecurityRules_Delete on DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_Delete",
      inputSchema: ruleNameSchema,
      handler: (input) =>
        run(ruleNameSchema, input, async (parsed): Promise<void> =>
          client.deleteSecurityRule(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.securityRuleName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "security_rules_get",
      description:
        "Get the specified network security rule. Operation SecurityRules_Get on GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_Get",
      inputSchema: ruleNameSchema,
      handler: (input) =>
        run(ruleNameSchema, input, async (parsed): Promise<SecurityRule> =>
          client.getSecurityRule(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.securityRuleName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "security_rules_create_or_update",
      description:
        "Creates or updates a security rule in the specified network security group. Operation SecurityRules_CreateOrUpdate on PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: ruleNameSchema.extend({ body: securityRuleSchema }),
      handler: (input) =>
        run(ruleNameSchema.extend({ body: securityRuleSchema }), input, async (parsed): Promise<SecurityRule> =>
          client.createOrUpdateSecurityRule(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.securityRuleName,
            parsed.body as SecurityRule,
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
