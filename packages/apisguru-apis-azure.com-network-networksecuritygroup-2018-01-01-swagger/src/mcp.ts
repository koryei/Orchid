import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject, type JsonValue } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const jsonValue: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValue), z.record(jsonValue)])
);

const jsonObject: z.ZodType<JsonObject> = z.record(jsonValue);

const nameSegment = z
  .string()
  .min(1)
  .refine((value) => !/[/?#\\\s]|\.\./.test(value), "must not contain path separators or traversal");

const nsgShape = {
  resourceGroupName: nameSegment.describe("The name of the resource group."),
  networkSecurityGroupName: nameSegment.describe("The name of the network security group."),
};

const ruleShape = {
  ...nsgShape,
  securityRuleName: nameSegment.describe("The name of the security rule."),
};

const listAllSchema = z.object({}).strict();

const listGroupsSchema = z.object({ resourceGroupName: nsgShape.resourceGroupName }).strict();

const nsgSchema = z.object(nsgShape).strict();

const getNsgSchema = z
  .object({
    ...nsgShape,
    expand: z.string().min(1).optional().describe("Expands referenced resources."),
  })
  .strict();

const tags = z.record(z.string()).describe("Resource tags.");

const updateTagsSchema = z.object({ ...nsgShape, tags }).strict();

const putNsgSchema = z
  .object({
    ...nsgShape,
    location: z.string().min(1).optional().describe("Resource location."),
    tags: tags.optional(),
    properties: jsonObject.optional().describe("Network security group properties."),
  })
  .strict();

const defaultRuleSchema = z
  .object({
    ...nsgShape,
    defaultSecurityRuleName: nameSegment.describe("The name of the default security rule."),
  })
  .strict();

const ruleSchema = z.object(ruleShape).strict();

const ruleProperties = z
  .object({
    protocol: z.enum(["Tcp", "Udp", "*"]).describe("Network protocol this rule applies to."),
    access: z.enum(["Allow", "Deny"]).describe("Whether the traffic is allowed or denied."),
    direction: z.enum(["Inbound", "Outbound"]).describe("Direction of the rule."),
    priority: z.number().int().min(100).max(4096).optional().describe("Priority between 100 and 4096."),
    description: z.string().max(140).optional().describe("Description of the rule (140 chars max)."),
    sourceAddressPrefix: z.string().optional().describe("CIDR or source IP range."),
    destinationAddressPrefix: z.string().optional().describe("CIDR or destination IP range."),
    sourcePortRange: z.string().optional().describe("Source port or range."),
    destinationPortRange: z.string().optional().describe("Destination port or range."),
  })
  .strict();

const ruleBodySchema = z.object({ ...ruleShape, properties: ruleProperties }).strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(details));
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
      description: "Gets all network security groups in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (): Promise<JsonObject> => client.listAllNetworkSecurityGroups()),
    },
    {
      name: "network_security_groups_list",
      description: "Gets all network security groups in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_List",
      inputSchema: listGroupsSchema,
      handler: (input) =>
        run(listGroupsSchema, input, async (parsed): Promise<JsonObject> =>
          client.listNetworkSecurityGroups({ resourceGroupName: parsed.resourceGroupName })
        ),
    },
    {
      name: "network_security_groups_delete",
      description: "Deletes the specified network security group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, async (parsed): Promise<unknown> =>
          client.deleteNetworkSecurityGroup({
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
          })
        ),
    },
    {
      name: "network_security_groups_get",
      description: "Gets the specified network security group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: getNsgSchema,
      handler: (input) =>
        run(getNsgSchema, input, async (parsed): Promise<JsonObject> =>
          client.getNetworkSecurityGroup({
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "network_security_groups_update_tags",
      description: "Updates a network security group tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<JsonObject> =>
          client.updateNetworkSecurityGroupTags(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
            },
            { tags: parsed.tags }
          )
        ),
    },
    {
      name: "network_security_groups_create_or_update",
      description: "Creates or updates a network security group in the specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: putNsgSchema,
      handler: (input) =>
        run(putNsgSchema, input, async (parsed): Promise<JsonObject> => {
          const body: JsonObject = {};
          if (parsed.location !== undefined) body["location"] = parsed.location;
          if (parsed.tags !== undefined) body["tags"] = parsed.tags;
          if (parsed.properties !== undefined) body["properties"] = parsed.properties;
          return client.createOrUpdateNetworkSecurityGroup(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
            },
            body
          );
        }),
    },
    {
      name: "default_security_rules_list",
      description: "Gets all default security rules in a network security group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules",
      operationId: "DefaultSecurityRules_List",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, async (parsed): Promise<JsonObject> =>
          client.listDefaultSecurityRules({
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
          })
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
        run(defaultRuleSchema, input, async (parsed): Promise<JsonObject> =>
          client.getDefaultSecurityRule({
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            defaultSecurityRuleName: parsed.defaultSecurityRuleName,
          })
        ),
    },
    {
      name: "security_rules_list",
      description: "Gets all security rules in a network security group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules",
      operationId: "SecurityRules_List",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, async (parsed): Promise<JsonObject> =>
          client.listSecurityRules({
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
          })
        ),
    },
    {
      name: "security_rules_delete",
      description: "Deletes the specified network security rule.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_Delete",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, async (parsed): Promise<unknown> =>
          client.deleteSecurityRule({
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            securityRuleName: parsed.securityRuleName,
          })
        ),
    },
    {
      name: "security_rules_get",
      description: "Get the specified network security rule.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_Get",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, async (parsed): Promise<JsonObject> =>
          client.getSecurityRule({
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            securityRuleName: parsed.securityRuleName,
          })
        ),
    },
    {
      name: "security_rules_create_or_update",
      description: "Creates or updates a security rule in the specified network security group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: ruleBodySchema,
      handler: (input) =>
        run(ruleBodySchema, input, async (parsed): Promise<JsonObject> => {
          const properties: JsonObject = {
            protocol: parsed.properties.protocol,
            access: parsed.properties.access,
            direction: parsed.properties.direction,
          };
          const optional: [string, string | number | undefined][] = [
            ["priority", parsed.properties.priority],
            ["description", parsed.properties.description],
            ["sourceAddressPrefix", parsed.properties.sourceAddressPrefix],
            ["destinationAddressPrefix", parsed.properties.destinationAddressPrefix],
            ["sourcePortRange", parsed.properties.sourcePortRange],
            ["destinationPortRange", parsed.properties.destinationPortRange],
          ];
          for (const [key, value] of optional) {
            if (value !== undefined) {
              properties[key] = value;
            }
          }
          return client.createOrUpdateSecurityRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              securityRuleName: parsed.securityRuleName,
            },
            { properties }
          );
        }),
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
