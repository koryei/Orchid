import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PatchRouteFilter,
  type PatchRouteFilterRule,
  type RouteFilter,
  type RouteFilterRule,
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

/** Semantic MCP server exposing every operation of the route filter API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2017-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("The Azure subscription identifier.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const routeFilterName = z.string().min(1).describe("The name of the route filter.");
const ruleName = z.string().min(1).describe("The name of the route filter rule.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Optional api-version override, defaults to 2017-09-01.");

const tags = z.record(z.string()).describe("Resource tags.");

const ruleProperties = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("The access type of the rule."),
    communities: z.array(z.string()).describe("BGP community values to filter on."),
    routeFilterRuleType: z.enum(["Community"]).describe("The rule type of the rule."),
    provisioningState: z.string().optional().describe("Read-only provisioning state."),
  })
  .describe("Route filter rule properties.");

const filterProperties = z
  .object({
    peerings: z.array(z.unknown()).optional().describe("Express route circuit peering references."),
    provisioningState: z.string().optional().describe("Read-only provisioning state."),
    rules: z.array(ruleProperties.extend({ id: z.string().optional() })).optional(),
  })
  .describe("Route filter properties.");

const routeFilterRuleBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    location: z.string().optional(),
    tags: tags.optional(),
    etag: z.string().optional(),
    properties: ruleProperties.optional(),
  })
  .strict();

const patchRouteFilterRuleBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    tags: tags.optional(),
    etag: z.string().optional(),
    properties: ruleProperties.optional(),
  })
  .strict();

const routeFilterBody = z
  .object({
    id: z.string().optional(),
    location: z.string().min(1),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: tags.optional(),
    etag: z.string().optional(),
    properties: filterProperties.optional(),
  })
  .strict();

const patchRouteFilterBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: tags.optional(),
    etag: z.string().optional(),
    properties: filterProperties.optional(),
  })
  .strict();

const listFiltersSchema = z.object({ subscriptionId, apiVersion }).strict();
const listFiltersByGroupSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const filterPathSchema = z.object({ subscriptionId, resourceGroupName, routeFilterName, apiVersion }).strict();
const filterBodySchema = z
  .object({ subscriptionId, resourceGroupName, routeFilterName, body: routeFilterBody, apiVersion })
  .strict();
const patchFilterSchema = z
  .object({ subscriptionId, resourceGroupName, routeFilterName, body: patchRouteFilterBody, apiVersion })
  .strict();
const rulePathSchema = z
  .object({ subscriptionId, resourceGroupName, routeFilterName, ruleName, apiVersion })
  .strict();
const ruleBodySchema = z
  .object({ subscriptionId, resourceGroupName, routeFilterName, ruleName, body: routeFilterRuleBody, apiVersion })
  .strict();
const patchRuleSchema = z
  .object({ subscriptionId, resourceGroupName, routeFilterName, ruleName, body: patchRouteFilterRuleBody, apiVersion })
  .strict();
const listRulesSchema = z.object({ subscriptionId, resourceGroupName, routeFilterName, apiVersion }).strict();
const getFilterSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    routeFilterName,
    expand: z.string().optional().describe("Expands referenced express route bgp peering resources."),
    apiVersion,
  })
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
      description: "Gets all route filters in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
      operationId: "RouteFilters_List",
      inputSchema: listFiltersSchema,
      handler: (input) =>
        run(listFiltersSchema, input, (parsed) =>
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
        run(listFiltersByGroupSchema, input, (parsed) =>
          client.listRouteFiltersByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "route_filters_delete",
      description: "Deletes the specified route filter.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_Delete",
      inputSchema: filterPathSchema,
      handler: (input) =>
        run(filterPathSchema, input, (parsed) =>
          client.deleteRouteFilter(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
            },
            { apiVersion: parsed.apiVersion }
          )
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
        run(getFilterSchema, input, (parsed) =>
          client.getRouteFilter(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
            },
            { expand: parsed.expand },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filters_update",
      description: "Updates a route filter in a specified resource group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_Update",
      inputSchema: patchFilterSchema,
      handler: (input) =>
        run(patchFilterSchema, input, (parsed) =>
          client.updateRouteFilter(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
            },
            parsed.body as PatchRouteFilter,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filters_create_or_update",
      description: "Creates or updates a route filter in a specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_CreateOrUpdate",
      inputSchema: filterBodySchema,
      handler: (input) =>
        run(filterBodySchema, input, (parsed) =>
          client.createOrUpdateRouteFilter(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
            },
            parsed.body as RouteFilter,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filter_rules_list_by_route_filter",
      description: "Gets all route filter rules in a route filter.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules",
      operationId: "RouteFilterRules_ListByRouteFilter",
      inputSchema: listRulesSchema,
      handler: (input) =>
        run(listRulesSchema, input, (parsed) =>
          client.listRouteFilterRules(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filter_rules_delete",
      description: "Deletes the specified rule from a route filter.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_Delete",
      inputSchema: rulePathSchema,
      handler: (input) =>
        run(rulePathSchema, input, (parsed) =>
          client.deleteRouteFilterRule(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filter_rules_get",
      description: "Gets the specified rule from a route filter.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_Get",
      inputSchema: rulePathSchema,
      handler: (input) =>
        run(rulePathSchema, input, (parsed) =>
          client.getRouteFilterRule(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filter_rules_update",
      description: "Updates a route in the specified route filter.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_Update",
      inputSchema: patchRuleSchema,
      handler: (input) =>
        run(patchRuleSchema, input, (parsed) =>
          client.updateRouteFilterRule(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
            },
            parsed.body as PatchRouteFilterRule,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filter_rules_create_or_update",
      description: "Creates or updates a route in the specified route filter.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_CreateOrUpdate",
      inputSchema: ruleBodySchema,
      handler: (input) =>
        run(ruleBodySchema, input, (parsed) =>
          client.createOrUpdateRouteFilterRule(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
            },
            parsed.body as RouteFilterRule,
            { apiVersion: parsed.apiVersion }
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
