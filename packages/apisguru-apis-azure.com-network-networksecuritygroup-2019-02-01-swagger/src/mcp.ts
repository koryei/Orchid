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

/** Semantic MCP server exposing every operation of the Network Security Group API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const NSG_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const networkSecurityGroupNameSchema = z.string().min(1).describe("The name of the network security group.");
const securityRuleNameSchema = z.string().min(1).describe("The name of the security rule.");
const defaultSecurityRuleNameSchema = z.string().min(1).describe("The name of the default security rule.");
const expandSchema = z.string().optional().describe("Expands referenced resources.");

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const tagsObjectSchema: z.ZodType<TagsObject> = z
  .object({ tags: tagsSchema.optional().describe("Resource tags for the patch operation.") })
  .strict();

const securityRulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("Whether network traffic is allowed or denied."),
    description: z.string().optional().describe("A description for this rule (140 chars max)."),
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

const resourceBaseShape = {
  id: z.string().optional().describe("Resource ID."),
  location: z.string().optional().describe("Resource location."),
  name: z.string().optional().describe("Resource name."),
  tags: tagsSchema.optional(),
  type: z.string().optional().describe("Resource type."),
};

const securityRuleSchema: z.ZodType<SecurityRule> = z
  .object({
    ...resourceBaseShape,
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: securityRulePropertiesSchema.optional().describe("Security rule resource properties."),
  })
  .strict();

const nsgPropertiesSchema = z
  .object({
    defaultSecurityRules: z.array(securityRuleSchema).optional().describe("The default security rules."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    resourceGuid: z.string().optional().describe("The resource GUID of the network security group."),
    securityRules: z.array(securityRuleSchema).optional().describe("A collection of security rules."),
  })
  .strict();

const networkSecurityGroupSchema: z.ZodType<NetworkSecurityGroup> = z
  .object({
    ...resourceBaseShape,
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: nsgPropertiesSchema.optional().describe("Network security group properties."),
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const nsgKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
  })
  .strict();

const nsgGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    expand: expandSchema,
  })
  .strict();

const nsgTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    body: tagsObjectSchema.describe("Parameters supplied to update network security group tags."),
  })
  .strict();

const nsgCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    body: networkSecurityGroupSchema.describe("Parameters supplied to create or update a network security group."),
  })
  .strict();

const defaultRuleKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    defaultSecurityRuleName: defaultSecurityRuleNameSchema,
  })
  .strict();

const securityRuleKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: securityRuleNameSchema,
  })
  .strict();

const securityRuleCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkSecurityGroupName: networkSecurityGroupNameSchema,
    securityRuleName: securityRuleNameSchema,
    body: securityRuleSchema.describe("Parameters supplied to create or update a network security rule."),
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
            client.networkSecurityGroupsListAll(parsed.subscriptionId)
        ),
    },
    {
      name: "network_security_groups_list",
      description: "Gets all network security groups in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroupListResult> =>
            client.networkSecurityGroupsList(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "network_security_groups_delete",
      description: "Deletes the specified network security group.",
      method: "DELETE",
      path: NSG_ROOT,
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: nsgKeySchema,
      handler: (input) =>
        run(nsgKeySchema, input, async (parsed): Promise<null> => {
          await client.networkSecurityGroupsDelete(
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
      path: NSG_ROOT,
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: nsgGetSchema,
      handler: (input) =>
        run(
          nsgGetSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroup> =>
            client.networkSecurityGroupsGet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName,
              { expand: parsed.expand }
            )
        ),
    },
    {
      name: "network_security_groups_update_tags",
      description: "Updates a network security group tags.",
      method: "PATCH",
      path: NSG_ROOT,
      operationId: "NetworkSecurityGroups_UpdateTags",
      inputSchema: nsgTagsSchema,
      handler: (input) =>
        run(
          nsgTagsSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroup> =>
            client.networkSecurityGroupsUpdateTags(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName,
              parsed.body
            )
        ),
    },
    {
      name: "network_security_groups_create_or_update",
      description: "Creates or updates a network security group in the specified resource group.",
      method: "PUT",
      path: NSG_ROOT,
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: nsgCreateSchema,
      handler: (input) =>
        run(
          nsgCreateSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroup> =>
            client.networkSecurityGroupsCreateOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName,
              parsed.body
            )
        ),
    },
    {
      name: "default_security_rules_list",
      description: "Gets all default security rules in a network security group.",
      method: "GET",
      path: `${NSG_ROOT}/defaultSecurityRules`,
      operationId: "DefaultSecurityRules_List",
      inputSchema: nsgKeySchema,
      handler: (input) =>
        run(
          nsgKeySchema,
          input,
          async (parsed): Promise<SecurityRuleListResult> =>
            client.defaultSecurityRulesList(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName
            )
        ),
    },
    {
      name: "default_security_rules_get",
      description: "Get the specified default network security rule.",
      method: "GET",
      path: `${NSG_ROOT}/defaultSecurityRules/{defaultSecurityRuleName}`,
      operationId: "DefaultSecurityRules_Get",
      inputSchema: defaultRuleKeySchema,
      handler: (input) =>
        run(
          defaultRuleKeySchema,
          input,
          async (parsed): Promise<SecurityRule> =>
            client.defaultSecurityRulesGet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkSecurityGroupName,
              parsed.defaultSecurityRuleName
            )
        ),
    },
    {
      name: "security_rules_list",
      description: "Gets all security rules in a network security group.",
      method: "GET",
      path: `${NSG_ROOT}/securityRules`,
      operationId: "SecurityRules_List",
      inputSchema: nsgKeySchema,
      handler: (input) =>
        run(
          nsgKeySchema,
          input,
          async (parsed): Promise<SecurityRuleListResult> =>
            client.securityRulesList(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkSecurityGroupName)
        ),
    },
    {
      name: "security_rules_delete",
      description: "Deletes the specified network security rule.",
      method: "DELETE",
      path: `${NSG_ROOT}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_Delete",
      inputSchema: securityRuleKeySchema,
      handler: (input) =>
        run(securityRuleKeySchema, input, async (parsed): Promise<null> => {
          await client.securityRulesDelete(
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
      path: `${NSG_ROOT}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_Get",
      inputSchema: securityRuleKeySchema,
      handler: (input) =>
        run(
          securityRuleKeySchema,
          input,
          async (parsed): Promise<SecurityRule> =>
            client.securityRulesGet(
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
      path: `${NSG_ROOT}/securityRules/{securityRuleName}`,
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: securityRuleCreateSchema,
      handler: (input) =>
        run(
          securityRuleCreateSchema,
          input,
          async (parsed): Promise<SecurityRule> =>
            client.securityRulesCreateOrUpdate(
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
