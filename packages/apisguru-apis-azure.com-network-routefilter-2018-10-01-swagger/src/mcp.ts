import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PatchRouteFilter,
  type PatchRouteFilterRule,
  type RouteFilter,
  type RouteFilterListResult,
  type RouteFilterRule,
  type RouteFilterRuleListResult,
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

/** Semantic MCP server exposing every operation of the Azure Network Route Filter API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const routeFilterName = z.string().min(1).describe("The name of the route filter");
const ruleName = z.string().min(1).describe("The name of the route filter rule");

const tagsSchema = z.record(z.string()).describe("Resource tags");

const routeFilterRulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("The access type of the rule"),
    communities: z.array(z.string()).describe("BGP community values to filter on"),
    routeFilterRuleType: z.literal("Community").describe("The rule type of the rule"),
  })
  .describe("Route filter rule properties");

const routeFilterRuleBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    properties: routeFilterRulePropertiesSchema.optional(),
  })
  .describe("Route filter rule resource");

const patchRouteFilterRuleBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    properties: routeFilterRulePropertiesSchema.optional(),
  })
  .describe("Route filter rule patch payload");

const routeFilterBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().min(1).describe("Resource location"),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        peerings: z.array(z.record(z.unknown())).optional().describe("Express route circuit peerings"),
        rules: z.array(routeFilterRuleBodySchema).optional().describe("Rules contained in the filter"),
      })
      .optional(),
  })
  .describe("Route filter resource");

const patchRouteFilterBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        peerings: z.array(z.record(z.unknown())).optional().describe("Express route circuit peerings"),
        rules: z.array(routeFilterRuleBodySchema).optional().describe("Rules contained in the filter"),
      })
      .optional(),
  })
  .describe("Route filter patch payload");

const subscriptionScopeSchema = z.object({ subscriptionId }).strict();

const resourceGroupScopeSchema = z.object({ subscriptionId, resourceGroupName }).strict();

const routeFilterScopeSchema = z
  .object({ subscriptionId, resourceGroupName, routeFilterName })
  .strict();

const routeFilterRuleScopeSchema = z
  .object({ subscriptionId, resourceGroupName, routeFilterName, ruleName })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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
      name: "route_filters_list",
      description:
        "Gets all route filters in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
      operationId: "RouteFilters_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<RouteFilterListResult> =>
          client.listRouteFilters({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "route_filters_list_by_resource_group",
      description:
        "Gets all route filters in a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
      operationId: "RouteFilters_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed): Promise<RouteFilterListResult> =>
          client.listRouteFiltersByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
          })
        ),
    },
    {
      name: "route_filters_get",
      description: "Gets the specified route filter, optionally expanding bgp peering resources.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_Get",
      inputSchema: routeFilterScopeSchema.extend({ expand: z.string().optional() }),
      handler: (input) =>
        run(
          routeFilterScopeSchema.extend({ expand: z.string().optional() }),
          input,
          async (parsed): Promise<RouteFilter> =>
            client.getRouteFilter({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "route_filters_create_or_update",
      description: "Creates or updates a route filter in a specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_CreateOrUpdate",
      inputSchema: routeFilterScopeSchema.extend({ body: routeFilterBodySchema }),
      handler: (input) =>
        run(
          routeFilterScopeSchema.extend({ body: routeFilterBodySchema }),
          input,
          async (parsed): Promise<RouteFilter> =>
            client.createOrUpdateRouteFilter({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              body: parsed.body as RouteFilter,
            })
        ),
    },
    {
      name: "route_filters_update",
      description: "Updates a route filter in a specified resource group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_Update",
      inputSchema: routeFilterScopeSchema.extend({ body: patchRouteFilterBodySchema }),
      handler: (input) =>
        run(
          routeFilterScopeSchema.extend({ body: patchRouteFilterBodySchema }),
          input,
          async (parsed): Promise<RouteFilter> =>
            client.updateRouteFilter({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              body: parsed.body as PatchRouteFilter,
            })
        ),
    },
    {
      name: "route_filters_delete",
      description: "Deletes the specified route filter.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_Delete",
      inputSchema: routeFilterScopeSchema,
      handler: (input) =>
        run(routeFilterScopeSchema, input, async (parsed): Promise<void> =>
          client.deleteRouteFilter({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
          })
        ),
    },
    {
      name: "route_filter_rules_list_by_route_filter",
      description: "Gets all route filter rules in a route filter.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules",
      operationId: "RouteFilterRules_ListByRouteFilter",
      inputSchema: routeFilterScopeSchema,
      handler: (input) =>
        run(routeFilterScopeSchema, input, async (parsed): Promise<RouteFilterRuleListResult> =>
          client.listRouteFilterRules({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
          })
        ),
    },
    {
      name: "route_filter_rules_get",
      description: "Gets the specified rule from a route filter.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_Get",
      inputSchema: routeFilterRuleScopeSchema,
      handler: (input) =>
        run(routeFilterRuleScopeSchema, input, async (parsed): Promise<RouteFilterRule> =>
          client.getRouteFilterRule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
            ruleName: parsed.ruleName,
          })
        ),
    },
    {
      name: "route_filter_rules_create_or_update",
      description: "Creates or updates a route in the specified route filter.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_CreateOrUpdate",
      inputSchema: routeFilterRuleScopeSchema.extend({ body: routeFilterRuleBodySchema }),
      handler: (input) =>
        run(
          routeFilterRuleScopeSchema.extend({ body: routeFilterRuleBodySchema }),
          input,
          async (parsed): Promise<RouteFilterRule> =>
            client.createOrUpdateRouteFilterRule({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
              body: parsed.body as RouteFilterRule,
            })
        ),
    },
    {
      name: "route_filter_rules_update",
      description: "Updates a route in the specified route filter.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_Update",
      inputSchema: routeFilterRuleScopeSchema.extend({ body: patchRouteFilterRuleBodySchema }),
      handler: (input) =>
        run(
          routeFilterRuleScopeSchema.extend({ body: patchRouteFilterRuleBodySchema }),
          input,
          async (parsed): Promise<RouteFilterRule> =>
            client.updateRouteFilterRule({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
              body: parsed.body as PatchRouteFilterRule,
            })
        ),
    },
    {
      name: "route_filter_rules_delete",
      description: "Deletes the specified rule from a route filter.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_Delete",
      inputSchema: routeFilterRuleScopeSchema,
      handler: (input) =>
        run(routeFilterRuleScopeSchema, input, async (parsed): Promise<void> =>
          client.deleteRouteFilterRule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
            ruleName: parsed.ruleName,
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
