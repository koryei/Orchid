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

/** Semantic MCP server exposing every operation of the network security group API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2017-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("Resource group name");
const networkSecurityGroupName = z.string().min(1).describe("Network security group name");
const securityRuleName = z.string().min(1).describe("Security rule name");
const defaultSecurityRuleName = z.string().min(1).describe("Default security rule name");

const securityRuleProperties = z
  .object({
    description: z.string().optional(),
    protocol: z.string().optional(),
    sourcePortRange: z.string().optional(),
    destinationPortRange: z.string().optional(),
    sourceAddressPrefix: z.string().optional(),
    destinationAddressPrefix: z.string().optional(),
    sourcePortRanges: z.array(z.string()).optional(),
    destinationPortRanges: z.array(z.string()).optional(),
    sourceAddressPrefixes: z.array(z.string()).optional(),
    destinationAddressPrefixes: z.array(z.string()).optional(),
    access: z.string().optional(),
    priority: z.number().int().optional(),
    direction: z.string().optional(),
    provisioningState: z.string().optional(),
  })
  .strict();

const securityRuleBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: securityRuleProperties.optional(),
  })
  .strict();

const nsgProperties = z
  .object({
    securityRules: z.array(securityRuleBody).optional(),
    defaultSecurityRules: z.array(securityRuleBody).optional(),
    networkInterfaces: z.array(z.object({ id: z.string().optional() }).strict()).optional(),
    subnets: z.array(z.object({ id: z.string().optional() }).strict()).optional(),
    resourceGuid: z.string().optional(),
    provisioningState: z.string().optional(),
  })
  .strict();

const nsgBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: nsgProperties.optional(),
  })
  .strict();

const subSchema = z.object({ subscriptionId }).strict();
const groupSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const nsgSchema = z.object({ subscriptionId, resourceGroupName, networkSecurityGroupName }).strict();
const nsgGetSchema = nsgSchema
  .extend({ expand: z.string().optional().describe("Expands referenced resources") })
  .strict();
const nsgBodySchema = nsgSchema.extend({ body: nsgBody }).strict();
const ruleSchema = nsgSchema.extend({ securityRuleName }).strict();
const ruleBodySchema = ruleSchema.extend({ body: securityRuleBody }).strict();
const defaultRuleSchema = nsgSchema.extend({ defaultSecurityRuleName }).strict();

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
      inputSchema: subSchema,
      handler: (input) =>
        run(subSchema, input, (parsed): Promise<NetworkSecurityGroupListResult> =>
          client.networkSecurityGroupsListAll(parsed.subscriptionId)
        ),
    },
    {
      name: "network_security_groups_list",
      description: "Gets all network security groups in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_List",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, (parsed): Promise<NetworkSecurityGroupListResult> =>
          client.networkSecurityGroupsList(parsed.subscriptionId, parsed.resourceGroupName)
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
        run(nsgSchema, input, async (parsed): Promise<string> => {
          await client.networkSecurityGroupsDelete(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName
          );
          return "deleted";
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
        run(nsgGetSchema, input, (parsed): Promise<NetworkSecurityGroup> =>
          client.networkSecurityGroupsGet(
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
      inputSchema: nsgBodySchema,
      handler: (input) =>
        run(nsgBodySchema, input, (parsed): Promise<NetworkSecurityGroup> =>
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
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules",
      operationId: "DefaultSecurityRules_List",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, (parsed): Promise<SecurityRuleListResult> =>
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
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}",
      operationId: "DefaultSecurityRules_Get",
      inputSchema: defaultRuleSchema,
      handler: (input) =>
        run(defaultRuleSchema, input, (parsed): Promise<SecurityRule> =>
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
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules",
      operationId: "SecurityRules_List",
      inputSchema: nsgSchema,
      handler: (input) =>
        run(nsgSchema, input, (parsed): Promise<SecurityRuleListResult> =>
          client.securityRulesList(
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
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, async (parsed): Promise<string> => {
          await client.securityRulesDelete(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkSecurityGroupName,
            parsed.securityRuleName
          );
          return "deleted";
        }),
    },
    {
      name: "security_rules_get",
      description: "Get the specified network security rule.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_Get",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, (parsed): Promise<SecurityRule> =>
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
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: ruleBodySchema,
      handler: (input) =>
        run(ruleBodySchema, input, (parsed): Promise<SecurityRule> =>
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
