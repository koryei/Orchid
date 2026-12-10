import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const RG_FILTERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters";
const FILTER = `${RG_FILTERS}/{routeFilterName}`;
const RULE = `${FILTER}/routeFilterRules/{ruleName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group.");

const routeFilterNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the route filter.");

const ruleNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the route filter rule.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-08-01).");

const expandSchema = z
  .string()
  .optional()
  .describe("Expands referenced express route bgp peering resources.");

const subResourceSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
  })
  .strict();

const rulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("Access to be allowed or denied."),
    communities: z
      .array(z.string())
      .describe("The collection for bgp community values to filter on, e.g. ['12076:5010','12076:5020']."),
    provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
    routeFilterRuleType: z.enum(["Community"]).describe("The rule type of the rule."),
  })
  .strict();

const routeFilterRuleSchema = subResourceSchema.extend({
  etag: z.string().optional(),
  location: z.string().optional().describe("Resource location."),
  name: z.string().optional(),
  properties: rulePropertiesSchema.optional(),
});

const patchRouteFilterRuleSchema = subResourceSchema.extend({
  etag: z.string().optional(),
  name: z.string().optional(),
  properties: rulePropertiesSchema.optional(),
});

const filterPropertiesSchema = z
  .object({
    ipv6Peerings: z.array(subResourceSchema).optional(),
    peerings: z.array(subResourceSchema).optional(),
    provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
    rules: z.array(routeFilterRuleSchema).optional(),
  })
  .strict();

const routeFilterSchema = subResourceSchema.extend({
  etag: z.string().optional(),
  location: z.string().min(1).describe("Resource location."),
  name: z.string().optional(),
  properties: filterPropertiesSchema.optional(),
  tags: z.record(z.string()).optional(),
  type: z.string().optional(),
});

const patchRouteFilterSchema = subResourceSchema.extend({
  etag: z.string().optional(),
  name: z.string().optional(),
  properties: filterPropertiesSchema.optional(),
  tags: z.record(z.string()).optional(),
  type: z.string().optional(),
});

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const filterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const filterGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const filterWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    body: routeFilterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const filterWithPatchBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    body: patchRouteFilterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const ruleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    ruleName: ruleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const ruleWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    ruleName: ruleNameSchema,
    body: routeFilterRuleSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const ruleWithPatchBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    ruleName: ruleNameSchema,
    body: patchRouteFilterRuleSchema,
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
      description:
        "Gets all route filters in a subscription via GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
      operationId: "RouteFilters_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<RouteFilterListResult> =>
          client.routeFiltersList(
            { subscriptionId: parsed.subscriptionId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filters_list_by_resource_group",
      description: "Gets all route filters in a resource group.",
      method: "GET",
      path: RG_FILTERS,
      operationId: "RouteFilters_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<RouteFilterListResult> =>
          client.routeFiltersListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filters_delete",
      description: "Deletes the specified route filter (long running operation).",
      method: "DELETE",
      path: FILTER,
      operationId: "RouteFilters_Delete",
      inputSchema: filterSchema,
      handler: (input) =>
        run(filterSchema, input, async (parsed): Promise<void> =>
          client.routeFiltersDelete(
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
      description: "Gets the specified route filter, optionally expanding referenced peering resources.",
      method: "GET",
      path: FILTER,
      operationId: "RouteFilters_Get",
      inputSchema: filterGetSchema,
      handler: (input) =>
        run(filterGetSchema, input, async (parsed): Promise<RouteFilter> =>
          client.routeFiltersGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
            },
            parsed.expand,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filters_update",
      description: "Updates a route filter in a specified resource group (long running operation).",
      method: "PATCH",
      path: FILTER,
      operationId: "RouteFilters_Update",
      inputSchema: filterWithPatchBodySchema,
      handler: (input) =>
        run(filterWithPatchBodySchema, input, async (parsed): Promise<RouteFilter> =>
          client.routeFiltersUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
            },
            parsed.body satisfies PatchRouteFilter,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filters_create_or_update",
      description: "Creates or updates a route filter in a specified resource group (long running operation).",
      method: "PUT",
      path: FILTER,
      operationId: "RouteFilters_CreateOrUpdate",
      inputSchema: filterWithBodySchema,
      handler: (input) =>
        run(filterWithBodySchema, input, async (parsed): Promise<RouteFilter> =>
          client.routeFiltersCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
            },
            parsed.body satisfies RouteFilter,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filter_rules_list_by_route_filter",
      description: "Gets all route filter rules in a route filter.",
      method: "GET",
      path: `${FILTER}/routeFilterRules`,
      operationId: "RouteFilterRules_ListByRouteFilter",
      inputSchema: filterSchema,
      handler: (input) =>
        run(filterSchema, input, async (parsed): Promise<RouteFilterRuleListResult> =>
          client.routeFilterRulesListByRouteFilter(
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
      description: "Deletes the specified rule from a route filter (long running operation).",
      method: "DELETE",
      path: RULE,
      operationId: "RouteFilterRules_Delete",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, async (parsed): Promise<void> =>
          client.routeFilterRulesDelete(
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
      path: RULE,
      operationId: "RouteFilterRules_Get",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, async (parsed): Promise<RouteFilterRule> =>
          client.routeFilterRulesGet(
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
      description: "Updates a route in the specified route filter (long running operation).",
      method: "PATCH",
      path: RULE,
      operationId: "RouteFilterRules_Update",
      inputSchema: ruleWithPatchBodySchema,
      handler: (input) =>
        run(ruleWithPatchBodySchema, input, async (parsed): Promise<RouteFilterRule> =>
          client.routeFilterRulesUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
            },
            parsed.body satisfies PatchRouteFilterRule,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filter_rules_create_or_update",
      description: "Creates or updates a route in the specified route filter (long running operation).",
      method: "PUT",
      path: RULE,
      operationId: "RouteFilterRules_CreateOrUpdate",
      inputSchema: ruleWithBodySchema,
      handler: (input) =>
        run(ruleWithBodySchema, input, async (parsed): Promise<RouteFilterRule> =>
          client.routeFilterRulesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
            },
            parsed.body satisfies RouteFilterRule,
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
