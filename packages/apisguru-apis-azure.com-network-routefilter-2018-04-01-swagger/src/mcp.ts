import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PatchRouteFilter,
  type PatchRouteFilterRule,
  type RequestOptions,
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

/** Semantic MCP server exposing every operation of the Route Filters API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2018-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const FILTERS_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters";
const FILTER_PATH = `${FILTERS_PATH}/{routeFilterName}`;
const RULES_PATH = `${FILTER_PATH}/routeFilterRules`;
const RULE_PATH = `${RULES_PATH}/{ruleName}`;

const subscription = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const routeFilterName = z.string().min(1).describe("The name of the route filter");

const rulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("The access type of the rule"),
    communities: z
      .array(z.string().min(1))
      .describe("BGP community values to filter on, e.g. ['12076:5010']"),
    routeFilterRuleType: z.literal("Community").describe("The rule type of the rule"),
    provisioningState: z.string().optional().describe("Read-only provisioning state"),
  })
  .strict();

const ruleSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Rule name"),
    location: z.string().optional().describe("Resource location"),
    etag: z.string().optional().describe("Read-only entity tag"),
    properties: rulePropertiesSchema.optional(),
  })
  .strict();

const patchRuleSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Rule name"),
    etag: z.string().optional().describe("Read-only entity tag"),
    properties: rulePropertiesSchema.optional(),
  })
  .strict();

const filterPropertiesSchema = z
  .object({
    rules: z.array(ruleSchema).optional().describe("Route filter rules"),
    peerings: z.array(z.record(z.string(), z.unknown())).optional().describe("ExpressRoute peerings"),
    provisioningState: z.string().optional().describe("Read-only provisioning state"),
  })
  .strict();

const filterSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    location: z.string().min(1).describe("Resource location"),
    etag: z.string().optional().describe("Read-only entity tag"),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags"),
    properties: filterPropertiesSchema.optional(),
  })
  .strict();

const patchFilterSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    etag: z.string().optional().describe("Read-only entity tag"),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags"),
    properties: filterPropertiesSchema.optional(),
  })
  .strict();

const listSubscriptionSchema = z.object({ subscriptionId: subscription }).strict();

const listByResourceGroupSchema = z
  .object({ subscriptionId: subscription, resourceGroupName })
  .strict();

const getFilterSchema = z
  .object({
    subscriptionId: subscription,
    resourceGroupName,
    routeFilterName,
    expand: z
      .string()
      .optional()
      .describe("Expands referenced express route bgp peering resources"),
  })
  .strict();

const writeFilterSchema = z
  .object({ subscriptionId: subscription, resourceGroupName, routeFilterName, body: filterSchema })
  .strict();

const patchFilterRequestSchema = z
  .object({
    subscriptionId: subscription,
    resourceGroupName,
    routeFilterName,
    body: patchFilterSchema,
  })
  .strict();

const deleteFilterSchema = z
  .object({ subscriptionId: subscription, resourceGroupName, routeFilterName })
  .strict();

const listRulesSchema = z
  .object({ subscriptionId: subscription, resourceGroupName, routeFilterName })
  .strict();

const getRuleSchema = z
  .object({ subscriptionId: subscription, resourceGroupName, routeFilterName, ruleName: z.string().min(1) })
  .strict();

const writeRuleSchema = z
  .object({
    subscriptionId: subscription,
    resourceGroupName,
    routeFilterName,
    ruleName: z.string().min(1),
    body: ruleSchema,
  })
  .strict();

const patchRuleRequestSchema = z
  .object({
    subscriptionId: subscription,
    resourceGroupName,
    routeFilterName,
    ruleName: z.string().min(1),
    body: patchRuleSchema,
  })
  .strict();

const deleteRuleSchema = z
  .object({ subscriptionId: subscription, resourceGroupName, routeFilterName, ruleName: z.string().min(1) })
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

function requestOptions(parsed: { subscriptionId?: string }): RequestOptions {
  return parsed.subscriptionId === undefined ? {} : { subscriptionId: parsed.subscriptionId };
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
      inputSchema: listSubscriptionSchema,
      handler: (input) =>
        run(listSubscriptionSchema, input, (parsed) => client.listRouteFilters(requestOptions(parsed))),
    },
    {
      name: "route_filters_list_by_resource_group",
      description: "Gets all route filters in a resource group.",
      method: "GET",
      path: FILTERS_PATH,
      operationId: "RouteFilters_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, (parsed) =>
          client.listRouteFiltersByResourceGroup(parsed.resourceGroupName, requestOptions(parsed))
        ),
    },
    {
      name: "route_filters_delete",
      description: "Deletes the specified route filter.",
      method: "DELETE",
      path: FILTER_PATH,
      operationId: "RouteFilters_Delete",
      inputSchema: deleteFilterSchema,
      handler: (input) =>
        run(deleteFilterSchema, input, async (parsed) => {
          await client.deleteRouteFilter(parsed.resourceGroupName, parsed.routeFilterName, requestOptions(parsed));
          return { deleted: true };
        }),
    },
    {
      name: "route_filters_get",
      description: "Gets the specified route filter.",
      method: "GET",
      path: FILTER_PATH,
      operationId: "RouteFilters_Get",
      inputSchema: getFilterSchema,
      handler: (input) =>
        run(getFilterSchema, input, (parsed) =>
          client.getRouteFilter(
            parsed.resourceGroupName,
            parsed.routeFilterName,
            parsed.expand === undefined ? {} : { expand: parsed.expand },
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "route_filters_update",
      description: "Updates a route filter in a specified resource group.",
      method: "PATCH",
      path: FILTER_PATH,
      operationId: "RouteFilters_Update",
      inputSchema: patchFilterRequestSchema,
      handler: (input) =>
        run(patchFilterRequestSchema, input, (parsed) =>
          client.updateRouteFilter(
            parsed.resourceGroupName,
            parsed.routeFilterName,
            parsed.body as PatchRouteFilter,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "route_filters_create_or_update",
      description: "Creates or updates a route filter in a specified resource group.",
      method: "PUT",
      path: FILTER_PATH,
      operationId: "RouteFilters_CreateOrUpdate",
      inputSchema: writeFilterSchema,
      handler: (input) =>
        run(writeFilterSchema, input, (parsed) =>
          client.createOrUpdateRouteFilter(
            parsed.resourceGroupName,
            parsed.routeFilterName,
            parsed.body as RouteFilter,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "route_filter_rules_list_by_route_filter",
      description: "Gets all RouteFilterRules in a route filter.",
      method: "GET",
      path: RULES_PATH,
      operationId: "RouteFilterRules_ListByRouteFilter",
      inputSchema: listRulesSchema,
      handler: (input) =>
        run(listRulesSchema, input, (parsed) =>
          client.listRouteFilterRules(parsed.resourceGroupName, parsed.routeFilterName, requestOptions(parsed))
        ),
    },
    {
      name: "route_filter_rules_delete",
      description: "Deletes the specified rule from a route filter.",
      method: "DELETE",
      path: RULE_PATH,
      operationId: "RouteFilterRules_Delete",
      inputSchema: deleteRuleSchema,
      handler: (input) =>
        run(deleteRuleSchema, input, async (parsed) => {
          await client.deleteRouteFilterRule(
            parsed.resourceGroupName,
            parsed.routeFilterName,
            parsed.ruleName,
            requestOptions(parsed)
          );
          return { deleted: true };
        }),
    },
    {
      name: "route_filter_rules_get",
      description: "Gets the specified rule from a route filter.",
      method: "GET",
      path: RULE_PATH,
      operationId: "RouteFilterRules_Get",
      inputSchema: getRuleSchema,
      handler: (input) =>
        run(getRuleSchema, input, (parsed) =>
          client.getRouteFilterRule(
            parsed.resourceGroupName,
            parsed.routeFilterName,
            parsed.ruleName,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "route_filter_rules_update",
      description: "Updates a route in the specified route filter.",
      method: "PATCH",
      path: RULE_PATH,
      operationId: "RouteFilterRules_Update",
      inputSchema: patchRuleRequestSchema,
      handler: (input) =>
        run(patchRuleRequestSchema, input, (parsed) =>
          client.updateRouteFilterRule(
            parsed.resourceGroupName,
            parsed.routeFilterName,
            parsed.ruleName,
            parsed.body as PatchRouteFilterRule,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "route_filter_rules_create_or_update",
      description: "Creates or updates a route in the specified route filter.",
      method: "PUT",
      path: RULE_PATH,
      operationId: "RouteFilterRules_CreateOrUpdate",
      inputSchema: writeRuleSchema,
      handler: (input) =>
        run(writeRuleSchema, input, (parsed) =>
          client.createOrUpdateRouteFilterRule(
            parsed.resourceGroupName,
            parsed.routeFilterName,
            parsed.ruleName,
            parsed.body as RouteFilterRule,
            requestOptions(parsed)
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
