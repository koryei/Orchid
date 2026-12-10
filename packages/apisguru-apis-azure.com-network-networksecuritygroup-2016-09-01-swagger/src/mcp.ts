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

/** Semantic MCP server exposing every operation of the Azure Network Security Group API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2016-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The subscription credentials of the Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const networkSecurityGroupNameSchema = z.string().min(1).describe("The name of the network security group.");
const securityRuleNameSchema = z.string().min(1).describe("The name of the security rule.");
const expandSchema = z.string().optional().describe("Expands referenced resources.");

const securityRulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).optional().describe("Whether network traffic is allowed or denied."),
    description: z.string().optional().describe("A description for this rule, restricted to 140 chars."),
    destinationAddressPrefix: z.string().optional().describe("The destination address prefix."),
    destinationPortRange: z.string().optional().describe("The destination port or range."),
    direction: z.enum(["Inbound", "Outbound"]).optional().describe("The direction of the rule."),
    priority: z.number().int().optional().describe("The priority of the rule, between 100 and 4096."),
    protocol: z.enum(["Tcp", "Udp", "*"]).optional().describe("Network protocol this rule applies to."),
    provisioningState: z.string().optional().describe("The provisioning state of the rule."),
    sourceAddressPrefix: z.string().optional().describe("The CIDR or source IP range."),
    sourcePortRange: z.string().optional().describe("The source port or range."),
  })
  .strict();

const securityRuleSchema: z.ZodType<SecurityRule> = z
  .object({
    etag: z.string().optional().describe("A unique read-only string."),
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the resource."),
    properties: securityRulePropertiesSchema.optional().describe("The security rule properties."),
  })
  .strict();

const networkSecurityGroupPropertiesSchema = z
  .object({
    defaultSecurityRules: z.array(securityRuleSchema).optional().describe("The default security rules."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    resourceGuid: z.string().optional().describe("The resource GUID property."),
    securityRules: z.array(securityRuleSchema).optional().describe("A collection of security rules."),
  })
  .strict();

const networkSecurityGroupSchema: z.ZodType<NetworkSecurityGroup> = z
  .object({
    etag: z.string().optional().describe("A unique read-only string."),
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    properties: networkSecurityGroupPropertiesSchema.optional().describe("The network security group properties."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const groupKeySchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const groupExpandKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    expand: expandSchema,
  })
  .strict();

const groupNameKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
  })
  .strict();

const groupNameWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    body: networkSecurityGroupSchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();

const ruleKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: securityRuleNameSchema,
  })
  .strict();

const ruleWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: securityRuleNameSchema,
    body: securityRuleSchema.describe("Parameters supplied to the create or update security rule operation."),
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
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<NetworkSecurityGroupListResult> =>
            client.listAllNetworkSecurityGroups(parsed.subscriptionId)
        ),
    },
    {
      name: "network_security_groups_list",
      description: "Gets all network security groups in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_List",
      inputSchema: groupKeySchema,
      handler: (input) =>
        run(
          groupKeySchema,
          input,
          async (parsed): Promise<NetworkSecurityGroupListResult> =>
            client.listNetworkSecurityGroups(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "network_security_groups_delete",
      description: "Deletes the specified network security group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: groupNameKeySchema,
      handler: (input) =>
        run(groupNameKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteNetworkSecurityGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName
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
      inputSchema: groupExpandKeySchema,
      handler: (input) =>
        run(
          groupExpandKeySchema,
          input,
          async (parsed): Promise<NetworkSecurityGroup> =>
            client.getNetworkSecurityGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName,
              { expand: parsed.expand }
            )
        ),
    },
    {
      name: "network_security_groups_create_or_update",
      description: "Creates or updates a network security group in the specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: groupNameWithBodySchema,
      handler: (input) =>
        run(
          groupNameWithBodySchema,
          input,
          async (parsed): Promise<NetworkSecurityGroup> =>
            client.createOrUpdateNetworkSecurityGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName,
              parsed.body
            )
        ),
    },
    {
      name: "security_rules_list",
      description: "Gets all security rules in a network security group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules",
      operationId: "SecurityRules_List",
      inputSchema: groupNameKeySchema,
      handler: (input) =>
        run(
          groupNameKeySchema,
          input,
          async (parsed): Promise<SecurityRuleListResult> =>
            client.listSecurityRules(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName
            )
        ),
    },
    {
      name: "security_rules_delete",
      description: "Deletes the specified network security rule.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_Delete",
      inputSchema: ruleKeySchema,
      handler: (input) =>
        run(ruleKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteSecurityRule(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.securityRuleName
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
      inputSchema: ruleKeySchema,
      handler: (input) =>
        run(
          ruleKeySchema,
          input,
          async (parsed): Promise<SecurityRule> =>
            client.getSecurityRule(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName,
              parsed.securityRuleName
            )
        ),
    },
    {
      name: "security_rules_create_or_update",
      description: "Creates or updates a security rule in the specified network security group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: ruleWithBodySchema,
      handler: (input) =>
        run(
          ruleWithBodySchema,
          input,
          async (parsed): Promise<SecurityRule> =>
            client.createOrUpdateSecurityRule(
              parsed.subscriptionId,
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
