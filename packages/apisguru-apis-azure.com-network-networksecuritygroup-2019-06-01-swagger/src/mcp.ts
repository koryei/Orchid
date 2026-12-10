import { z } from "zod";
import {
  ApiError,
  NetworkSecurityGroupClient,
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

/** Semantic MCP server exposing every operation of the Network Security Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-network-networksecuritygroup-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9._()-]+$/)
  .describe("The name of the resource group.");
const networkSecurityGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the network security group.");
const defaultSecurityRuleNameSchema = z
  .string()
  .min(1)
  .describe("The name of the default security rule.");
const securityRuleNameSchema = z.string().min(1).describe("The name of the security rule.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (the spec version is 2019-06-01).");

const securityRulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("Whether network traffic is allowed or denied."),
    description: z.string().optional().describe("A description for this rule."),
    destinationAddressPrefix: z.string().optional().describe("The destination address prefix."),
    destinationAddressPrefixes: z.array(z.string()).optional().describe("The destination address prefixes."),
    destinationPortRange: z.string().optional().describe("The destination port or range."),
    destinationPortRanges: z.array(z.string()).optional().describe("The destination port ranges."),
    direction: z.enum(["Inbound", "Outbound"]).describe("The direction of the rule."),
    priority: z.number().int().optional().describe("The priority of the rule (100-4096)."),
    protocol: z.enum(["Tcp", "Udp", "Icmp", "Esp", "*"]).describe("Network protocol this rule applies to."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    sourceAddressPrefix: z.string().optional().describe("The CIDR or source IP range."),
    sourceAddressPrefixes: z.array(z.string()).optional().describe("The CIDR or source IP ranges."),
    sourcePortRange: z.string().optional().describe("The source port or range."),
    sourcePortRanges: z.array(z.string()).optional().describe("The source port ranges."),
  })
  .strict();

const securityRuleSchema = z
  .object({
    etag: z.string().optional().describe("A unique read-only string for the resource."),
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    properties: securityRulePropertiesSchema.optional(),
  })
  .strict();

const networkSecurityGroupSchema = z
  .object({
    etag: z.string().optional().describe("A unique read-only string for the resource."),
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    properties: z
      .object({
        defaultSecurityRules: z.array(securityRuleSchema).optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        securityRules: z.array(securityRuleSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const subscriptionOnly = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupScoped = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const nsgScoped = resourceGroupScoped
  .extend({ networkSecurityGroupName: networkSecurityGroupNameSchema })
  .strict();

const nsgGetSchema = nsgScoped
  .extend({ expand: z.string().optional().describe("Expands referenced resources.") })
  .strict();

const nsgBodySchema = nsgScoped
  .extend({ body: networkSecurityGroupSchema.describe("Parameters supplied to create or update the NSG.") })
  .strict();

const nsgTagsSchema = nsgScoped
  .extend({ body: tagsObjectSchema.describe("Parameters supplied to update NSG tags.") })
  .strict();

const defaultRuleSchema = nsgScoped
  .extend({ defaultSecurityRuleName: defaultSecurityRuleNameSchema })
  .strict();

const securityRuleSchemaInput = nsgScoped
  .extend({ securityRuleName: securityRuleNameSchema })
  .strict();

const securityRuleBodySchema = securityRuleSchemaInput
  .extend({ body: securityRuleSchema.describe("Parameters supplied to create or update a security rule.") })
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkSecurityGroupClient): readonly McpTool[] {
  return [
    {
      name: "network_security_groups_list_all",
      description: "Gets all network security groups in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: subscriptionOnly,
      handler: (input) =>
        run(
          subscriptionOnly,
          input,
          async (parsed): Promise<NetworkSecurityGroupListResult> =>
            client.networkSecurityGroupsListAll(parsed.subscriptionId)
        ),
    },
    {
      name: "network_security_groups_list",
      description: "Gets all network security groups in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_List",
      inputSchema: resourceGroupScoped,
      handler: (input) =>
        run(
          resourceGroupScoped,
          input,
          async (parsed): Promise<NetworkSecurityGroupListResult> =>
            client.networkSecurityGroupsList(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "network_security_groups_delete",
      description: "Deletes the specified network security group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: nsgScoped,
      handler: (input) =>
        run(nsgScoped, input, async (parsed): Promise<null> => {
          await client.networkSecurityGroupsDelete(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.subscriptionId
          );
          return null;
        }),
    },
    {
      name: "network_security_groups_get",
      description: "Gets the specified network security group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: nsgGetSchema,
      handler: (input) =>
        run(
          nsgGetSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroup> =>
            client.networkSecurityGroupsGet(
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName,
              parsed.subscriptionId,
              parsed.expand
            )
        ),
    },
    {
      name: "network_security_groups_update_tags",
      description: "Updates a network security group tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_UpdateTags",
      inputSchema: nsgTagsSchema,
      handler: (input) =>
        run(
          nsgTagsSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroup> =>
            client.networkSecurityGroupsUpdateTags(
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName,
              parsed.subscriptionId,
              parsed.body
            )
        ),
    },
    {
      name: "network_security_groups_create_or_update",
      description: "Creates or updates a network security group in the specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: nsgBodySchema,
      handler: (input) =>
        run(
          nsgBodySchema,
          input,
          async (parsed): Promise<NetworkSecurityGroup> =>
            client.networkSecurityGroupsCreateOrUpdate(
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName,
              parsed.subscriptionId,
              parsed.body
            )
        ),
    },
    {
      name: "default_security_rules_list",
      description: "Gets all default security rules in a network security group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules",
      operationId: "DefaultSecurityRules_List",
      inputSchema: nsgScoped,
      handler: (input) =>
        run(
          nsgScoped,
          input,
          async (parsed): Promise<SecurityRuleListResult> =>
            client.defaultSecurityRulesList(
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "default_security_rules_get",
      description: "Get the specified default network security rule.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}",
      operationId: "DefaultSecurityRules_Get",
      inputSchema: defaultRuleSchema,
      handler: (input) =>
        run(
          defaultRuleSchema,
          input,
          async (parsed): Promise<SecurityRule> =>
            client.defaultSecurityRulesGet(
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName,
              parsed.defaultSecurityRuleName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "security_rules_list",
      description: "Gets all security rules in a network security group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules",
      operationId: "SecurityRules_List",
      inputSchema: nsgScoped,
      handler: (input) =>
        run(
          nsgScoped,
          input,
          async (parsed): Promise<SecurityRuleListResult> =>
            client.securityRulesList(
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "security_rules_delete",
      description: "Deletes the specified network security rule.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_Delete",
      inputSchema: securityRuleSchemaInput,
      handler: (input) =>
        run(securityRuleSchemaInput, input, async (parsed): Promise<null> => {
          await client.securityRulesDelete(
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.securityRuleName,
            parsed.subscriptionId
          );
          return null;
        }),
    },
    {
      name: "security_rules_get",
      description: "Get the specified network security rule.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_Get",
      inputSchema: securityRuleSchemaInput,
      handler: (input) =>
        run(
          securityRuleSchemaInput,
          input,
          async (parsed): Promise<SecurityRule> =>
            client.securityRulesGet(
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName,
              parsed.securityRuleName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "security_rules_create_or_update",
      description: "Creates or updates a security rule in the specified network security group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: securityRuleBodySchema,
      handler: (input) =>
        run(
          securityRuleBodySchema,
          input,
          async (parsed): Promise<SecurityRule> =>
            client.securityRulesCreateOrUpdate(
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName,
              parsed.securityRuleName,
              parsed.subscriptionId,
              parsed.body
            )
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
