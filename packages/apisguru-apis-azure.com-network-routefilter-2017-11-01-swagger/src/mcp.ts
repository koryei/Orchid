import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2017-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscription = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroup = z.string().min(1).describe("The name of the resource group.");
const routeFilterName = z.string().min(1).describe("The name of the route filter.");
const ruleName = z.string().min(1).describe("The name of the route filter rule.");

const ruleProperties = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("The access type of the rule."),
    communities: z
      .array(z.string().min(1))
      .describe("The collection for bgp community values to filter on, e.g. ['12076:5010']."),
    routeFilterRuleType: z.literal("Community").describe("The rule type of the rule."),
    provisioningState: z.string().optional().describe("Read-only provisioning state of the resource."),
  })
  .strict();

const routeFilterRuleBody = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("The name of the resource that is unique within a resource group."),
    etag: z
      .string()
      .optional()
      .describe("Read-only unique string that changes whenever the resource is updated."),
    properties: ruleProperties.optional(),
  })
  .strict();

const patchRouteFilterRuleBody = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the resource that is unique within a resource group."),
    etag: z
      .string()
      .optional()
      .describe("Read-only unique string that changes whenever the resource is updated."),
    properties: ruleProperties.optional(),
  })
  .strict();

const routeFilterProperties = z
  .object({
    peerings: z
      .array(z.record(z.unknown()))
      .optional()
      .describe("References to express route circuit peerings."),
    provisioningState: z.string().optional().describe("Read-only provisioning state of the resource."),
    rules: z
      .array(routeFilterRuleBody)
      .optional()
      .describe("Collection of RouteFilterRules contained within a route filter."),
  })
  .strict();

const routeFilterBody = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().min(1).describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    etag: z
      .string()
      .optional()
      .describe("Read-only unique string that changes whenever the resource is updated."),
    type: z.string().optional().describe("Resource type."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: routeFilterProperties.optional(),
  })
  .strict();

const patchRouteFilterBody = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the resource that is unique within a resource group."),
    etag: z
      .string()
      .optional()
      .describe("Read-only unique string that changes whenever the resource is updated."),
    type: z.string().optional().describe("Resource type."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: routeFilterProperties.optional(),
  })
  .strict();

const subscriptionOnly = z.object({ subscriptionId: subscription }).strict();
const resourceGroupOnly = z
  .object({ subscriptionId: subscription, resourceGroupName: resourceGroup })
  .strict();
const filterPath = z
  .object({ subscriptionId: subscription, resourceGroupName: resourceGroup, routeFilterName })
  .strict();
const filterGet = filterPath
  .extend({
    expand: z.string().optional().describe("Expands referenced express route bgp peering resources."),
  })
  .strict();
const rulePath = z
  .object({
    subscriptionId: subscription,
    resourceGroupName: resourceGroup,
    routeFilterName,
    ruleName,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? { status: "ok" });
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
        "Gets all route filters in a subscription. Calls GET on the subscription-wide routeFilters collection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
      operationId: "RouteFilters_List",
      inputSchema: subscriptionOnly,
      handler: (input) =>
        run(subscriptionOnly, input, async (parsed) =>
          client.routeFiltersList({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "route_filters_list_by_resource_group",
      description: "Gets all route filters in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
      operationId: "RouteFilters_ListByResourceGroup",
      inputSchema: resourceGroupOnly,
      handler: (input) =>
        run(resourceGroupOnly, input, async (parsed) =>
          client.routeFiltersListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
          })
        ),
    },
    {
      name: "route_filters_delete",
      description: "Deletes the specified route filter. Long-running operation returning no body.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_Delete",
      inputSchema: filterPath,
      handler: (input) =>
        run(filterPath, input, async (parsed) => {
          await client.routeFiltersDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
          });
          return { status: "deleted" };
        }),
    },
    {
      name: "route_filters_get",
      description:
        "Gets the specified route filter, optionally expanding referenced express route bgp peering resources.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_Get",
      inputSchema: filterGet,
      handler: (input) =>
        run(filterGet, input, async (parsed) =>
          client.routeFiltersGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
            },
            { expand: parsed.expand }
          )
        ),
    },
    {
      name: "route_filters_update",
      description: "Updates a route filter in a specified resource group using a PATCH request.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_Update",
      inputSchema: filterPath.extend({ body: patchRouteFilterBody }).strict(),
      handler: (input) =>
        run(filterPath.extend({ body: patchRouteFilterBody }).strict(), input, async (parsed) =>
          client.routeFiltersUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
            },
            parsed.body
          )
        ),
    },
    {
      name: "route_filters_create_or_update",
      description: "Creates or updates a route filter in a specified resource group using a PUT request.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      operationId: "RouteFilters_CreateOrUpdate",
      inputSchema: filterPath.extend({ body: routeFilterBody }).strict(),
      handler: (input) =>
        run(filterPath.extend({ body: routeFilterBody }).strict(), input, async (parsed) =>
          client.routeFiltersCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
            },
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
      inputSchema: filterPath,
      handler: (input) =>
        run(filterPath, input, async (parsed) =>
          client.routeFilterRulesListByRouteFilter({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
          })
        ),
    },
    {
      name: "route_filter_rules_delete",
      description: "Deletes the specified rule from a route filter. Long-running operation returning no body.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_Delete",
      inputSchema: rulePath,
      handler: (input) =>
        run(rulePath, input, async (parsed) => {
          await client.routeFilterRulesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
            ruleName: parsed.ruleName,
          });
          return { status: "deleted" };
        }),
    },
    {
      name: "route_filter_rules_get",
      description: "Gets the specified rule from a route filter.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_Get",
      inputSchema: rulePath,
      handler: (input) =>
        run(rulePath, input, async (parsed) =>
          client.routeFilterRulesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
            ruleName: parsed.ruleName,
          })
        ),
    },
    {
      name: "route_filter_rules_update",
      description: "Updates a route in the specified route filter using a PATCH request.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_Update",
      inputSchema: rulePath.extend({ body: patchRouteFilterRuleBody }).strict(),
      handler: (input) =>
        run(rulePath.extend({ body: patchRouteFilterRuleBody }).strict(), input, async (parsed) =>
          client.routeFilterRulesUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
            },
            parsed.body
          )
        ),
    },
    {
      name: "route_filter_rules_create_or_update",
      description: "Creates or updates a route in the specified route filter using a PUT request.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      operationId: "RouteFilterRules_CreateOrUpdate",
      inputSchema: rulePath.extend({ body: routeFilterRuleBody }).strict(),
      handler: (input) =>
        run(rulePath.extend({ body: routeFilterRuleBody }).strict(), input, async (parsed) =>
          client.routeFilterRulesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
            },
            parsed.body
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
