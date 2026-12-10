import { z } from "zod";
import {
  ApiError,
  RouteFilterClient,
  type ClientOptions,
  type RouteFilter,
  type RouteFilterInput,
  type RouteFilterListResult,
  type RouteFilterPatch,
  type RouteFilterRule,
  type RouteFilterRuleInput,
  type RouteFilterRuleListResult,
  type RouteFilterRulePatch,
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

/** Semantic MCP server exposing every operation of the Azure Route Filters API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const PATH_FILTERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}";
const PATH_RULES = `${PATH_FILTERS}/routeFilterRules/{ruleName}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const routeFilterName = z.string().min(1).describe("The name of the route filter.");
const ruleName = z.string().min(1).describe("The name of the route filter rule.");

const rulePropertiesInput = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("The access type of the rule."),
    routeFilterRuleType: z.literal("Community").describe("The rule type of the rule."),
    communities: z
      .array(z.string().min(1))
      .describe("The collection for bgp community values to filter on, e.g. ['12076:5010']."),
  })
  .strict();

const ruleInput = z
  .object({
    name: z.string().min(1).optional().describe("The name of the resource that is unique within a resource group."),
    location: z.string().min(1).optional().describe("Resource location."),
    properties: rulePropertiesInput.optional(),
  })
  .strict();

const filterPropertiesInput = z
  .object({
    rules: z.array(ruleInput).optional().describe("Collection of RouteFilterRules contained within a route filter."),
  })
  .strict();

const listSchema = z.object({ subscriptionId }).strict();

const listByResourceGroupSchema = z.object({ subscriptionId, resourceGroupName }).strict();

const getSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    routeFilterName,
    expand: z.string().min(1).optional().describe("Expands referenced express route bgp peering resources."),
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    routeFilterName,
    location: z.string().min(1).describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: filterPropertiesInput.optional(),
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    routeFilterName,
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: filterPropertiesInput.optional(),
  })
  .strict();

const deleteSchema = z.object({ subscriptionId, resourceGroupName, routeFilterName }).strict();

const listRulesSchema = z.object({ subscriptionId, resourceGroupName, routeFilterName }).strict();

const getRuleSchema = z.object({ subscriptionId, resourceGroupName, routeFilterName, ruleName }).strict();

const createRuleSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    routeFilterName,
    ruleName,
    name: z.string().min(1).optional().describe("The name of the resource that is unique within a resource group."),
    location: z.string().min(1).optional().describe("Resource location."),
    properties: rulePropertiesInput.optional(),
  })
  .strict();

const updateRuleSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    routeFilterName,
    ruleName,
    properties: rulePropertiesInput.optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ")));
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
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (p): Promise<RouteFilterListResult> => client.list(p.subscriptionId)),
    },
    {
      name: "route_filters_list_by_resource_group",
      description: "Gets all route filters in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
      operationId: "RouteFilters_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, (p): Promise<RouteFilterListResult> =>
          client.listByResourceGroup(p.subscriptionId, p.resourceGroupName)
        ),
    },
    {
      name: "route_filters_get",
      description: "Gets the specified route filter.",
      method: "GET",
      path: PATH_FILTERS,
      operationId: "RouteFilters_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, (p): Promise<RouteFilter> =>
          client.get(p.subscriptionId, p.resourceGroupName, p.routeFilterName, p.expand)
        ),
    },
    {
      name: "route_filters_create_or_update",
      description: "Creates or updates a route filter in a specified resource group.",
      method: "PUT",
      path: PATH_FILTERS,
      operationId: "RouteFilters_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (p): Promise<RouteFilter> => {
          const body: RouteFilterInput = { location: p.location };
          if (p.tags !== undefined) body.tags = p.tags;
          if (p.properties !== undefined) body.properties = p.properties;
          return client.createOrUpdate(p.subscriptionId, p.resourceGroupName, p.routeFilterName, body);
        }),
    },
    {
      name: "route_filters_update",
      description: "Updates a route filter in a specified resource group.",
      method: "PATCH",
      path: PATH_FILTERS,
      operationId: "RouteFilters_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, (p): Promise<RouteFilter> => {
          const body: RouteFilterPatch = {};
          if (p.tags !== undefined) body.tags = p.tags;
          if (p.properties !== undefined) body.properties = p.properties;
          return client.update(p.subscriptionId, p.resourceGroupName, p.routeFilterName, body);
        }),
    },
    {
      name: "route_filters_delete",
      description: "Deletes the specified route filter.",
      method: "DELETE",
      path: PATH_FILTERS,
      operationId: "RouteFilters_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (p): Promise<undefined> => {
          await client.delete(p.subscriptionId, p.resourceGroupName, p.routeFilterName);
          return undefined;
        }),
    },
    {
      name: "route_filter_rules_list_by_route_filter",
      description: "Gets all RouteFilterRules in a route filter.",
      method: "GET",
      path: `${PATH_FILTERS}/routeFilterRules`,
      operationId: "RouteFilterRules_ListByRouteFilter",
      inputSchema: listRulesSchema,
      handler: (input) =>
        run(listRulesSchema, input, (p): Promise<RouteFilterRuleListResult> =>
          client.listRules(p.subscriptionId, p.resourceGroupName, p.routeFilterName)
        ),
    },
    {
      name: "route_filter_rules_get",
      description: "Gets the specified rule from a route filter.",
      method: "GET",
      path: PATH_RULES,
      operationId: "RouteFilterRules_Get",
      inputSchema: getRuleSchema,
      handler: (input) =>
        run(getRuleSchema, input, (p): Promise<RouteFilterRule> =>
          client.getRule(p.subscriptionId, p.resourceGroupName, p.routeFilterName, p.ruleName)
        ),
    },
    {
      name: "route_filter_rules_create_or_update",
      description: "Creates or updates a route in the specified route filter.",
      method: "PUT",
      path: PATH_RULES,
      operationId: "RouteFilterRules_CreateOrUpdate",
      inputSchema: createRuleSchema,
      handler: (input) =>
        run(createRuleSchema, input, (p): Promise<RouteFilterRule> => {
          const body: RouteFilterRuleInput = {};
          if (p.name !== undefined) body.name = p.name;
          if (p.location !== undefined) body.location = p.location;
          if (p.properties !== undefined) body.properties = p.properties;
          return client.createOrUpdateRule(
            p.subscriptionId,
            p.resourceGroupName,
            p.routeFilterName,
            p.ruleName,
            body
          );
        }),
    },
    {
      name: "route_filter_rules_update",
      description: "Updates a route in the specified route filter.",
      method: "PATCH",
      path: PATH_RULES,
      operationId: "RouteFilterRules_Update",
      inputSchema: updateRuleSchema,
      handler: (input) =>
        run(updateRuleSchema, input, (p): Promise<RouteFilterRule> => {
          const body: RouteFilterRulePatch = {};
          if (p.properties !== undefined) body.properties = p.properties;
          return client.updateRule(
            p.subscriptionId,
            p.resourceGroupName,
            p.routeFilterName,
            p.ruleName,
            body
          );
        }),
    },
    {
      name: "route_filter_rules_delete",
      description: "Deletes the specified rule from a route filter.",
      method: "DELETE",
      path: PATH_RULES,
      operationId: "RouteFilterRules_Delete",
      inputSchema: getRuleSchema,
      handler: (input) =>
        run(getRuleSchema, input, async (p): Promise<undefined> => {
          await client.deleteRule(p.subscriptionId, p.resourceGroupName, p.routeFilterName, p.ruleName);
          return undefined;
        }),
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

export type { ClientOptions };
