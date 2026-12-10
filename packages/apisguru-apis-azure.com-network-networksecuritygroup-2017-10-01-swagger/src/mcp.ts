import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the Network Security Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2017-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const NSG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups";
const NSG_ITEM_PATH = `${NSG_PATH}/{networkSecurityGroupName}`;
const SECURITY_RULE_ITEM_PATH = `${NSG_ITEM_PATH}/securityRules/{securityRuleName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-10-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const networkSecurityGroupNameSchema = z.string().min(1).describe("The name of the network security group");

const tagsSchema = z.record(z.string()).describe("Resource tags");

const securityRulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("The network traffic is allowed or denied"),
    description: z.string().max(140).optional().describe("A description for this rule"),
    destinationAddressPrefix: z.string().optional().describe("The destination address prefix"),
    destinationAddressPrefixes: z.array(z.string()).optional().describe("The destination address prefixes"),
    destinationPortRange: z.string().optional().describe("The destination port or range"),
    destinationPortRanges: z.array(z.string()).optional().describe("The destination port ranges"),
    direction: z.enum(["Inbound", "Outbound"]).describe("The direction of the rule"),
    priority: z.number().int().min(100).max(4096).optional().describe("The priority of the rule"),
    protocol: z.enum(["Tcp", "Udp", "*"]).describe("Network protocol this rule applies to"),
    provisioningState: z.string().optional().describe("The provisioning state of the resource"),
    sourceAddressPrefix: z.string().optional().describe("The CIDR or source IP range"),
    sourceAddressPrefixes: z.array(z.string()).optional().describe("The CIDR or source IP ranges"),
    sourcePortRange: z.string().optional().describe("The source port or range"),
    sourcePortRanges: z.array(z.string()).optional().describe("The source port ranges"),
  })
  .strict();

const securityRuleSchema = z
  .object({
    etag: z.string().optional().describe("A unique read-only string of the resource"),
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("The name of the resource"),
    properties: securityRulePropertiesSchema.optional().describe("Security rule resource properties"),
  })
  .strict();

const networkSecurityGroupPropertiesSchema = z
  .object({
    provisioningState: z.string().optional().describe("The provisioning state of the resource"),
    resourceGuid: z.string().optional().describe("The resource GUID property of the resource"),
  })
  .strict();

const networkSecurityGroupSchema = z
  .object({
    etag: z.string().optional().describe("A unique read-only string of the resource"),
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    properties: networkSecurityGroupPropertiesSchema.optional().describe("Network security group properties"),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Resource type"),
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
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
    expand: z.string().optional().describe("Expands referenced resources"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const nsgUpdateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    body: z
      .object({ tags: tagsSchema.optional() })
      .strict()
      .describe("Tags object for patch operations"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const nsgCreateOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    body: networkSecurityGroupSchema.describe("Parameters supplied to the create or update operation"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const defaultSecurityRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    defaultSecurityRuleName: z.string().min(1).describe("The name of the default security rule"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const securityRuleSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: z.string().min(1).describe("The name of the security rule"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const securityRuleCreateOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: z.string().min(1).describe("The name of the security rule"),
    body: securityRuleSchema.describe("Parameters supplied to the create or update operation"),
    apiVersion: apiVersionSchema,
  })
  .strict();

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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "network_security_groups_list_all",
      description: "Gets all network security groups in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroupListResult> =>
            client.networkSecurityGroupsListAll({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "network_security_groups_list",
      description: "Gets all network security groups in a resource group.",
      method: "GET",
      path: NSG_PATH,
      operationId: "NetworkSecurityGroups_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroupListResult> =>
            client.networkSecurityGroupsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "network_security_groups_delete",
      description: "Deletes the specified network security group.",
      method: "DELETE",
      path: NSG_ITEM_PATH,
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, async (parsed): Promise<undefined> =>
          client.networkSecurityGroupsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_security_groups_get",
      description: "Gets the specified network security group.",
      method: "GET",
      path: NSG_ITEM_PATH,
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: nsgGetSchema,
      handler: (input) =>
        run(nsgGetSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          client.networkSecurityGroupsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_security_groups_update_tags",
      description: "Updates network security group tags.",
      method: "PATCH",
      path: NSG_ITEM_PATH,
      operationId: "NetworkSecurityGroups_UpdateTags",
      inputSchema: nsgUpdateTagsSchema,
      handler: (input) =>
        run(nsgUpdateTagsSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          client.networkSecurityGroupsUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_security_groups_create_or_update",
      description: "Creates or updates a network security group in the specified resource group.",
      method: "PUT",
      path: NSG_ITEM_PATH,
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: nsgCreateOrUpdateSchema,
      handler: (input) =>
        run(nsgCreateOrUpdateSchema, input, async (parsed): Promise<NetworkSecurityGroup> =>
          client.networkSecurityGroupsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "default_security_rules_list",
      description: "Gets all default security rules in a network security group.",
      method: "GET",
      path: `${NSG_ITEM_PATH}/defaultSecurityRules`,
      operationId: "DefaultSecurityRules_List",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, async (parsed): Promise<SecurityRuleListResult> =>
          client.defaultSecurityRulesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "default_security_rules_get",
      description: "Get the specified default network security rule.",
      method: "GET",
      path: `${NSG_ITEM_PATH}/defaultSecurityRules/{defaultSecurityRuleName}`,
      operationId: "DefaultSecurityRules_Get",
      inputSchema: defaultSecurityRuleSchema,
      handler: (input) =>
        run(defaultSecurityRuleSchema, input, async (parsed): Promise<SecurityRule> =>
          client.defaultSecurityRulesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            defaultSecurityRuleName: parsed.defaultSecurityRuleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "security_rules_list",
      description: "Gets all security rules in a network security group.",
      method: "GET",
      path: `${NSG_ITEM_PATH}/securityRules`,
      operationId: "SecurityRules_List",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, async (parsed): Promise<SecurityRuleListResult> =>
          client.securityRulesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "security_rules_delete",
      description: "Deletes the specified network security rule.",
      method: "DELETE",
      path: SECURITY_RULE_ITEM_PATH,
      operationId: "SecurityRules_Delete",
      inputSchema: securityRuleSchemaInput,
      handler: (input) =>
        run(securityRuleSchemaInput, input, async (parsed): Promise<undefined> =>
          client.securityRulesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            securityRuleName: parsed.securityRuleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "security_rules_get",
      description: "Get the specified network security rule.",
      method: "GET",
      path: SECURITY_RULE_ITEM_PATH,
      operationId: "SecurityRules_Get",
      inputSchema: securityRuleSchemaInput,
      handler: (input) =>
        run(securityRuleSchemaInput, input, async (parsed): Promise<SecurityRule> =>
          client.securityRulesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            securityRuleName: parsed.securityRuleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "security_rules_create_or_update",
      description: "Creates or updates a security rule in the specified network security group.",
      method: "PUT",
      path: SECURITY_RULE_ITEM_PATH,
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: securityRuleCreateOrUpdateSchema,
      handler: (input) =>
        run(securityRuleCreateOrUpdateSchema, input, async (parsed): Promise<SecurityRule> =>
          client.securityRulesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            securityRuleName: parsed.securityRuleName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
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
