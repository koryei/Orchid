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

const SERVER_NAME = "apisguru-apis-azure.com-network-networksecuritygroup-2018-10-01-swagger";
const SERVER_VERSION = "2018-10-01";

const subscriptionId = z.string().min(1).describe("The Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const networkSecurityGroupName = z.string().min(1).describe("The name of the network security group");
const securityRuleName = z.string().min(1).describe("The name of the security rule");
const defaultSecurityRuleName = z.string().min(1).describe("The name of the default security rule");

const tagsSchema = z.record(z.string()).describe("Resource tags as key/value string pairs");

const securityRulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).optional().describe("Whether the traffic is allowed or denied"),
    description: z.string().optional(),
    destinationAddressPrefix: z.string().optional(),
    destinationAddressPrefixes: z.array(z.string()).optional(),
    destinationPortRange: z.string().optional(),
    destinationPortRanges: z.array(z.string()).optional(),
    direction: z.enum(["Inbound", "Outbound"]).optional(),
    priority: z.number().int().optional(),
    protocol: z.enum(["Tcp", "Udp", "*"]).optional(),
    provisioningState: z.string().optional(),
    sourceAddressPrefix: z.string().optional(),
    sourceAddressPrefixes: z.array(z.string()).optional(),
    sourcePortRange: z.string().optional(),
    sourcePortRanges: z.array(z.string()).optional(),
  })
  .strict();

const securityRuleBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: securityRulePropertiesSchema.optional(),
  })
  .strict();

const networkSecurityGroupBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: tagsSchema.optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        securityRules: z.array(securityRuleBodySchema).optional(),
        defaultSecurityRules: z.array(securityRuleBodySchema).optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const subscriptionScopeSchema = z.object({ subscriptionId }).strict();
const resourceGroupScopeSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const nsgScopeSchema = z
  .object({ subscriptionId, resourceGroupName, networkSecurityGroupName })
  .strict();
const securityRuleScopeSchema = z
  .object({ subscriptionId, resourceGroupName, networkSecurityGroupName, securityRuleName })
  .strict();
const defaultSecurityRuleScopeSchema = z
  .object({ subscriptionId, resourceGroupName, networkSecurityGroupName, defaultSecurityRuleName })
  .strict();

const getNsgSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    networkSecurityGroupName,
    expand: z.string().min(1).optional().describe("Expands referenced resources"),
  })
  .strict();

const createNsgSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    networkSecurityGroupName,
    body: networkSecurityGroupBodySchema.describe("The network security group to create or update"),
  })
  .strict();

const updateTagsSchema = z
  .object({ subscriptionId, resourceGroupName, networkSecurityGroupName, tags: tagsSchema })
  .strict();

const createRuleSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    networkSecurityGroupName,
    securityRuleName,
    body: securityRuleBodySchema.describe("The security rule to create or update"),
  })
  .strict();

/** Convert a rule body accepted by the MCP schema into the SDK wire type. */
function toSecurityRule(body: z.infer<typeof securityRuleBodySchema>): SecurityRule {
  const rule: SecurityRule = {
    id: body.id,
    name: body.name,
    etag: body.etag,
    properties: body.properties === undefined ? undefined : { ...body.properties },
  };
  return rule;
}

/** Convert a network security group body accepted by the MCP schema into the SDK wire type. */
function toNetworkSecurityGroup(
  body: z.infer<typeof networkSecurityGroupBodySchema>
): NetworkSecurityGroup {
  const properties = body.properties;
  const group: NetworkSecurityGroup = {
    id: body.id,
    location: body.location,
    tags: body.tags === undefined ? undefined : { ...body.tags },
    etag: body.etag,
    properties:
      properties === undefined
        ? undefined
        : {
            securityRules: properties.securityRules?.map(toSecurityRule),
            defaultSecurityRules: properties.defaultSecurityRules?.map(toSecurityRule),
            provisioningState: properties.provisioningState,
            resourceGuid: properties.resourceGuid,
          },
  };
  return group;
}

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

