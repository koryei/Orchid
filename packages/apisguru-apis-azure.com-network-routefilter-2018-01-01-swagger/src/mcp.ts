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

/** Semantic MCP server exposing every operation of the Azure Route Filter Resource Provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP_BASE = `${SUBSCRIPTION_BASE}/resourceGroups/{resourceGroupName}`;
const SUBSCRIPTION_ROUTE_FILTERS = `${SUBSCRIPTION_BASE}/providers/Microsoft.Network/routeFilters`;
const RESOURCE_GROUP_ROUTE_FILTERS = `${RESOURCE_GROUP_BASE}/providers/Microsoft.Network/routeFilters`;
const ROUTE_FILTER = `${RESOURCE_GROUP_ROUTE_FILTERS}/{routeFilterName}`;
const ROUTE_FILTER_RULES = `${ROUTE_FILTER}/routeFilterRules`;
const ROUTE_FILTER_RULE = `${ROUTE_FILTER_RULES}/{ruleName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const routeFilterNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The name of the route filter");

const ruleNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The name of the route filter rule");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-01-01)");

const tagsSchema = z.record(z.string()).describe("Resource tags");

const subResourceSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
  })
  .strict();

const communitiesSchema = z
  .array(z.string().min(1))
  .describe("The collection for bgp community values to filter on, e.g. ['12076:5010','12076:5020']");

const rulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("The access type of the rule"),
    communities: communitiesSchema,
    routeFilterRuleType: z.literal("Community").describe("The rule type of the rule"),
    provisioningState: z.string().optional().describe("The provisioning state of the resource"),
  })
  .strict()
  .describe("Route Filter Rule Resource properties");

const ruleSchema = subResourceSchema
  .extend({
    name: z.string().optional().describe("The name of the resource that is unique within a resource group"),
    location: z.string().optional().describe("Resource location"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: rulePropertiesSchema,
  })
  .strict()
  .describe("Route Filter Rule Resource");

const patchRuleSchema = subResourceSchema
  .extend({
    name: z.string().optional().describe("The name of the resource that is unique within a resource group"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: rulePropertiesSchema,
  })
  .strict()
  .describe("Route Filter Rule Resource");

const filterPropertiesSchema = z
  .object({
    rules: z.array(ruleSchema).optional().describe("Collection of RouteFilterRules contained within a route filter"),
    peerings: z.array(subResourceSchema).optional().describe("A collection of references to express route circuit peerings"),
    provisioningState: z.string().optional().describe("The provisioning state of the resource"),
  })
  .strict()
  .describe("Route Filter Resource properties");

const filterSchema = subResourceSchema
  .extend({
    name: z.string().optional().describe("Resource name"),
    location: z.string().min(1).describe("Resource location"),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Resource type"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: filterPropertiesSchema.optional(),
  })
  .strict()
  .describe("Route Filter Resource");

const patchFilterSchema = subResourceSchema
  .extend({
    name: z.string().optional().describe("The name of the resource that is unique within a resource group"),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Resource type"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: filterPropertiesSchema.optional(),
  })
  .strict()
  .describe("Route Filter Resource");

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

const filterGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    expand: z
      .string()
      .optional()
      .describe("Expands referenced express route bgp peering resources"),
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

const filterPutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    body: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const filterPatchSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    body: patchFilterSchema,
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

const rulePutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    ruleName: ruleNameSchema,
    body: ruleSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const rulePatchSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    ruleName: ruleNameSchema,
    body: patchRuleSchema,
    apiVersion: apiVersionSchema,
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
      path: SUBSCRIPTION_ROUTE_FILTERS,
      operationId: "RouteFilters_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<RouteFilterListResult> =>
          client.routeFiltersList({ subscriptionId: parsed.subscriptionId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "route_filters_list_by_resource_group",
      description: "Gets all route filters in a resource group.",
      method: "GET",
      path: RESOURCE_GROUP_ROUTE_FILTERS,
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
      description: "Deletes the specified route filter.",
      method: "DELETE",
      path: ROUTE_FILTER,
      operationId: "RouteFilters_Delete",
      inputSchema: filterSchemaInput,
      handler: (input) =>
        run(filterSchemaInput, input, async (parsed): Promise<{ deleted: true }> => {
          await client.routeFiltersDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true };
        }),
    },
    {
      name: "route_filters_get",
      description: "Gets the specified route filter.",
      method: "GET",
      path: ROUTE_FILTER,
      operationId: "RouteFilters_Get",
      inputSchema: filterGetSchema,
      handler: (input) =>
        run(filterGetSchema, input, async (parsed): Promise<RouteFilter> =>
          client.routeFiltersGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              expand: parsed.expand,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filters_update",
      description: "Updates a route filter in a specified resource group.",
      method: "PATCH",
      path: ROUTE_FILTER,
      operationId: "RouteFilters_Update",
      inputSchema: filterPatchSchema,
      handler: (input) =>
        run(filterPatchSchema, input, async (parsed): Promise<RouteFilter> =>
          client.routeFiltersUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              body: parsed.body as PatchRouteFilter,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filters_create_or_update",
      description: "Creates or updates a route filter in a specified resource group.",
      method: "PUT",
      path: ROUTE_FILTER,
      operationId: "RouteFilters_CreateOrUpdate",
      inputSchema: filterPutSchema,
      handler: (input) =>
        run(filterPutSchema, input, async (parsed): Promise<RouteFilter> =>
          client.routeFiltersCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              body: parsed.body as RouteFilter,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filter_rules_list_by_route_filter",
      description: "Gets all RouteFilterRules in a route filter.",
      method: "GET",
      path: ROUTE_FILTER_RULES,
      operationId: "RouteFilterRules_ListByRouteFilter",
      inputSchema: filterSchemaInput,
      handler: (input) =>
        run(filterSchemaInput, input, async (parsed): Promise<RouteFilterRuleListResult> =>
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
      description: "Deletes the specified rule from a route filter.",
      method: "DELETE",
      path: ROUTE_FILTER_RULE,
      operationId: "RouteFilterRules_Delete",
      inputSchema: ruleSchemaInput,
      handler: (input) =>
        run(ruleSchemaInput, input, async (parsed): Promise<{ deleted: true }> => {
          await client.routeFilterRulesDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true };
        }),
    },
    {
      name: "route_filter_rules_get",
      description: "Gets the specified rule from a route filter.",
      method: "GET",
      path: ROUTE_FILTER_RULE,
      operationId: "RouteFilterRules_Get",
      inputSchema: ruleSchemaInput,
      handler: (input) =>
        run(ruleSchemaInput, input, async (parsed): Promise<RouteFilterRule> =>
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
      description: "Updates a route in the specified route filter.",
      method: "PATCH",
      path: ROUTE_FILTER_RULE,
      operationId: "RouteFilterRules_Update",
      inputSchema: rulePatchSchema,
      handler: (input) =>
        run(rulePatchSchema, input, async (parsed): Promise<RouteFilterRule> =>
          client.routeFilterRulesUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
              body: parsed.body as PatchRouteFilterRule,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_filter_rules_create_or_update",
      description: "Creates or updates a route in the specified route filter.",
      method: "PUT",
      path: ROUTE_FILTER_RULE,
      operationId: "RouteFilterRules_CreateOrUpdate",
      inputSchema: rulePutSchema,
      handler: (input) =>
        run(rulePutSchema, input, async (parsed): Promise<RouteFilterRule> =>
          client.routeFilterRulesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
              body: parsed.body as RouteFilterRule,
            },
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
