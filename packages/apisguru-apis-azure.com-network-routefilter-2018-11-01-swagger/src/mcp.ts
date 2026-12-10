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

/** Semantic MCP server exposing every operation of the Route Filter API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("Name of the resource group.");
const routeFilterName = z.string().min(1).describe("Name of the route filter.");
const ruleName = z.string().min(1).describe("Name of the route filter rule.");
const apiVersion = z.string().min(1).optional().describe("Client API version (default 2018-11-01).");

const ruleProperties = z
  .object({
    access: z.enum(["Allow", "Deny"]).optional().describe("The access type of the rule."),
    communities: z.array(z.string()).optional().describe("BGP community values to filter on."),
    provisioningState: z.string().optional().describe("Read-only provisioning state."),
    routeFilterRuleType: z.literal("Community").optional().describe("The rule type."),
  })
  .strict();

const routeFilterRuleBody = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    location: z.string().optional().describe("Resource location."),
    etag: z.string().optional().describe("Read-only ETag."),
    properties: ruleProperties.optional().describe("Rule properties."),
  })
  .strict();

const patchRouteFilterRuleBody = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    etag: z.string().optional().describe("Read-only ETag."),
    properties: ruleProperties.optional().describe("Rule properties."),
  })
  .strict();

const embeddedRule = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    location: z.string().optional(),
    etag: z.string().optional(),
    properties: ruleProperties.optional(),
  })
  .strict();

const filterProperties = z
  .object({
    peerings: z.array(z.record(z.string(), z.unknown())).optional().describe("Express route peerings."),
    provisioningState: z.string().optional().describe("Read-only provisioning state."),
    rules: z.array(embeddedRule).optional().describe("Rules contained in the route filter."),
  })
  .strict();

const routeFilterBody = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    location: z.string().min(1).describe("Resource location (required)."),
    etag: z.string().optional().describe("Read-only ETag."),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags."),
    properties: filterProperties.optional().describe("Route filter properties."),
  })
  .strict();

const patchRouteFilterBody = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("Read-only ETag."),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags."),
    properties: filterProperties.optional().describe("Route filter properties."),
  })
  .strict();

const subscriptionScope = z.object({ subscriptionId, apiVersion }).strict();
const groupScope = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const filterScope = z.object({ subscriptionId, resourceGroupName, routeFilterName, apiVersion }).strict();
const ruleScope = z
  .object({ subscriptionId, resourceGroupName, routeFilterName, ruleName, apiVersion })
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

function tool<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  handler: (input: unknown) => Promise<McpToolResult>
): McpTool<Schema> {
  return { name, description, method, path, operationId, inputSchema, handler };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(
      "route_filters_list",
      "Gets all route filters in a subscription.",
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
      "RouteFilters_List",
      subscriptionScope,
      (input) =>
        run(subscriptionScope, input, (parsed) =>
          client.listRouteFilters({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        )
    ),
    tool(
      "route_filters_list_by_resource_group",
      "Gets all route filters in a resource group.",
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
      "RouteFilters_ListByResourceGroup",
      groupScope,
      (input) =>
        run(groupScope, input, (parsed) =>
          client.listRouteFiltersByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        )
    ),
    tool(
      "route_filters_get",
      "Gets the specified route filter.",
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      "RouteFilters_Get",
      filterScope.extend({ expand: z.string().min(1).optional().describe("Expands referenced peerings.") }),
      (input) =>
        run(
          filterScope.extend({ expand: z.string().min(1).optional() }),
          input,
          (parsed) =>
            client.getRouteFilter({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              apiVersion: parsed.apiVersion,
              expand: parsed.expand,
            })
        )
    ),
    tool(
      "route_filters_create_or_update",
      "Creates or updates a route filter in a specified resource group.",
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      "RouteFilters_CreateOrUpdate",
      filterScope.extend({ body: routeFilterBody }),
      (input) =>
        run(
          filterScope.extend({ body: routeFilterBody }),
          input,
          (parsed) =>
            client.createOrUpdateRouteFilter({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              apiVersion: parsed.apiVersion,
              body: parsed.body as RouteFilter,
            })
        )
    ),
    tool(
      "route_filters_update",
      "Updates a route filter in a specified resource group.",
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      "RouteFilters_Update",
      filterScope.extend({ body: patchRouteFilterBody }),
      (input) =>
        run(
          filterScope.extend({ body: patchRouteFilterBody }),
          input,
          (parsed) =>
            client.updateRouteFilter({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              apiVersion: parsed.apiVersion,
              body: parsed.body as PatchRouteFilter,
            })
        )
    ),
    tool(
      "route_filters_delete",
      "Deletes the specified route filter.",
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      "RouteFilters_Delete",
      filterScope,
      (input) =>
        run(filterScope, input, async (parsed) => {
          await client.deleteRouteFilter({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true, routeFilterName: parsed.routeFilterName };
        })
    ),
    tool(
      "route_filter_rules_list_by_route_filter",
      "Gets all RouteFilterRules in a route filter.",
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules",
      "RouteFilterRules_ListByRouteFilter",
      filterScope,
      (input) =>
        run(filterScope, input, (parsed) =>
          client.listRouteFilterRules({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
            apiVersion: parsed.apiVersion,
          })
        )
    ),
    tool(
      "route_filter_rules_get",
      "Gets the specified rule from a route filter.",
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      "RouteFilterRules_Get",
      ruleScope,
      (input) =>
        run(ruleScope, input, (parsed) =>
          client.getRouteFilterRule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
            ruleName: parsed.ruleName,
            apiVersion: parsed.apiVersion,
          })
        )
    ),
    tool(
      "route_filter_rules_create_or_update",
      "Creates or updates a route in the specified route filter.",
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      "RouteFilterRules_CreateOrUpdate",
      ruleScope.extend({ body: routeFilterRuleBody }),
      (input) =>
        run(
          ruleScope.extend({ body: routeFilterRuleBody }),
          input,
          (parsed) =>
            client.createOrUpdateRouteFilterRule({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
              apiVersion: parsed.apiVersion,
              body: parsed.body as RouteFilterRule,
            })
        )
    ),
    tool(
      "route_filter_rules_update",
      "Updates a route in the specified route filter.",
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      "RouteFilterRules_Update",
      ruleScope.extend({ body: patchRouteFilterRuleBody }),
      (input) =>
        run(
          ruleScope.extend({ body: patchRouteFilterRuleBody }),
          input,
          (parsed) =>
            client.updateRouteFilterRule({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
              apiVersion: parsed.apiVersion,
              body: parsed.body as PatchRouteFilterRule,
            })
        )
    ),
    tool(
      "route_filter_rules_delete",
      "Deletes the specified rule from a route filter.",
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      "RouteFilterRules_Delete",
      ruleScope,
      (input) =>
        run(ruleScope, input, async (parsed) => {
          await client.deleteRouteFilterRule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
            ruleName: parsed.ruleName,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true, ruleName: parsed.ruleName };
        })
    ),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
export type {
  PatchRouteFilter,
  PatchRouteFilterRule,
  RouteFilter,
  RouteFilterRule,
} from "./client";
