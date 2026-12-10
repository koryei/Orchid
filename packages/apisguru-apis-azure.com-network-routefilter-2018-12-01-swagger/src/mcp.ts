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

/** Semantic MCP server exposing every operation of the Azure RouteFilter API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2018-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("The Azure subscription id used in the URI path.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const routeFilterName = z.string().min(1).describe("The name of the route filter.");
const ruleName = z.string().min(1).describe("The name of the route filter rule.");
const apiVersion = z.string().min(1).optional().describe("Overrides the default api-version (2018-12-01).");

const subResource = z.object({ id: z.string().optional().describe("Resource ID.") }).strict();

const routeFilterRuleProperties = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("The access type of the rule."),
    communities: z.array(z.string()).describe("The collection of bgp community values to filter on."),
    routeFilterRuleType: z.enum(["Community"]).describe("The rule type of the rule."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
  })
  .strict();

const routeFilterProperties = z
  .object({
    peerings: z
      .array(subResource.extend({ name: z.string().optional() }))
      .optional()
      .describe("References to express route circuit peerings."),
    rules: z.array(z.record(z.string(), z.unknown())).optional().describe("Route filter rules in the filter."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
  })
  .strict();

const routeFilterBody = z
  .object({
    id: z.string().optional(),
    location: z.string().describe("Resource location."),
    etag: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags."),
    type: z.string().optional(),
    properties: routeFilterProperties.optional(),
  })
  .strict();

const patchRouteFilterBody = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags."),
    type: z.string().optional(),
    properties: routeFilterProperties.optional(),
  })
  .strict();

const routeFilterRuleBody = z
  .object({
    id: z.string().optional(),
    location: z.string().optional().describe("Resource location."),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: routeFilterRuleProperties.optional(),
  })
  .strict();

const patchRouteFilterRuleBody = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: routeFilterRuleProperties.optional(),
  })
  .strict();

const listFiltersSchema = z.object({ subscriptionId, apiVersion }).strict();

const listFiltersByGroupSchema = z.object({ resourceGroupName, subscriptionId, apiVersion }).strict();

const filterRefSchema = z.object({ resourceGroupName, routeFilterName, subscriptionId, apiVersion }).strict();

const getFilterSchema = z
  .object({
    resourceGroupName,
    routeFilterName,
    subscriptionId,
    apiVersion,
    expand: z.string().optional().describe("Expands referenced express route bgp peering resources."),
  })
  .strict();

const createFilterSchema = z
  .object({ resourceGroupName, routeFilterName, subscriptionId, apiVersion, body: routeFilterBody })
  .strict();

const updateFilterSchema = z
  .object({ resourceGroupName, routeFilterName, subscriptionId, apiVersion, body: patchRouteFilterBody })
  .strict();

const ruleListSchema = z.object({ resourceGroupName, routeFilterName, subscriptionId, apiVersion }).strict();

const ruleRefSchema = z.object({ resourceGroupName, routeFilterName, ruleName, subscriptionId, apiVersion }).strict();

const createRuleSchema = z
  .object({ resourceGroupName, routeFilterName, ruleName, subscriptionId, apiVersion, body: routeFilterRuleBody })
  .strict();

const updateRuleSchema = z
  .object({ resourceGroupName, routeFilterName, ruleName, subscriptionId, apiVersion, body: patchRouteFilterRuleBody })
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
      description: "Gets all route filters in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
      operationId: "RouteFilters_List",
      inputSchema: listFiltersSchema,
      handler: (input) =>
        run(
          listFiltersSchema,
          input,
          async (parsed): Promise<RouteFilterListResult> =>
            client.listRouteFilters(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "route_filters_list_by_resource_group",
      description: "Gets all route filters in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
      operationId: "RouteFilters_ListByResourceGroup",
      inputSchema: listFiltersByGroupSchema,
      handler: (input) =>
        run(
          listFiltersByGroupSchema,
          input,
          async (parsed): Promise<RouteFilterListResult> =>
            client.listRouteFiltersByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "route_filters_get",
      description: "Gets the specified route filter.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_Get",
      inputSchema: getFilterSchema,
      handler: (input) =>
        run(
          getFilterSchema,
          input,
          async (parsed): Promise<RouteFilter> =>
            client.getRouteFilter(parsed.resourceGroupName, parsed.routeFilterName, {
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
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
      inputSchema: createFilterSchema,
      handler: (input) =>
        run(
          createFilterSchema,
          input,
          async (parsed): Promise<RouteFilter> =>
            client.createOrUpdateRouteFilter(
              parsed.resourceGroupName,
              parsed.routeFilterName,
              parsed.body as RouteFilter,
              { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "route_filters_update",
      description: "Updates a route filter in a specified resource group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_Update",
      inputSchema: updateFilterSchema,
      handler: (input) =>
        run(
          updateFilterSchema,
          input,
          async (parsed): Promise<RouteFilter> =>
            client.updateRouteFilter(
              parsed.resourceGroupName,
              parsed.routeFilterName,
              parsed.body as PatchRouteFilter,
              { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "route_filters_delete",
      description: "Deletes the specified route filter.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_Delete",
      inputSchema: filterRefSchema,
      handler: (input) =>
        run(filterRefSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.deleteRouteFilter(parsed.resourceGroupName, parsed.routeFilterName, {
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true };
        }),
    },
    {
      name: "route_filter_rules_list_by_route_filter",
      description: "Gets all RouteFilterRules in a route filter.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules",
      operationId: "RouteFilterRules_ListByRouteFilter",
      inputSchema: ruleListSchema,
      handler: (input) =>
        run(
          ruleListSchema,
          input,
          async (parsed): Promise<RouteFilterRuleListResult> =>
            client.listRouteFilterRules(parsed.resourceGroupName, parsed.routeFilterName, {
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "route_filter_rules_get",
      description: "Gets the specified rule from a route filter.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_Get",
      inputSchema: ruleRefSchema,
      handler: (input) =>
        run(
          ruleRefSchema,
          input,
          async (parsed): Promise<RouteFilterRule> =>
            client.getRouteFilterRule(parsed.resourceGroupName, parsed.routeFilterName, parsed.ruleName, {
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "route_filter_rules_create_or_update",
      description: "Creates or updates a route in the specified route filter.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_CreateOrUpdate",
      inputSchema: createRuleSchema,
      handler: (input) =>
        run(
          createRuleSchema,
          input,
          async (parsed): Promise<RouteFilterRule> =>
            client.createOrUpdateRouteFilterRule(
              parsed.resourceGroupName,
              parsed.routeFilterName,
              parsed.ruleName,
              parsed.body as RouteFilterRule,
              { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "route_filter_rules_update",
      description: "Updates a route in the specified route filter.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_Update",
      inputSchema: updateRuleSchema,
      handler: (input) =>
        run(
          updateRuleSchema,
          input,
          async (parsed): Promise<RouteFilterRule> =>
            client.updateRouteFilterRule(
              parsed.resourceGroupName,
              parsed.routeFilterName,
              parsed.ruleName,
              parsed.body as PatchRouteFilterRule,
              { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "route_filter_rules_delete",
      description: "Deletes the specified rule from a route filter.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_Delete",
      inputSchema: ruleRefSchema,
      handler: (input) =>
        run(ruleRefSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.deleteRouteFilterRule(
            parsed.resourceGroupName,
            parsed.routeFilterName,
            parsed.ruleName,
            { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion }
          );
          return { deleted: true };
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
