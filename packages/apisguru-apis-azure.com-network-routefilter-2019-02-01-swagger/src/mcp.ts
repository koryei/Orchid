import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type RouteFilter,
  type RouteFilterListResult,
  type RouteFilterRule,
  type RouteFilterRuleListResult,
} from "./client";
import { bounded, redactTokens, safeName, safeRecord, isSafeJson } from "./guard";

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

/** Semantic MCP server exposing every operation of the Route Filters API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_ROUTE_FILTERS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters";
const ROUTE_FILTERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters";
const ROUTE_FILTER_PATH = `${ROUTE_FILTERS_PATH}/{routeFilterName}`;
const ROUTE_FILTER_RULES_PATH = `${ROUTE_FILTER_PATH}/routeFilterRules`;
const ROUTE_FILTER_RULE_PATH = `${ROUTE_FILTER_RULES_PATH}/{ruleName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[\w.-]+$/, "must be a valid subscription identifier")
  .optional()
  .describe(
    "The subscription credentials which uniquely identify the Microsoft Azure subscription; defaults to the client subscription"
  );

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^\d{4}-\d{2}-\d{2}(-[\w-]+)?$/, "must be an API version such as 2019-02-01")
  .optional()
  .describe("Client API version, e.g. 2019-02-01");

const resourceGroupNameSchema = safeName("resource group");
const routeFilterNameSchema = safeName("route filter");
const ruleNameSchema = safeName("route filter rule");

const subResourceSchema = z
  .object({ id: z.string().max(1024).optional().describe("Resource ID") })
  .strict();

const peeringSchema = subResourceSchema
  .extend({
    name: z.string().max(90).optional(),
    etag: z.string().max(128).optional(),
    properties: safeRecord(z.unknown(), "Peering properties").optional(),
  })
  .strict()
  .describe("A reference to an express route circuit peering");

const routeFilterRulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("Access to be allowed or denied"),
    communities: z
      .array(z.string().min(1).max(64))
      .max(256)
      .describe("The collection of BGP community values to filter on, e.g. ['12076:5010']"),
    routeFilterRuleType: z
      .enum(["Community"])
      .describe("The rule type of the rule; the only valid value is Community"),
    provisioningState: z
      .string()
      .max(64)
      .optional()
      .describe("The provisioning state of the resource (read-only)"),
  })
  .strict()
  .describe("Route Filter Rule Resource properties");

const routeFilterRuleSchema = subResourceSchema
  .extend({
    name: z.string().max(90).optional().describe("The name of the resource"),
    location: z.string().max(90).optional().describe("Resource location"),
    etag: z.string().max(128).optional().describe("A unique read-only string for the resource"),
    properties: routeFilterRulePropertiesSchema.optional(),
  })
  .strict()
  .describe("Route Filter Rule Resource");

const patchRouteFilterRuleSchema = subResourceSchema
  .extend({
    name: z.string().max(90).optional().describe("The name of the resource"),
    etag: z.string().max(128).optional().describe("A unique read-only string for the resource"),
    properties: routeFilterRulePropertiesSchema.optional(),
  })
  .strict()
  .describe("Patch representation of a Route Filter Rule");

const routeFilterPropertiesSchema = z
  .object({
    peerings: z
      .array(peeringSchema)
      .max(64)
      .optional()
      .describe("A collection of references to express route circuit peerings"),
    provisioningState: z
      .string()
      .max(64)
      .optional()
      .describe("The provisioning state of the resource (read-only)"),
    rules: z
      .array(routeFilterRuleSchema)
      .max(256)
      .optional()
      .describe("Collection of RouteFilterRules contained within a route filter"),
  })
  .strict()
  .describe("Route Filter Resource properties");

const routeFilterSchema = bounded(
  subResourceSchema
    .extend({
      location: z.string().min(1).max(90).describe("Resource location"),
      name: z.string().max(90).optional().describe("Resource name"),
      type: z.string().max(128).optional().describe("Resource type"),
      tags: safeRecord(z.string().max(256), "Resource tags").optional(),
      etag: z.string().max(128).optional().describe("A unique read-only string for the resource"),
      properties: routeFilterPropertiesSchema.optional(),
    })
    .strict()
    .describe("Route Filter Resource")
);

const patchRouteFilterSchema = bounded(
  subResourceSchema
    .extend({
      name: z.string().max(90).optional().describe("The name of the resource"),
      type: z.string().max(128).optional().describe("Resource type"),
      tags: safeRecord(z.string().max(256), "Resource tags").optional(),
      etag: z.string().max(128).optional().describe("A unique read-only string for the resource"),
      properties: routeFilterPropertiesSchema.optional(),
    })
    .strict()
    .describe("Patch representation of a Route Filter")
);

const listSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const listByResourceGroupSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const filterScopedSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getRouteFilterSchema = filterScopedSchema
  .extend({
    expand: z
      .string()
      .max(64)
      .optional()
      .describe("Expands referenced express route bgp peering resources"),
  })
  .strict();

const createRouteFilterSchema = filterScopedSchema
  .extend({
    body: routeFilterSchema.describe("Parameters supplied to the create or update operation"),
  })
  .strict();

const updateRouteFilterSchema = filterScopedSchema
  .extend({
    body: patchRouteFilterSchema.describe("Parameters supplied to the update operation"),
  })
  .strict();

const ruleScopedSchema = filterScopedSchema.extend({ ruleName: ruleNameSchema }).strict();

const createRouteFilterRuleSchema = ruleScopedSchema
  .extend({
    body: bounded(routeFilterRuleSchema).describe(
      "Parameters supplied to the create or update operation"
    ),
  })
  .strict();

const updateRouteFilterRuleSchema = ruleScopedSchema
  .extend({
    body: bounded(patchRouteFilterRuleSchema).describe("Parameters supplied to the update operation"),
  })
  .strict();

type ListInput = z.infer<typeof listSchema>;
type ListByResourceGroupInput = z.infer<typeof listByResourceGroupSchema>;
type FilterScopedInput = z.infer<typeof filterScopedSchema>;
type GetRouteFilterInput = z.infer<typeof getRouteFilterSchema>;
type CreateRouteFilterInput = z.infer<typeof createRouteFilterSchema>;
type UpdateRouteFilterInput = z.infer<typeof updateRouteFilterSchema>;
type RuleScopedInput = z.infer<typeof ruleScopedSchema>;
type CreateRouteFilterRuleInput = z.infer<typeof createRouteFilterRuleSchema>;
type UpdateRouteFilterRuleInput = z.infer<typeof updateRouteFilterRuleSchema>;

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map(
      (issue) => `${issue.path.join(".") || "input"}: ${redactTokens(issue.message)}`
    );
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactTokens(raw);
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
  if (!isSafeJson(input)) {
    return {
      content: [{ type: "text", text: "Invalid input: unsafe nested payload" }],
      isError: true,
    };
  }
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

/** Builds the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "route_filters_list",
      description: "Gets all route filters in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_ROUTE_FILTERS_PATH,
      operationId: "RouteFilters_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed: ListInput): Promise<RouteFilterListResult> =>
          client.listRouteFilters(parsed)
        ),
    },
    {
      name: "route_filters_list_by_resource_group",
      description: "Gets all route filters in a resource group.",
      method: "GET",
      path: ROUTE_FILTERS_PATH,
      operationId: "RouteFilters_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed: ListByResourceGroupInput): Promise<RouteFilterListResult> =>
            client.listRouteFiltersByResourceGroup(parsed)
        ),
    },
    {
      name: "route_filters_get",
      description: "Gets the specified route filter.",
      method: "GET",
      path: ROUTE_FILTER_PATH,
      operationId: "RouteFilters_Get",
      inputSchema: getRouteFilterSchema,
      handler: (input) =>
        run(
          getRouteFilterSchema,
          input,
          async (parsed: GetRouteFilterInput): Promise<RouteFilter> => client.getRouteFilter(parsed)
        ),
    },
    {
      name: "route_filters_create_or_update",
      description: "Creates or updates a route filter in a specified resource group.",
      method: "PUT",
      path: ROUTE_FILTER_PATH,
      operationId: "RouteFilters_CreateOrUpdate",
      inputSchema: createRouteFilterSchema,
      handler: (input) =>
        run(
          createRouteFilterSchema,
          input,
          async (parsed: CreateRouteFilterInput): Promise<RouteFilter> =>
            client.createOrUpdateRouteFilter(parsed)
        ),
    },
    {
      name: "route_filters_update",
      description: "Updates a route filter in a specified resource group.",
      method: "PATCH",
      path: ROUTE_FILTER_PATH,
      operationId: "RouteFilters_Update",
      inputSchema: updateRouteFilterSchema,
      handler: (input) =>
        run(
          updateRouteFilterSchema,
          input,
          async (parsed: UpdateRouteFilterInput): Promise<RouteFilter> =>
            client.updateRouteFilter(parsed)
        ),
    },
    {
      name: "route_filters_delete",
      description: "Deletes the specified route filter.",
      method: "DELETE",
      path: ROUTE_FILTER_PATH,
      operationId: "RouteFilters_Delete",
      inputSchema: filterScopedSchema,
      handler: (input) =>
        run(filterScopedSchema, input, async (parsed: FilterScopedInput): Promise<void> =>
          client.deleteRouteFilter(parsed)
        ),
    },
    {
      name: "route_filter_rules_list_by_route_filter",
      description: "Gets all RouteFilterRules in a route filter.",
      method: "GET",
      path: ROUTE_FILTER_RULES_PATH,
      operationId: "RouteFilterRules_ListByRouteFilter",
      inputSchema: filterScopedSchema,
      handler: (input) =>
        run(
          filterScopedSchema,
          input,
          async (parsed: FilterScopedInput): Promise<RouteFilterRuleListResult> =>
            client.listRouteFilterRules(parsed)
        ),
    },
    {
      name: "route_filter_rules_get",
      description: "Gets the specified rule from a route filter.",
      method: "GET",
      path: ROUTE_FILTER_RULE_PATH,
      operationId: "RouteFilterRules_Get",
      inputSchema: ruleScopedSchema,
      handler: (input) =>
        run(ruleScopedSchema, input, async (parsed: RuleScopedInput): Promise<RouteFilterRule> =>
          client.getRouteFilterRule(parsed)
        ),
    },
    {
      name: "route_filter_rules_create_or_update",
      description: "Creates or updates a route in the specified route filter.",
      method: "PUT",
      path: ROUTE_FILTER_RULE_PATH,
      operationId: "RouteFilterRules_CreateOrUpdate",
      inputSchema: createRouteFilterRuleSchema,
      handler: (input) =>
        run(
          createRouteFilterRuleSchema,
          input,
          async (parsed: CreateRouteFilterRuleInput): Promise<RouteFilterRule> =>
            client.createOrUpdateRouteFilterRule(parsed)
        ),
    },
    {
      name: "route_filter_rules_update",
      description: "Updates a route in the specified route filter.",
      method: "PATCH",
      path: ROUTE_FILTER_RULE_PATH,
      operationId: "RouteFilterRules_Update",
      inputSchema: updateRouteFilterRuleSchema,
      handler: (input) =>
        run(
          updateRouteFilterRuleSchema,
          input,
          async (parsed: UpdateRouteFilterRuleInput): Promise<RouteFilterRule> =>
            client.updateRouteFilterRule(parsed)
        ),
    },
    {
      name: "route_filter_rules_delete",
      description: "Deletes the specified rule from a route filter.",
      method: "DELETE",
      path: ROUTE_FILTER_RULE_PATH,
      operationId: "RouteFilterRules_Delete",
      inputSchema: ruleScopedSchema,
      handler: (input) =>
        run(ruleScopedSchema, input, async (parsed: RuleScopedInput): Promise<void> =>
          client.deleteRouteFilterRule(parsed)
        ),
    },
  ];
}

/** Builds a semantic MCP server over an SDK client. */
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactTokens(name)}` }], isError: true };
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
