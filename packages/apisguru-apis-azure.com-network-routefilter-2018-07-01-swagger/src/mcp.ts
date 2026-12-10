import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure Route Filter RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters";
const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters";
const FILTER_PATH = `${COLLECTION_PATH}/{routeFilterName}`;
const RULES_PATH = `${FILTER_PATH}/routeFilterRules`;
const RULE_PATH = `${RULES_PATH}/{ruleName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-07-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const routeFilterNameSchema = z.string().min(1).describe("The name of the route filter");

const ruleNameSchema = z.string().min(1).describe("The name of the route filter rule");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags as a string-to-string map");

const routeFilterRulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("The access type of the rule"),
    communities: z
      .array(z.string())
      .describe("The collection of bgp community values to filter on, e.g. ['12076:5010']"),
    provisioningState: z.string().optional().describe("Read-only provisioning state of the resource"),
    routeFilterRuleType: z.enum(["Community"]).describe("The rule type of the rule"),
  })
  .describe("Properties of a route filter rule");

const routeFilterRuleSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    etag: z.string().optional().describe("A unique read-only string for the resource"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("The name of the rule"),
    properties: routeFilterRulePropertiesSchema.optional(),
  })
  .describe("Route Filter Rule Resource");

const patchRouteFilterRuleSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    etag: z.string().optional().describe("A unique read-only string for the resource"),
    name: z.string().optional().describe("The name of the rule"),
    properties: routeFilterRulePropertiesSchema.optional(),
  })
  .describe("Route Filter Rule Resource supplied to the update operation");

const routeFilterPropertiesSchema = z
  .object({
    peerings: z
      .array(z.object({ id: z.string().optional() }))
      .optional()
      .describe("References to express route circuit peerings"),
    provisioningState: z.string().optional().describe("Read-only provisioning state of the resource"),
    rules: z.array(routeFilterRuleSchema).optional().describe("Route filter rules of this filter"),
  })
  .describe("Properties of a route filter");

const routeFilterSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().min(1).describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Resource type"),
    etag: z.string().optional().describe("A unique read-only string for the resource"),
    properties: routeFilterPropertiesSchema.optional(),
  })
  .describe("Route Filter Resource");

const patchRouteFilterSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Resource type"),
    etag: z.string().optional().describe("A unique read-only string for the resource"),
    properties: routeFilterPropertiesSchema.optional(),
  })
  .describe("Route Filter Resource supplied to the update operation");

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();

const resourceGroupOnlySchema = z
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
    apiVersion: apiVersionSchema,
    expand: z
      .string()
      .min(1)
      .optional()
      .describe("Expands referenced express route bgp peering resources"),
  })
  .strict();

const filterBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    apiVersion: apiVersionSchema,
    body: routeFilterSchema,
  })
  .strict();

const filterPatchSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    apiVersion: apiVersionSchema,
    body: patchRouteFilterSchema,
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

const ruleBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    ruleName: ruleNameSchema,
    apiVersion: apiVersionSchema,
    body: routeFilterRuleSchema,
  })
  .strict();

const rulePatchSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    ruleName: ruleNameSchema,
    apiVersion: apiVersionSchema,
    body: patchRouteFilterRuleSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      description: `Gets all route filters in a subscription from GET ${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "RouteFilters_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<RouteFilterListResult> =>
          client.routeFiltersList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "route_filters_list_by_resource_group",
      description: `Gets all route filters in a resource group from GET ${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "RouteFilters_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<RouteFilterListResult> =>
          client.routeFiltersListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "route_filters_get",
      description: `Gets the specified route filter from GET ${FILTER_PATH}.`,
      method: "GET",
      path: FILTER_PATH,
      operationId: "RouteFilters_Get",
      inputSchema: filterGetSchema,
      handler: (input) =>
        run(filterGetSchema, input, async (parsed): Promise<RouteFilter> =>
          client.routeFiltersGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "route_filters_create_or_update",
      description: `Creates or updates a route filter in a resource group from PUT ${FILTER_PATH}.`,
      method: "PUT",
      path: FILTER_PATH,
      operationId: "RouteFilters_CreateOrUpdate",
      inputSchema: filterBodySchema,
      handler: (input) =>
        run(filterBodySchema, input, async (parsed): Promise<RouteFilter> =>
          client.routeFiltersCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "route_filters_update",
      description: `Updates a route filter in a resource group from PATCH ${FILTER_PATH}.`,
      method: "PATCH",
      path: FILTER_PATH,
      operationId: "RouteFilters_Update",
      inputSchema: filterPatchSchema,
      handler: (input) =>
        run(filterPatchSchema, input, async (parsed): Promise<RouteFilter> =>
          client.routeFiltersUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "route_filters_delete",
      description: `Deletes the specified route filter from DELETE ${FILTER_PATH}.`,
      method: "DELETE",
      path: FILTER_PATH,
      operationId: "RouteFilters_Delete",
      inputSchema: filterSchema,
      handler: (input) =>
        run(filterSchema, input, async (parsed): Promise<unknown> =>
          client.routeFiltersDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "route_filter_rules_list_by_route_filter",
      description: `Gets all route filter rules in a route filter from GET ${RULES_PATH}.`,
      method: "GET",
      path: RULES_PATH,
      operationId: "RouteFilterRules_ListByRouteFilter",
      inputSchema: filterSchema,
      handler: (input) =>
        run(filterSchema, input, async (parsed): Promise<RouteFilterRuleListResult> =>
          client.routeFilterRulesListByRouteFilter({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "route_filter_rules_get",
      description: `Gets the specified rule from a route filter from GET ${RULE_PATH}.`,
      method: "GET",
      path: RULE_PATH,
      operationId: "RouteFilterRules_Get",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, async (parsed): Promise<RouteFilterRule> =>
          client.routeFilterRulesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
            ruleName: parsed.ruleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "route_filter_rules_create_or_update",
      description: `Creates or updates a rule in a route filter from PUT ${RULE_PATH}.`,
      method: "PUT",
      path: RULE_PATH,
      operationId: "RouteFilterRules_CreateOrUpdate",
      inputSchema: ruleBodySchema,
      handler: (input) =>
        run(ruleBodySchema, input, async (parsed): Promise<RouteFilterRule> =>
          client.routeFilterRulesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
            ruleName: parsed.ruleName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "route_filter_rules_update",
      description: `Updates a rule in a route filter from PATCH ${RULE_PATH}.`,
      method: "PATCH",
      path: RULE_PATH,
      operationId: "RouteFilterRules_Update",
      inputSchema: rulePatchSchema,
      handler: (input) =>
        run(rulePatchSchema, input, async (parsed): Promise<RouteFilterRule> =>
          client.routeFilterRulesUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
            ruleName: parsed.ruleName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "route_filter_rules_delete",
      description: `Deletes the specified rule from a route filter from DELETE ${RULE_PATH}.`,
      method: "DELETE",
      path: RULE_PATH,
      operationId: "RouteFilterRules_Delete",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, async (parsed): Promise<unknown> =>
          client.routeFilterRulesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeFilterName: parsed.routeFilterName,
            ruleName: parsed.ruleName,
            apiVersion: parsed.apiVersion,
          })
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
