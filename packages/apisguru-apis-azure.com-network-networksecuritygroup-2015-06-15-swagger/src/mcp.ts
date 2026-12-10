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

/** Semantic MCP server exposing every operation of the Network Security Group API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2015-06-15-swagger";
const SERVER_VERSION = "0.0.1";

const GROUP_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups";
const GROUP_ITEM = `${GROUP_COLLECTION}/{networkSecurityGroupName}`;

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const networkSecurityGroupNameSchema = z.string().min(1).describe("The name of the network security group.");
const securityRuleNameSchema = z.string().min(1).describe("The name of the security rule.");

const scopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
  })
  .strict();

const groupRefSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
  })
  .strict();

const ruleRefSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: securityRuleNameSchema,
  })
  .strict();

const securityRulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).optional().describe("The network traffic is allowed or denied."),
    description: z.string().optional().describe("A description for this rule, restricted to 140 chars."),
    destinationAddressPrefix: z.string().optional().describe("The destination address prefix."),
    destinationPortRange: z.string().optional().describe("The destination port or range."),
    direction: z.enum(["Inbound", "Outbound"]).optional().describe("The direction of the rule."),
    priority: z.number().int().optional().describe("The priority of the rule (100-4096)."),
    protocol: z.enum(["Tcp", "Udp", "*"]).optional().describe("Network protocol this rule applies to."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    sourceAddressPrefix: z.string().optional().describe("The CIDR or source IP range."),
    sourcePortRange: z.string().optional().describe("The source port or range."),
  })
  .strict();

const securityRuleSchema: z.ZodType<SecurityRule> = z
  .object({
    id: z.string().optional().describe("Resource Identifier."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: securityRulePropertiesSchema.optional().describe("The properties of the security rule."),
  })
  .strict();

const networkSecurityGroupPropertiesSchema = z
  .object({
    defaultSecurityRules: z.array(securityRuleSchema).optional().describe("The default security rules."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    resourceGuid: z.string().optional().describe("The resource GUID property of the resource."),
    securityRules: z.array(securityRuleSchema).optional().describe("The security rules of the group."),
  })
  .strict();

const networkSecurityGroupSchema: z.ZodType<NetworkSecurityGroup> = z
  .object({
    id: z.string().optional().describe("Resource Identifier."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: networkSecurityGroupPropertiesSchema
      .optional()
      .describe("The properties of the network security group."),
  })
  .strict();

const listAllSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const getGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    expand: z.string().optional().describe("Expands referenced resources."),
  })
  .strict();

const createGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    body: networkSecurityGroupSchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();

const createRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: securityRuleNameSchema,
    body: securityRuleSchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
      inputSchema: listAllSchema,
      handler: (input) =>
        run(
          listAllSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroupListResult> =>
            client.listAllNetworkSecurityGroups(parsed.subscriptionId)
        ),
    },
    {
      name: "network_security_groups_list",
      description: "Gets all network security groups in a resource group.",
      method: "GET",
      path: GROUP_COLLECTION,
      operationId: "NetworkSecurityGroups_List",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(
          scopeSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroupListResult> =>
            client.listNetworkSecurityGroups(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "network_security_groups_get",
      description: "Gets the specified network security group.",
      method: "GET",
      path: GROUP_ITEM,
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: getGroupSchema,
      handler: (input) =>
        run(
          getGroupSchema,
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
      path: GROUP_ITEM,
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: createGroupSchema,
      handler: (input) =>
        run(
          createGroupSchema,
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
      name: "network_security_groups_delete",
      description: "Deletes the specified network security group.",
      method: "DELETE",
      path: GROUP_ITEM,
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: groupRefSchema,
      handler: (input) =>
        run(groupRefSchema, input, async (parsed): Promise<null> => {
          await client.deleteNetworkSecurityGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName
          );
          return null;
        }),
    },
    {
      name: "security_rules_list",
      description: "Gets all security rules in a network security group.",
      method: "GET",
      path: `${GROUP_ITEM}/securityRules`,
      operationId: "SecurityRules_List",
      inputSchema: groupRefSchema,
      handler: (input) =>
        run(
          groupRefSchema,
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
      name: "security_rules_get",
      description: "Get the specified network security rule.",
      method: "GET",
      path: `${GROUP_ITEM}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_Get",
      inputSchema: ruleRefSchema,
      handler: (input) =>
        run(
          ruleRefSchema,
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
      path: `${GROUP_ITEM}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: createRuleSchema,
      handler: (input) =>
        run(
          createRuleSchema,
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
    {
      name: "security_rules_delete",
      description: "Deletes the specified network security rule.",
      method: "DELETE",
      path: `${GROUP_ITEM}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_Delete",
      inputSchema: ruleRefSchema,
      handler: (input) =>
        run(ruleRefSchema, input, async (parsed): Promise<null> => {
          await client.deleteSecurityRule(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.securityRuleName
          );
          return null;
        }),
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
