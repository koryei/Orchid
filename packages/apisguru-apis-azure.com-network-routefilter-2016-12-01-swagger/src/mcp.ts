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

/** Semantic MCP server exposing every operation of the Route Filter API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2016-12-01-swagger";
const SERVER_VERSION = "2016.12.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9._-]+$/)
  .optional()
  .describe("Azure subscription id; falls back to the client default");

const apiVersionSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .describe("Client API version, e.g. 2016-12-01");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9._()-]+$/)
  .describe("The name of the resource group");

const routeFilterNameSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9._-]+$/)
  .describe("The name of the route filter");

const ruleNameSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9._-]+$/)
  .describe("The name of the route filter rule");

const subscriptionListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
    resourceGroupName: resourceGroupNameSchema,
  })
  .strict();

const routeFilterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
  })
  .strict();

const routeFilterGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    expand: z
      .string()
      .optional()
      .describe("Expands referenced express route bgp peering resources"),
  })
  .strict();

const routeFilterRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    ruleName: ruleNameSchema,
  })
  .strict();

const rulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("The access type of the rule"),
    routeFilterRuleType: z.literal("Community").describe("The rule type of the rule"),
    communities: z.array(z.string()).describe("BGP community values to filter on"),
    provisioningState: z.string().optional(),
  })
  .strict();

const routeFilterRuleBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    location: z.string().optional(),
    etag: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: rulePropertiesSchema,
  })
  .strict();

const patchRouteFilterRuleBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: rulePropertiesSchema.optional(),
  })
  .strict();

const filterPropertiesSchema = z
  .object({
    rules: z.array(z.record(z.unknown())).optional(),
    peerings: z.array(z.record(z.unknown())).optional(),
    provisioningState: z.string().optional(),
  })
  .strict();

const routeFilterBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().min(1).describe("Resource location"),
    etag: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: filterPropertiesSchema.optional(),
  })
  .strict();

const patchRouteFilterBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: filterPropertiesSchema.optional(),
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

const FILTER_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}";
const RULE_BASE = `${FILTER_BASE}/routeFilterRules/{ruleName}`;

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
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<RouteFilterListResult> =>
          client.routeFiltersList(parsed)
        ),
    },
    {
      name: "route_filters_list_by_resource_group",
      description:
        "Gets all route filters in a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
      operationId: "RouteFilters_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<RouteFilterListResult> =>
          client.routeFiltersListByResourceGroup(parsed)
        ),
    },
    {
      name: "route_filters_delete",
      description: `Deletes the specified route filter from DELETE ${FILTER_BASE}.`,
      method: "DELETE",
      path: FILTER_BASE,
      operationId: "RouteFilters_Delete",
      inputSchema: routeFilterSchema,
      handler: (input) =>
        run(routeFilterSchema, input, async (parsed): Promise<unknown> => client.routeFiltersDelete(parsed)),
    },
    {
      name: "route_filters_get",
      description: `Gets the specified route filter from GET ${FILTER_BASE}.`,
      method: "GET",
      path: FILTER_BASE,
      operationId: "RouteFilters_Get",
      inputSchema: routeFilterGetSchema,
      handler: (input) =>
        run(routeFilterGetSchema, input, async (parsed): Promise<RouteFilter> => client.routeFiltersGet(parsed)),
    },
    {
      name: "route_filters_update",
      description: `Updates a route filter in a resource group with PATCH ${FILTER_BASE}.`,
      method: "PATCH",
      path: FILTER_BASE,
      operationId: "RouteFilters_Update",
      inputSchema: routeFilterSchema.extend({ body: patchRouteFilterBodySchema }).strict(),
      handler: (input) =>
        run(
          routeFilterSchema.extend({ body: patchRouteFilterBodySchema }).strict(),
          input,
          async (parsed): Promise<RouteFilter> => {
            const { body, ...params } = parsed;
            return client.routeFiltersUpdate(params, body as PatchRouteFilter);
          }
        ),
    },
    {
      name: "route_filters_create_or_update",
      description: `Creates or updates a route filter in a resource group with PUT ${FILTER_BASE}.`,
      method: "PUT",
      path: FILTER_BASE,
      operationId: "RouteFilters_CreateOrUpdate",
      inputSchema: routeFilterSchema.extend({ body: routeFilterBodySchema }).strict(),
      handler: (input) =>
        run(
          routeFilterSchema.extend({ body: routeFilterBodySchema }).strict(),
          input,
          async (parsed): Promise<RouteFilter> => {
            const { body, ...params } = parsed;
            return client.routeFiltersCreateOrUpdate(params, body as RouteFilter);
          }
        ),
    },
    {
      name: "route_filter_rules_list_by_route_filter",
      description: `Gets all rules in a route filter from GET ${FILTER_BASE}/routeFilterRules.`,
      method: "GET",
      path: `${FILTER_BASE}/routeFilterRules`,
      operationId: "RouteFilterRules_ListByRouteFilter",
      inputSchema: routeFilterSchema,
      handler: (input) =>
        run(routeFilterSchema, input, async (parsed): Promise<RouteFilterRuleListResult> =>
          client.routeFilterRulesListByRouteFilter(parsed)
        ),
    },
    {
      name: "route_filter_rules_delete",
      description: `Deletes the specified rule from a route filter with DELETE ${RULE_BASE}.`,
      method: "DELETE",
      path: RULE_BASE,
      operationId: "RouteFilterRules_Delete",
      inputSchema: routeFilterRuleSchema,
      handler: (input) =>
        run(routeFilterRuleSchema, input, async (parsed): Promise<unknown> => client.routeFilterRulesDelete(parsed)),
    },
    {
      name: "route_filter_rules_get",
      description: `Gets the specified rule from a route filter with GET ${RULE_BASE}.`,
      method: "GET",
      path: RULE_BASE,
      operationId: "RouteFilterRules_Get",
      inputSchema: routeFilterRuleSchema,
      handler: (input) =>
        run(routeFilterRuleSchema, input, async (parsed): Promise<RouteFilterRule> =>
          client.routeFilterRulesGet(parsed)
        ),
    },
    {
      name: "route_filter_rules_update",
      description: `Updates a rule in a route filter with PATCH ${RULE_BASE}.`,
      method: "PATCH",
      path: RULE_BASE,
      operationId: "RouteFilterRules_Update",
      inputSchema: routeFilterRuleSchema.extend({ body: patchRouteFilterRuleBodySchema }).strict(),
      handler: (input) =>
        run(
          routeFilterRuleSchema.extend({ body: patchRouteFilterRuleBodySchema }).strict(),
          input,
          async (parsed): Promise<RouteFilterRule> => {
            const { body, ...params } = parsed;
            return client.routeFilterRulesUpdate(params, body as PatchRouteFilterRule);
          }
        ),
    },
    {
      name: "route_filter_rules_create_or_update",
      description: `Creates or updates a rule in a route filter with PUT ${RULE_BASE}.`,
      method: "PUT",
      path: RULE_BASE,
      operationId: "RouteFilterRules_CreateOrUpdate",
      inputSchema: routeFilterRuleSchema.extend({ body: routeFilterRuleBodySchema }).strict(),
      handler: (input) =>
        run(
          routeFilterRuleSchema.extend({ body: routeFilterRuleBodySchema }).strict(),
          input,
          async (parsed): Promise<RouteFilterRule> => {
            const { body, ...params } = parsed;
            return client.routeFilterRulesCreateOrUpdate(params, body as RouteFilterRule);
          }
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(
  new OrchidClient({ subscriptionId: "00000000-0000-0000-0000-000000000000" })
);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(
  new OrchidClient({ subscriptionId: "00000000-0000-0000-0000-000000000000" })
);

export type { ClientOptions };
