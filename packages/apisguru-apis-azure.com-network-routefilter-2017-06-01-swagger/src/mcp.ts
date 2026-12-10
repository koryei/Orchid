import { z } from "zod";
import {
  ApiError,
  RouteFilterClient,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2017-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const routeFilterNameSchema = z.string().min(1).describe("The name of the route filter.");
const ruleNameSchema = z.string().min(1).describe("The name of the route filter rule.");
const expandSchema = z
  .string()
  .optional()
  .describe("Expands referenced express route bgp peering resources.");
const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Resource tags.");

const accessSchema = z.enum(["Allow", "Deny"]).describe("The access type of the rule.");

const routeFilterRulePropertiesSchema = z
  .object({
    access: accessSchema,
    communities: z.array(z.string()).describe("The collection of bgp community values to filter on."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    routeFilterRuleType: z.enum(["Community"]).describe("The rule type of the rule."),
  })
  .strict();

const routeFilterPropertiesSchema = z
  .object({
    peerings: z.array(z.record(z.unknown())).optional().describe("Express route circuit peering references."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    rules: z
      .array(
        z
          .object({
            etag: z.string().optional(),
            id: z.string().optional(),
            location: z.string().optional(),
            name: z.string().optional(),
            properties: routeFilterRulePropertiesSchema.optional(),
            tags: tagsSchema,
          })
          .strict()
      )
      .optional()
      .describe("Collection of RouteFilterRules contained within a route filter."),
  })
  .strict();

const routeFilterRuleSchema: z.ZodType<RouteFilterRule> = z
  .object({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("The name of the resource that is unique within a resource group."),
    properties: routeFilterRulePropertiesSchema.optional().describe("Route Filter Rule Resource"),
    tags: tagsSchema,
  })
  .strict();

const patchRouteFilterRuleSchema: z.ZodType<PatchRouteFilterRule> = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    properties: routeFilterRulePropertiesSchema.optional(),
    tags: tagsSchema,
  })
  .strict();

const routeFilterSchema: z.ZodType<RouteFilter> = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    location: z.string().min(1).describe("Resource location."),
    name: z.string().optional(),
    properties: routeFilterPropertiesSchema.optional(),
    tags: tagsSchema,
    type: z.string().optional(),
  })
  .strict();

const patchRouteFilterSchema: z.ZodType<PatchRouteFilter> = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    properties: routeFilterPropertiesSchema.optional(),
    tags: tagsSchema,
    type: z.string().optional(),
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const routeFilterKeySchema = resourceGroupScopeSchema.extend({ routeFilterName: routeFilterNameSchema }).strict();

const routeFilterGetSchema = routeFilterKeySchema.extend({ expand: expandSchema }).strict();

const routeFilterBodySchema = routeFilterKeySchema
  .extend({ body: routeFilterSchema.describe("Parameters supplied to the create or update route filter operation.") })
  .strict();

const routeFilterPatchSchema = routeFilterKeySchema
  .extend({ body: patchRouteFilterSchema.describe("Parameters supplied to the update route filter operation.") })
  .strict();

const ruleKeySchema = routeFilterKeySchema.extend({ ruleName: ruleNameSchema }).strict();

const ruleBodySchema = ruleKeySchema
  .extend({ body: routeFilterRuleSchema.describe("Parameters supplied to the create or update route filter rule operation.") })
  .strict();

const rulePatchSchema = ruleKeySchema
  .extend({ body: patchRouteFilterRuleSchema.describe("Parameters supplied to the update route filter rule operation.") })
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RouteFilterClient): readonly McpTool[] {
  return [
    {
      name: "route_filters_list",
      description: "Gets all route filters in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
      operationId: "RouteFilters_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<RouteFilterListResult> => client.list(parsed.subscriptionId)
        ),
    },
    {
      name: "route_filters_list_by_resource_group",
      description: "Gets all route filters in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
      operationId: "RouteFilters_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed): Promise<RouteFilterListResult> =>
            client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "route_filters_delete",
      description: "Deletes the specified route filter.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_Delete",
      inputSchema: routeFilterKeySchema,
      handler: (input) =>
        run(routeFilterKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteRouteFilter(parsed.subscriptionId, parsed.resourceGroupName, parsed.routeFilterName);
          return null;
        }),
    },
    {
      name: "route_filters_get",
      description: "Gets the specified route filter.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_Get",
      inputSchema: routeFilterGetSchema,
      handler: (input) =>
        run(
          routeFilterGetSchema,
          input,
          async (parsed): Promise<RouteFilter> =>
            client.get(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.routeFilterName,
              { expand: parsed.expand }
            )
        ),
    },
    {
      name: "route_filters_update",
      description: "Updates a route filter in a specified resource group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_Update",
      inputSchema: routeFilterPatchSchema,
      handler: (input) =>
        run(
          routeFilterPatchSchema,
          input,
          async (parsed): Promise<RouteFilter> =>
            client.updateRouteFilter(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.routeFilterName,
              parsed.body
            )
        ),
    },
    {
      name: "route_filters_create_or_update",
      description: "Creates or updates a route filter in a specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_CreateOrUpdate",
      inputSchema: routeFilterBodySchema,
      handler: (input) =>
        run(
          routeFilterBodySchema,
          input,
          async (parsed): Promise<RouteFilter> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.routeFilterName,
              parsed.body
            )
        ),
    },
    {
      name: "route_filter_rules_list_by_route_filter",
      description: "Gets all RouteFilterRules in a route filter.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules",
      operationId: "RouteFilterRules_ListByRouteFilter",
      inputSchema: routeFilterKeySchema,
      handler: (input) =>
        run(
          routeFilterKeySchema,
          input,
          async (parsed): Promise<RouteFilterRuleListResult> =>
            client.listRules(parsed.subscriptionId, parsed.resourceGroupName, parsed.routeFilterName)
        ),
    },
    {
      name: "route_filter_rules_delete",
      description: "Deletes the specified rule from a route filter.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_Delete",
      inputSchema: ruleKeySchema,
      handler: (input) =>
        run(ruleKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteRule(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.routeFilterName,
            parsed.ruleName
          );
          return null;
        }),
    },
    {
      name: "route_filter_rules_get",
      description: "Gets the specified rule from a route filter.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_Get",
      inputSchema: ruleKeySchema,
      handler: (input) =>
        run(
          ruleKeySchema,
          input,
          async (parsed): Promise<RouteFilterRule> =>
            client.getRule(parsed.subscriptionId, parsed.resourceGroupName, parsed.routeFilterName, parsed.ruleName)
        ),
    },
    {
      name: "route_filter_rules_update",
      description: "Updates a route in the specified route filter.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_Update",
      inputSchema: rulePatchSchema,
      handler: (input) =>
        run(
          rulePatchSchema,
          input,
          async (parsed): Promise<RouteFilterRule> =>
            client.updateRule(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.routeFilterName,
              parsed.ruleName,
              parsed.body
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
        run(
          ruleBodySchema,
          input,
          async (parsed): Promise<RouteFilterRule> =>
            client.createOrUpdateRule(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.routeFilterName,
              parsed.ruleName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RouteFilterClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RouteFilterClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RouteFilterClient());
