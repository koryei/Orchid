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

/** Semantic MCP server exposing every operation of the Azure Network Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2017-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Azure subscription identifier"),
    apiVersion: z.string().min(1).optional().describe("Azure API version, defaults to 2017-11-01"),
  })
  .strict();

const resourceGroupSchema = subscriptionSchema
  .extend({
    resourceGroupName: z.string().min(1).describe("The name of the resource group"),
  })
  .strict();

const nsgSchema = resourceGroupSchema
  .extend({
    networkSecurityGroupName: z.string().min(1).describe("The name of the network security group"),
  })
  .strict();

const ruleName = z.string().min(1).describe("The name of the security rule");

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags applied by the patch"),
  })
  .strict();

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
    sourceAddressPrefix: z.string().optional(),
    sourceAddressPrefixes: z.array(z.string()).optional(),
    sourcePortRange: z.string().optional(),
    sourcePortRanges: z.array(z.string()).optional(),
  })
  .strict();

const securityRuleSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: securityRulePropertiesSchema.optional(),
  })
  .strict();

const networkSecurityGroupSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        defaultSecurityRules: z.array(securityRuleSchema).optional(),
        securityRules: z.array(securityRuleSchema).optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const nsgGetSchema = nsgSchema
  .extend({
    expand: z.string().min(1).optional().describe("Expands referenced resources"),
  })
  .strict();

const nsgTagsSchema = nsgSchema
  .extend({ parameters: tagsObjectSchema })
  .strict();

const nsgBodySchema = nsgSchema
  .extend({ parameters: networkSecurityGroupSchema })
  .strict();

const defaultRuleSchema = nsgSchema
  .extend({
    defaultSecurityRuleName: z.string().min(1).describe("The name of the default security rule"),
  })
  .strict();

const ruleSchema = nsgSchema.extend({ securityRuleName: ruleName }).strict();

const ruleBodySchema = ruleSchema
  .extend({ parameters: securityRuleSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "OK" : typeof data === "string" ? data : JSON.stringify(data);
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

const NSG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "network_security_groups_list_all",
      description:
        "Gets all network security groups in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed): Promise<NetworkSecurityGroupListResult> =>
          client.networkSecurityGroupsListAll(parsed)
        ),
    },
    {
      name: "network_security_groups_list",
      description:
        "Gets all network security groups in a resource group (GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (parsed): Promise<NetworkSecurityGroupListResult> =>
          client.networkSecurityGroupsList(parsed)
        ),
    },
    {
      name: "network_security_groups_delete",
      description: "Deletes the specified network security group (DELETE on the network security group resource).",
      method: "DELETE",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: nsgSchema,
      handler: (input) => run(nsgSchema, input, (parsed): Promise<void> => client.networkSecurityGroupsDelete(parsed)),
    },
    {
      name: "network_security_groups_get",
      description: "Gets the specified network security group, optionally expanding referenced resources.",
      method: "GET",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: nsgGetSchema,
      handler: (input) =>
        run(nsgGetSchema, input, (parsed): Promise<NetworkSecurityGroup> =>
          client.networkSecurityGroupsGet({ ...parsed, expand: parsed.expand })
        ),
    },
    {
      name: "network_security_groups_update_tags",
      description: "Updates the tags of a network security group (PATCH on the network security group resource).",
      method: "PATCH",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_UpdateTags",
      inputSchema: nsgTagsSchema,
      handler: (input) =>
        run(nsgTagsSchema, input, (parsed): Promise<NetworkSecurityGroup> =>
          client.networkSecurityGroupsUpdateTags({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            parameters: parsed.parameters,
          })
        ),
    },
    {
      name: "network_security_groups_create_or_update",
      description: "Creates or updates a network security group in the specified resource group (PUT).",
      method: "PUT",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: nsgBodySchema,
      handler: (input) =>
        run(nsgBodySchema, input, (parsed): Promise<NetworkSecurityGroup> =>
          client.networkSecurityGroupsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            parameters: parsed.parameters,
          })
        ),
    },
    {
      name: "default_security_rules_list",
      description: "Gets all default security rules in a network security group (GET .../defaultSecurityRules).",
      method: "GET",
      path: `${NSG_PATH}/defaultSecurityRules`,
      operationId: "DefaultSecurityRules_List",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, (parsed): Promise<SecurityRuleListResult> =>
          client.defaultSecurityRulesList(parsed)
        ),
    },
    {
      name: "default_security_rules_get",
      description: "Gets the specified default network security rule (GET .../defaultSecurityRules/{defaultSecurityRuleName}).",
      method: "GET",
      path: `${NSG_PATH}/defaultSecurityRules/{defaultSecurityRuleName}`,
      operationId: "DefaultSecurityRules_Get",
      inputSchema: defaultRuleSchema,
      handler: (input) =>
        run(defaultRuleSchema, input, (parsed): Promise<SecurityRule> => client.defaultSecurityRulesGet(parsed)),
    },
    {
      name: "security_rules_list",
      description: "Gets all security rules in a network security group (GET .../securityRules).",
      method: "GET",
      path: `${NSG_PATH}/securityRules`,
      operationId: "SecurityRules_List",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, (parsed): Promise<SecurityRuleListResult> => client.securityRulesList(parsed)),
    },
    {
      name: "security_rules_delete",
      description: "Deletes the specified network security rule (DELETE .../securityRules/{securityRuleName}).",
      method: "DELETE",
      path: `${NSG_PATH}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_Delete",
      inputSchema: ruleSchema,
      handler: (input) => run(ruleSchema, input, (parsed): Promise<void> => client.securityRulesDelete(parsed)),
    },
    {
      name: "security_rules_get",
      description: "Gets the specified network security rule (GET .../securityRules/{securityRuleName}).",
      method: "GET",
      path: `${NSG_PATH}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_Get",
      inputSchema: ruleSchema,
      handler: (input) => run(ruleSchema, input, (parsed): Promise<SecurityRule> => client.securityRulesGet(parsed)),
    },
    {
      name: "security_rules_create_or_update",
      description: "Creates or updates a security rule in the specified network security group (PUT .../securityRules/{securityRuleName}).",
      method: "PUT",
      path: `${NSG_PATH}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: ruleBodySchema,
      handler: (input) =>
        run(ruleBodySchema, input, (parsed): Promise<SecurityRule> =>
          client.securityRulesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            securityRuleName: parsed.securityRuleName,
            parameters: parsed.parameters,
          })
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
