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

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters";
const GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters";
const FILTER_BASE = `${GROUP_BASE}/{routeFilterName}`;
const RULE_BASE = `${FILTER_BASE}/routeFilterRules/{ruleName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-06-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const routeFilterNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the route filter");

const ruleNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the route filter rule");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Expands referenced express route bgp peering resources");

const subResourceSchema = z
  .object({
    id: z.string().min(1).optional().describe("Resource ID"),
  })
  .strict();

const rulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("Access to be allowed or denied"),
    communities: z
      .array(z.string().min(1))
      .describe("The collection for bgp community values to filter on, e.g. ['12076:5010','12076:5020']"),
    provisioningState: z.string().optional().describe("The provisioning state of the resource"),
    routeFilterRuleType: z.enum(["Community"]).describe("The rule type of the rule"),
  })
  .strict();

const filterPropertiesSchema = z
  .object({
    ipv6Peerings: z.array(subResourceSchema).optional().describe("References to express route circuit ipv6 peerings"),
    peerings: z.array(subResourceSchema).optional().describe("References to express route circuit peerings"),
    provisioningState: z.string().optional().describe("The provisioning state of the resource"),
    rules: z.array(z.lazy(() => ruleSchema)).optional().describe("Route filter rules contained within the filter"),
  })
  .strict();

const ruleSchema: z.ZodType<RouteFilterRule> = z
  .object({
    etag: z.string().optional(),
    id: z.string().min(1).optional().describe("Resource ID"),
    location: z.string().min(1).optional().describe("Resource location"),
    name: z.string().min(1).optional().describe("The name of the resource"),
    properties: rulePropertiesSchema.optional(),
  })
  .strict();

const patchRuleSchema: z.ZodType<PatchRouteFilterRule> = z
  .object({
    etag: z.string().optional(),
    id: z.string().min(1).optional().describe("Resource ID"),
    name: z.string().min(1).optional().describe("The name of the resource"),
    properties: rulePropertiesSchema.optional(),
  })
  .strict();

const filterSchema: z.ZodType<RouteFilter> = z
  .object({
    etag: z.string().optional(),
    id: z.string().min(1).optional().describe("Resource ID"),
    location: z.string().min(1).describe("Resource location"),
    name: z.string().min(1).optional().describe("Resource name"),
    properties: filterPropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().min(1).optional().describe("Resource type"),
  })
  .strict();

const patchFilterSchema: z.ZodType<PatchRouteFilter> = z
  .object({
    etag: z.string().optional(),
    id: z.string().min(1).optional().describe("Resource ID"),
    name: z.string().min(1).optional().describe("Resource name"),
    properties: filterPropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().min(1).optional().describe("Resource type"),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const filterSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getFilterSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const ruleSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    ruleName: ruleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createFilterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    routeFilter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateFilterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    routeFilter: patchFilterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    ruleName: ruleNameSchema,
    routeFilterRule: ruleSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    ruleName: ruleNameSchema,
    routeFilterRule: patchRuleSchema,
    apiVersion: apiVersionSchema,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "route_filters_list",
      description: "Gets all route filters in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_BASE,
      operationId: "RouteFilters_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<RouteFilterListResult> =>
          client.listRouteFilters({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "route_filters_list_by_resource_group",
      description: "Gets all route filters in a resource group.",
      method: "GET",
      path: GROUP_BASE,
      operationId: "RouteFilters_ListByResourceGroup",
      inputSchema: groupOnlySchema,
      handler: (input) =>
        run(groupOnlySchema, input, async (parsed): Promise<RouteFilterListResult> =>
          client.listRouteFiltersByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "route_filters_delete",
      description: "Deletes the specified route filter (long running operation).",
      method: "DELETE",
      path: FILTER_BASE,
      operationId: "RouteFilters_Delete",
      inputSchema: filterSchemaInput,
      handler: (input) =>
        run(filterSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteRouteFilter(
            { resourceGroupName: parsed.resourceGroupName, routeFilterName: parsed.routeFilterName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "route_filters_get",
      description: "Gets the specified route filter.",
      method: "GET",
      path: FILTER_BASE,
      operationId: "RouteFilters_Get",
      inputSchema: getFilterSchemaInput,
      handler: (input) =>
        run(getFilterSchemaInput, input, async (parsed): Promise<RouteFilter> =>
          client.getRouteFilter(
            { resourceGroupName: parsed.resourceGroupName, routeFilterName: parsed.routeFilterName },
            { apiVersion: parsed.apiVersion, expand: parsed.expand }
          )
        ),
    },
    {
      name: "route_filters_update",
      description: "Updates a route filter in a specified resource group (long running operation).",
      method: "PATCH",
      path: FILTER_BASE,
      operationId: "RouteFilters_Update",
      inputSchema: updateFilterSchema,
      handler: (input) =>
        run(updateFilterSchema, input, async (parsed): Promise<RouteFilter> =>
          client.updateRouteFilter(
            { resourceGroupName: parsed.resourceGroupName, routeFilterName: parsed.routeFilterName },
            parsed.routeFilter,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filters_create_or_update",
      description: "Creates or updates a route filter in a specified resource group (long running operation).",
      method: "PUT",
      path: FILTER_BASE,
      operationId: "RouteFilters_CreateOrUpdate",
      inputSchema: createFilterSchema,
      handler: (input) =>
        run(createFilterSchema, input, async (parsed): Promise<RouteFilter> =>
          client.createOrUpdateRouteFilter(
            { resourceGroupName: parsed.resourceGroupName, routeFilterName: parsed.routeFilterName },
            parsed.routeFilter,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filter_rules_list_by_route_filter",
      description: "Gets all RouteFilterRules in a route filter.",
      method: "GET",
      path: `${FILTER_BASE}/routeFilterRules`,
      operationId: "RouteFilterRules_ListByRouteFilter",
      inputSchema: filterSchemaInput,
      handler: (input) =>
        run(filterSchemaInput, input, async (parsed): Promise<RouteFilterRuleListResult> =>
          client.listRouteFilterRules(
            { resourceGroupName: parsed.resourceGroupName, routeFilterName: parsed.routeFilterName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filter_rules_delete",
      description: "Deletes the specified rule from a route filter (long running operation).",
      method: "DELETE",
      path: RULE_BASE,
      operationId: "RouteFilterRules_Delete",
      inputSchema: ruleSchemaInput,
      handler: (input) =>
        run(ruleSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteRouteFilterRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "route_filter_rules_get",
      description: "Gets the specified rule from a route filter.",
      method: "GET",
      path: RULE_BASE,
      operationId: "RouteFilterRules_Get",
      inputSchema: ruleSchemaInput,
      handler: (input) =>
        run(ruleSchemaInput, input, async (parsed): Promise<RouteFilterRule> =>
          client.getRouteFilterRule(
            {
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
      description: "Updates a route in the specified route filter (long running operation).",
      method: "PATCH",
      path: RULE_BASE,
      operationId: "RouteFilterRules_Update",
      inputSchema: updateRuleSchema,
      handler: (input) =>
        run(updateRuleSchema, input, async (parsed): Promise<RouteFilterRule> =>
          client.updateRouteFilterRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
            },
            parsed.routeFilterRule,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filter_rules_create_or_update",
      description: "Creates or updates a route in the specified route filter (long running operation).",
      method: "PUT",
      path: RULE_BASE,
      operationId: "RouteFilterRules_CreateOrUpdate",
      inputSchema: createRuleSchema,
      handler: (input) =>
        run(createRuleSchema, input, async (parsed): Promise<RouteFilterRule> =>
          client.createOrUpdateRouteFilterRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
            },
            parsed.routeFilterRule,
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
