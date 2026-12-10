import { z } from "zod";
import {
  ApiError,
  API_PATHS,
  OrchidClient,
  type ClientOptions,
  type RouteFilterListResult,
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

/** Semantic MCP server exposing every operation of the Azure Network Route Filters API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2018-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("The Azure subscription identifier.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const routeFilterName = z.string().min(1).describe("The name of the route filter.");
const ruleName = z.string().min(1).describe("The name of the route filter rule.");
const apiVersion = z.string().min(1).optional().describe("Client API version, defaults to 2018-08-01.");

const subscriptionScopeSchema = z.object({ subscriptionId, apiVersion }).strict();
const resourceGroupScopeSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const filterScopeSchema = z.object({ subscriptionId, resourceGroupName, routeFilterName, apiVersion }).strict();
const ruleScopeSchema = z
  .object({ subscriptionId, resourceGroupName, routeFilterName, ruleName, apiVersion })
  .strict();
const filterGetSchema = filterScopeSchema
  .extend({ expand: z.string().optional().describe("Expands referenced express route bgp peering resources.") })
  .strict();

const rulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("The access type of the rule."),
    communities: z.array(z.string().min(1)).describe("BGP community values to filter on."),
    routeFilterRuleType: z.enum(["Community"]).describe("The rule type of the rule."),
    provisioningState: z.string().optional().describe("Read-only provisioning state."),
  })
  .strict();

const routeFilterRuleSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    location: z.string().optional(),
    etag: z.string().optional(),
    properties: rulePropertiesSchema.optional(),
  })
  .strict();

const patchRouteFilterRuleSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: rulePropertiesSchema.partial().optional(),
  })
  .strict();

const filterPropertiesSchema = z
  .object({
    rules: z.array(routeFilterRuleSchema).optional(),
    peerings: z.array(z.object({ id: z.string().optional() }).strict()).optional(),
    provisioningState: z.string().optional(),
  })
  .strict();

const routeFilterSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().min(1).describe("Resource location, e.g. West US."),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: filterPropertiesSchema.optional(),
  })
  .strict();

const patchRouteFilterSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: filterPropertiesSchema.optional(),
  })
  .strict();

const filterBodySchema = filterScopeSchema.extend({ body: routeFilterSchema }).strict();
const filterPatchSchema = filterScopeSchema.extend({ body: patchRouteFilterSchema }).strict();
const ruleBodySchema = ruleScopeSchema.extend({ body: routeFilterRuleSchema }).strict();
const rulePatchSchema = ruleScopeSchema.extend({ body: patchRouteFilterRuleSchema }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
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
  execute: (parsed: z.output<Schema>) => Promise<Out>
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "route_filters_list",
      description: "Gets all route filters in a subscription.",
      method: "GET",
      path: API_PATHS.subscriptionFilters,
      operationId: "RouteFilters_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          (p): Promise<RouteFilterListResult> =>
            client.routeFiltersList(p.subscriptionId, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "route_filters_list_by_resource_group",
      description: "Gets all route filters in a resource group.",
      method: "GET",
      path: API_PATHS.resourceGroupFilters,
      operationId: "RouteFilters_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          (p): Promise<RouteFilterListResult> =>
            client.routeFiltersListByResourceGroup(p.subscriptionId, p.resourceGroupName, {
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "route_filters_get",
      description: "Gets the specified route filter, optionally expanding bgp peering resources.",
      method: "GET",
      path: API_PATHS.filter,
      operationId: "RouteFilters_Get",
      inputSchema: filterGetSchema,
      handler: (input) =>
        run(filterGetSchema, input, (p) =>
          client.routeFiltersGet(p, { apiVersion: p.apiVersion, expand: p.expand })
        ),
    },
    {
      name: "route_filters_create_or_update",
      description: "Creates or updates a route filter in a specified resource group.",
      method: "PUT",
      path: API_PATHS.filter,
      operationId: "RouteFilters_CreateOrUpdate",
      inputSchema: filterBodySchema,
      handler: (input) =>
        run(filterBodySchema, input, (p) =>
          client.routeFiltersCreateOrUpdate(p, p.body, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "route_filters_update",
      description: "Updates a route filter in a specified resource group.",
      method: "PATCH",
      path: API_PATHS.filter,
      operationId: "RouteFilters_Update",
      inputSchema: filterPatchSchema,
      handler: (input) =>
        run(filterPatchSchema, input, (p) =>
          client.routeFiltersUpdate(p, p.body, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "route_filters_delete",
      description: "Deletes the specified route filter.",
      method: "DELETE",
      path: API_PATHS.filter,
      operationId: "RouteFilters_Delete",
      inputSchema: filterScopeSchema,
      handler: (input) =>
        run(filterScopeSchema, input, (p): Promise<void> =>
          client.routeFiltersDelete(p, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "route_filter_rules_list_by_route_filter",
      description: "Gets all route filter rules in a route filter.",
      method: "GET",
      path: API_PATHS.rules,
      operationId: "RouteFilterRules_ListByRouteFilter",
      inputSchema: filterScopeSchema,
      handler: (input) =>
        run(filterScopeSchema, input, (p): Promise<RouteFilterRuleListResult> =>
          client.routeFilterRulesListByRouteFilter(p, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "route_filter_rules_get",
      description: "Gets the specified rule from a route filter.",
      method: "GET",
      path: API_PATHS.rule,
      operationId: "RouteFilterRules_Get",
      inputSchema: ruleScopeSchema,
      handler: (input) =>
        run(ruleScopeSchema, input, (p) => client.routeFilterRulesGet(p, { apiVersion: p.apiVersion })),
    },
    {
      name: "route_filter_rules_create_or_update",
      description: "Creates or updates a route in the specified route filter.",
      method: "PUT",
      path: API_PATHS.rule,
      operationId: "RouteFilterRules_CreateOrUpdate",
      inputSchema: ruleBodySchema,
      handler: (input) =>
        run(ruleBodySchema, input, (p) =>
          client.routeFilterRulesCreateOrUpdate(p, p.body, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "route_filter_rules_update",
      description: "Updates a route in the specified route filter.",
      method: "PATCH",
      path: API_PATHS.rule,
      operationId: "RouteFilterRules_Update",
      inputSchema: rulePatchSchema,
      handler: (input) =>
        run(rulePatchSchema, input, (p) =>
          client.routeFilterRulesUpdate(p, p.body, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "route_filter_rules_delete",
      description: "Deletes the specified rule from a route filter.",
      method: "DELETE",
      path: API_PATHS.rule,
      operationId: "RouteFilterRules_Delete",
      inputSchema: ruleScopeSchema,
      handler: (input) =>
        run(ruleScopeSchema, input, (p): Promise<void> =>
          client.routeFilterRulesDelete(p, { apiVersion: p.apiVersion })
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
