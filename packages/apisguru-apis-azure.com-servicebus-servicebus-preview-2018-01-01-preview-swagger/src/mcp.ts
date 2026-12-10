import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type IpFilterRule,
  type NetworkRuleSet,
  type SBNamespace,
  type SBNamespaceUpdateParameters,
  type VirtualNetworkRule,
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

/** Semantic MCP server exposing every operation of the Service Bus management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicebus-servicebus-preview-2018-01-01-preview-swagger";
const SERVER_VERSION = "2018-01-01-preview";

const subscription = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const apiVersion = z.string().min(1).optional().describe("Override the api-version query parameter");
const resourceGroupName = z.string().min(1).max(90).describe("Name of the resource group");
const namespaceName = z.string().min(6).max(50).describe("The Service Bus namespace name");
const ipFilterRuleName = z.string().min(1).describe("The IP Filter Rule name");
const virtualNetworkRuleName = z.string().min(1).describe("The Virtual Network Rule name");

const baseShape = { subscriptionId: subscription, apiVersion };
const resourceGroupShape = { ...baseShape, resourceGroupName };
const namespaceShape = { ...resourceGroupShape, namespaceName };

const namespaceBodyShape = {
  location: z.string().optional().describe("Geo-location of the namespace"),
  tags: z.record(z.string()).optional().describe("Resource tags"),
  sku: z
    .object({
      name: z.enum(["Basic", "Standard", "Premium"]),
      tier: z.enum(["Basic", "Standard", "Premium"]).optional(),
      capacity: z.number().int().optional(),
    })
    .describe("Namespace SKU"),
  properties: z
    .object({
      zoneRedundant: z.boolean().optional(),
      encryption: z
        .object({
          keySource: z.enum(["Microsoft.KeyVault"]).optional(),
          keyVaultProperties: z
            .object({ keyName: z.string().optional(), keyVaultUri: z.string().optional() })
            .optional(),
        })
        .optional(),
      identity: z
        .object({
          principalId: z.string().optional(),
          tenantId: z.string().optional(),
          type: z.enum(["SystemAssigned"]).optional(),
        })
        .optional(),
    })
    .optional()
    .describe("Namespace properties"),
};

const ipFilterRuleBody = z
  .object({
    properties: z
      .object({
        action: z.enum(["Accept", "Reject"]).optional(),
        filterName: z.string().optional(),
        ipMask: z.string().optional(),
      })
      .optional(),
  })
  .describe("The Namespace IpFilterRule payload");

const networkRuleSetBody = z
  .object({
    properties: z
      .object({
        defaultAction: z.enum(["Allow", "Deny"]).optional(),
        ipRules: z.array(z.object({ action: z.enum(["Allow"]).optional(), ipMask: z.string().optional() })).optional(),
        virtualNetworkRules: z
          .array(
            z.object({
              ignoreMissingVnetServiceEndpoint: z.boolean().optional(),
              subnet: z.object({ id: z.string().optional() }).optional(),
            })
          )
          .optional(),
      })
      .optional(),
  })
  .describe("The Namespace NetworkRuleSet payload");

const virtualNetworkRuleBody = z
  .object({
    properties: z
      .object({ virtualNetworkSubnetId: z.string().optional() })
      .optional()
      .describe("Properties supplied to create or update VirtualNetworkRules"),
  })
  .describe("The Namespace VirtualNetworkRule payload");

const operationsListSchema = z.object(baseShape).strict();
const namespacesListSchema = z.object(baseShape).strict();
const resourceGroupSchema = z.object(resourceGroupShape).strict();
const namespaceSchema = z.object(namespaceShape).strict();
const namespaceBodySchema = z.object({ ...namespaceShape, body: z.object(namespaceBodyShape) }).strict();
const namespaceUpdateSchema = z
  .object({ ...namespaceShape, body: z.object(namespaceBodyShape).describe("Namespace update parameters") })
  .strict();
const ipFilterRuleSchema = z.object({ ...namespaceShape, ipFilterRuleName }).strict();
const ipFilterRuleBodySchema = z.object({ ...namespaceShape, ipFilterRuleName, body: ipFilterRuleBody }).strict();
const networkRuleSetBodySchema = z.object({ ...namespaceShape, body: networkRuleSetBody }).strict();
const virtualNetworkRuleSchema = z.object({ ...namespaceShape, virtualNetworkRuleName }).strict();
const virtualNetworkRuleBodySchema = z
  .object({ ...namespaceShape, virtualNetworkRuleName, body: virtualNetworkRuleBody })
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
      name: "operations_list",
      description: "Lists all of the available ServiceBus REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.ServiceBus/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed) => client.operationsList(parsed)),
    },
    {
      name: "namespaces_list",
      description: "Gets all the available namespaces within the subscription, irrespective of resource groups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/namespaces",
      operationId: "Namespaces_List",
      inputSchema: namespacesListSchema,
      handler: (input) => run(namespacesListSchema, input, async (parsed) => client.namespacesList(parsed)),
    },
    {
      name: "namespaces_list_by_resource_group",
      description: "Gets the available namespaces within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces",
      operationId: "Namespaces_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed) => client.namespacesListByResourceGroup(parsed)),
    },
    {
      name: "namespaces_delete",
      description: "Deletes an existing namespace. This operation also removes all associated resources.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}",
      operationId: "Namespaces_Delete",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed) => {
          await client.namespacesDelete(parsed);
          return { deleted: true, namespaceName: parsed.namespaceName };
        }),
    },
    {
      name: "namespaces_get",
      description: "Gets a description for the specified namespace.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}",
      operationId: "Namespaces_Get",
      inputSchema: namespaceSchema,
      handler: (input) => run(namespaceSchema, input, async (parsed) => client.namespacesGet(parsed)),
    },
    {
      name: "namespaces_update",
      description: "Updates a service namespace. This operation is idempotent.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}",
      operationId: "Namespaces_Update",
      inputSchema: namespaceUpdateSchema,
      handler: (input) =>
        run(namespaceUpdateSchema, input, async (parsed) =>
          client.namespacesUpdate(parsed, parsed.body as SBNamespaceUpdateParameters)
        ),
    },
    {
      name: "namespaces_create_or_update",
      description: "Creates or updates a service namespace. This operation is idempotent.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}",
      operationId: "Namespaces_CreateOrUpdate",
      inputSchema: namespaceBodySchema,
      handler: (input) =>
        run(namespaceBodySchema, input, async (parsed) =>
          client.namespacesCreateOrUpdate(parsed, parsed.body as SBNamespace)
        ),
    },
    {
      name: "namespaces_list_ip_filter_rules",
      description: "Gets a list of IP Filter rules for a Namespace.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/ipfilterrules",
      operationId: "Namespaces_ListIpFilterRules",
      inputSchema: namespaceSchema,
      handler: (input) => run(namespaceSchema, input, async (parsed) => client.namespacesListIpFilterRules(parsed)),
    },
    {
      name: "namespaces_delete_ip_filter_rule",
      description: "Deletes an IpFilterRule for a Namespace.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}",
      operationId: "Namespaces_DeleteIpFilterRule",
      inputSchema: ipFilterRuleSchema,
      handler: (input) =>
        run(ipFilterRuleSchema, input, async (parsed) => {
          await client.namespacesDeleteIpFilterRule(parsed);
          return { deleted: true, ipFilterRuleName: parsed.ipFilterRuleName };
        }),
    },
    {
      name: "namespaces_get_ip_filter_rule",
      description: "Gets an IpFilterRule for a Namespace by rule name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}",
      operationId: "Namespaces_GetIpFilterRule",
      inputSchema: ipFilterRuleSchema,
      handler: (input) => run(ipFilterRuleSchema, input, async (parsed) => client.namespacesGetIpFilterRule(parsed)),
    },
    {
      name: "namespaces_create_or_update_ip_filter_rule",
      description: "Creates or updates an IpFilterRule for a Namespace.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}",
      operationId: "Namespaces_CreateOrUpdateIpFilterRule",
      inputSchema: ipFilterRuleBodySchema,
      handler: (input) =>
        run(ipFilterRuleBodySchema, input, async (parsed) =>
          client.namespacesCreateOrUpdateIpFilterRule(parsed, parsed.body as IpFilterRule)
        ),
    },
    {
      name: "namespaces_get_network_rule_set",
      description: "Gets NetworkRuleSet for a Namespace.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/networkrulesets/default",
      operationId: "Namespaces_GetNetworkRuleSet",
      inputSchema: namespaceSchema,
      handler: (input) => run(namespaceSchema, input, async (parsed) => client.namespacesGetNetworkRuleSet(parsed)),
    },
    {
      name: "namespaces_create_or_update_network_rule_set",
      description: "Sets NetworkRuleSet for a Namespace.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/networkrulesets/default",
      operationId: "Namespaces_CreateOrUpdateNetworkRuleSet",
      inputSchema: networkRuleSetBodySchema,
      handler: (input) =>
        run(networkRuleSetBodySchema, input, async (parsed) =>
          client.namespacesCreateOrUpdateNetworkRuleSet(parsed, parsed.body as NetworkRuleSet)
        ),
    },
    {
      name: "namespaces_list_virtual_network_rules",
      description: "Gets a list of VirtualNetwork rules for a Namespace.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/virtualnetworkrules",
      operationId: "Namespaces_ListVirtualNetworkRules",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed) => client.namespacesListVirtualNetworkRules(parsed)),
    },
    {
      name: "namespaces_delete_virtual_network_rule",
      description: "Deletes a VirtualNetworkRule for a Namespace.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}",
      operationId: "Namespaces_DeleteVirtualNetworkRule",
      inputSchema: virtualNetworkRuleSchema,
      handler: (input) =>
        run(virtualNetworkRuleSchema, input, async (parsed) => {
          await client.namespacesDeleteVirtualNetworkRule(parsed);
          return { deleted: true, virtualNetworkRuleName: parsed.virtualNetworkRuleName };
        }),
    },
    {
      name: "namespaces_get_virtual_network_rule",
      description: "Gets a VirtualNetworkRule for a Namespace by rule name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}",
      operationId: "Namespaces_GetVirtualNetworkRule",
      inputSchema: virtualNetworkRuleSchema,
      handler: (input) =>
        run(virtualNetworkRuleSchema, input, async (parsed) => client.namespacesGetVirtualNetworkRule(parsed)),
    },
    {
      name: "namespaces_create_or_update_virtual_network_rule",
      description: "Creates or updates a VirtualNetworkRule for a Namespace.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}",
      operationId: "Namespaces_CreateOrUpdateVirtualNetworkRule",
      inputSchema: virtualNetworkRuleBodySchema,
      handler: (input) =>
        run(virtualNetworkRuleBodySchema, input, async (parsed) =>
          client.namespacesCreateOrUpdateVirtualNetworkRule(parsed, parsed.body as VirtualNetworkRule)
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