/** Validate `input` against `schema`, then execute the tool body and wrap the result. */
async function run<T>(
  schema: { parse: (value: unknown) => T },
  input: unknown,
  execute: (parsed: T) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: T;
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
      description:
        "Gets all network security groups in a subscription. GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_ListAll",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroupListResult> =>
            client.listAllNetworkSecurityGroups({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "network_security_groups_list",
      description:
        "Gets all network security groups in a resource group. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
      operationId: "NetworkSecurityGroups_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroupListResult> =>
            client.listNetworkSecurityGroups({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
            })
        ),
    },
    {
      name: "network_security_groups_get",
      description:
        "Gets the specified network security group. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_Get",
      inputSchema: getNsgSchema,
      handler: (input) =>
        run(
          getNsgSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroup> =>
            client.getNetworkSecurityGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "network_security_groups_create_or_update",
      description:
        "Creates or updates a network security group in the specified resource group. PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_CreateOrUpdate",
      inputSchema: createNsgSchema,
      handler: (input) =>
        run(
          createNsgSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroup> =>
            client.createOrUpdateNetworkSecurityGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              body: toNetworkSecurityGroup(parsed.body),
            })
        ),
    },
    {
      name: "network_security_groups_update_tags",
      description:
        "Updates a network security group tags. PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<NetworkSecurityGroup> =>
            client.updateNetworkSecurityGroupTags({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              tags: { ...parsed.tags },
            })
        ),
    },
    {
      name: "network_security_groups_delete",
      description:
        "Deletes the specified network security group. DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
      operationId: "NetworkSecurityGroups_Delete",
      inputSchema: nsgScopeSchema,
      handler: (input) =>
        run(nsgScopeSchema, input, async (parsed): Promise<string> => {
          await client.deleteNetworkSecurityGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
          });
          return "deleted";
        }),
    },
    {
      name: "default_security_rules_list",
      description:
        "Gets all default security rules in a network security group. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules",
      operationId: "DefaultSecurityRules_List",
      inputSchema: nsgScopeSchema,
      handler: (input) =>
        run(
          nsgScopeSchema,
          input,
          async (parsed): Promise<SecurityRuleListResult> =>
            client.listDefaultSecurityRules({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
            })
        ),
    },
    {
      name: "default_security_rules_get",
      description:
        "Get the specified default network security rule. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}",
      operationId: "DefaultSecurityRules_Get",
      inputSchema: defaultSecurityRuleScopeSchema,
      handler: (input) =>
        run(
          defaultSecurityRuleScopeSchema,
          input,
          async (parsed): Promise<SecurityRule> =>
            client.getDefaultSecurityRule({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              defaultSecurityRuleName: parsed.defaultSecurityRuleName,
            })
        ),
    },
    {
      name: "security_rules_list",
      description:
        "Gets all security rules in a network security group. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules",
      operationId: "SecurityRules_List",
      inputSchema: nsgScopeSchema,
      handler: (input) =>
        run(
          nsgScopeSchema,
          input,
          async (parsed): Promise<SecurityRuleListResult> =>
            client.listSecurityRules({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
            })
        ),
    },
    {
      name: "security_rules_get",
      description:
        "Get the specified network security rule. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_Get",
      inputSchema: securityRuleScopeSchema,
      handler: (input) =>
        run(
          securityRuleScopeSchema,
          input,
          async (parsed): Promise<SecurityRule> =>
            client.getSecurityRule({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              securityRuleName: parsed.securityRuleName,
            })
        ),
    },
    {
      name: "security_rules_create_or_update",
      description:
        "Creates or updates a security rule in the specified network security group. PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_CreateOrUpdate",
      inputSchema: createRuleSchema,
      handler: (input) =>
        run(
          createRuleSchema,
          input,
          async (parsed): Promise<SecurityRule> =>
            client.createOrUpdateSecurityRule({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkSecurityGroupName: parsed.networkSecurityGroupName,
              securityRuleName: parsed.securityRuleName,
              body: toSecurityRule(parsed.body),
            })
        ),
    },
    {
      name: "security_rules_delete",
      description:
        "Deletes the specified network security rule. DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
      operationId: "SecurityRules_Delete",
      inputSchema: securityRuleScopeSchema,
      handler: (input) =>
        run(securityRuleScopeSchema, input, async (parsed): Promise<string> => {
          await client.deleteSecurityRule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkSecurityGroupName: parsed.networkSecurityGroupName,
            securityRuleName: parsed.securityRuleName,
          });
          return "deleted";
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
