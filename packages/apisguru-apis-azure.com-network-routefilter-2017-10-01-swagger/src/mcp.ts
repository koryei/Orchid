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

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2017-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group.");
const routeFilterNameSchema = z.string().min(1).describe("The name of the route filter.");
const ruleNameSchema = z.string().min(1).describe("The name of the route filter rule.");

const accessSchema = z.enum(["Allow", "Deny"]).describe("The access type of the rule.");
const ruleTypeSchema = z.literal("Community").describe("The rule type of the rule.");

const routeFilterRulePropertiesSchema = z
  .object({
    access: accessSchema,
    communities: z
      .array(z.string())
      .describe("BGP community values to filter on, e.g. ['12076:5010','12076:5020']."),
    provisioningState: z.string().optional().describe("Read-only provisioning state."),
    routeFilterRuleType: ruleTypeSchema,
  })
  .strict();

const routeFilterRuleSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    etag: z.string().optional().describe("Read-only concurrency token."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    properties: routeFilterRulePropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const patchRouteFilterRuleSchema = routeFilterRuleSchema;

const routeFilterPropertiesSchema = z
  .object({
    peerings: z.array(z.object({ id: z.string().optional() }).strict()).optional(),
    provisioningState: z.string().optional().describe("Read-only provisioning state."),
    rules: z.array(routeFilterRuleSchema).optional(),
  })
  .strict();

const routeFilterSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().min(1).describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("Read-only concurrency token."),
    properties: routeFilterPropertiesSchema.optional(),
  })
  .strict();

const patchRouteFilterSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    etag: z.string().optional().describe("Read-only concurrency token."),
    name: z.string().optional().describe("Resource name."),
    properties: routeFilterPropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const routeFilterScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
  })
  .strict();

const getRouteFilterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    expand: z
      .string()
      .optional()
      .describe("Expands referenced express route bgp peering resources."),
  })
  .strict();

const routeFilterRuleScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    ruleName: ruleNameSchema,
  })
  .strict();

const putRouteFilterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    body: routeFilterSchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();

const patchRouteFilterSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    body: patchRouteFilterSchema.describe("Parameters supplied to the update operation."),
  })
  .strict();

const putRouteFilterRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    ruleName: ruleNameSchema,
    body: routeFilterRuleSchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();

const patchRouteFilterRuleSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    ruleName: ruleNameSchema,
    body: patchRouteFilterRuleSchema.describe("Parameters supplied to the update operation."),
  })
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
  const filterBase = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}";
  const ruleBase = `${filterBase}/routeFilterRules/{ruleName}`;
  return [
    {
      name: "route_filters_list",
      description: "Gets all route filters in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
      operationId: "RouteFilters_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<RouteFilterListResult> =>
            client.listRouteFilters(parsed.subscriptionId)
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
            client.listRouteFiltersByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "route_filters_delete",
      description: "Deletes the specified route filter.",
      method: "DELETE",
      path: filterBase,
      operationId: "RouteFilters_Delete",
      inputSchema: routeFilterScopeSchema,
      handler: (input) =>
        run(routeFilterScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteRouteFilter(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.routeFilterName
          );
          return null;
        }),
    },
    {
      name: "route_filters_get",
      description: "Gets the specified route filter.",
      method: "GET",
      path: filterBase,
      operationId: "RouteFilters_Get",
      inputSchema: getRouteFilterSchema,
      handler: (input) =>
        run(
          getRouteFilterSchema,
          input,
          async (parsed): Promise<RouteFilter> =>
            client.getRouteFilter(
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
      path: filterBase,
      operationId: "RouteFilters_Update",
      inputSchema: patchRouteFilterSchemaInput,
      handler: (input) =>
        run(
          patchRouteFilterSchemaInput,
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
      path: filterBase,
      operationId: "RouteFilters_CreateOrUpdate",
      inputSchema: putRouteFilterSchema,
      handler: (input) =>
        run(
          putRouteFilterSchema,
          input,
          async (parsed): Promise<RouteFilter> =>
            client.createOrUpdateRouteFilter(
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
      path: `${filterBase}/routeFilterRules`,
      operationId: "RouteFilterRules_ListByRouteFilter",
      inputSchema: routeFilterScopeSchema,
      handler: (input) =>
        run(
          routeFilterScopeSchema,
          input,
          async (parsed): Promise<RouteFilterRuleListResult> =>
            client.listRouteFilterRules(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.routeFilterName
            )
        ),
    },
    {
      name: "route_filter_rules_delete",
      description: "Deletes the specified rule from a route filter.",
      method: "DELETE",
      path: ruleBase,
      operationId: "RouteFilterRules_Delete",
      inputSchema: routeFilterRuleScopeSchema,
      handler: (input) =>
        run(routeFilterRuleScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteRouteFilterRule(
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
      path: ruleBase,
      operationId: "RouteFilterRules_Get",
      inputSchema: routeFilterRuleScopeSchema,
      handler: (input) =>
        run(
          routeFilterRuleScopeSchema,
          input,
          async (parsed): Promise<RouteFilterRule> =>
            client.getRouteFilterRule(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.routeFilterName,
              parsed.ruleName
            )
        ),
    },
    {
      name: "route_filter_rules_update",
      description: "Updates a route in the specified route filter.",
      method: "PATCH",
      path: ruleBase,
      operationId: "RouteFilterRules_Update",
      inputSchema: patchRouteFilterRuleSchemaInput,
      handler: (input) =>
        run(
          patchRouteFilterRuleSchemaInput,
          input,
          async (parsed): Promise<RouteFilterRule> =>
            client.updateRouteFilterRule(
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
      path: ruleBase,
      operationId: "RouteFilterRules_CreateOrUpdate",
      inputSchema: putRouteFilterRuleSchema,
      handler: (input) =>
        run(
          putRouteFilterRuleSchema,
          input,
          async (parsed): Promise<RouteFilterRule> =>
            client.createOrUpdateRouteFilterRule(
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
