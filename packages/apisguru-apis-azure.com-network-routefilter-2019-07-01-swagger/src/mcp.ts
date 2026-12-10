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

/** Semantic MCP server exposing every operation of the Azure Route Filter RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const FILTERS_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters";
const FILTER_PATH = `${FILTERS_PATH}/{routeFilterName}`;
const RULES_PATH = `${FILTER_PATH}/routeFilterRules`;
const RULE_PATH = `${RULES_PATH}/{ruleName}`;
const SUBSCRIPTION_FILTERS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-07-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const routeFilterNameSchema = z
  .string()
  .min(1)
  .describe("The name of the route filter");

const ruleNameSchema = z
  .string()
  .min(1)
  .describe("The name of the route filter rule");

const subResourceSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
  })
  .strict();

const routeFilterRulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("Access to be allowed or denied."),
    communities: z
      .array(z.string())
      .describe("The collection for bgp community values to filter on."),
    provisioningState: z
      .enum(["Succeeded", "Updating", "Deleting", "Failed"])
      .optional()
      .describe("The current provisioning state."),
    routeFilterRuleType: z.enum(["Community"]).describe("The rule type of the rule."),
  })
  .strict();

const routeFilterPropertiesSchema = z
  .object({
    ipv6Peerings: z.array(z.record(z.string(), z.unknown())).optional(),
    peerings: z.array(z.record(z.string(), z.unknown())).optional(),
    provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
    rules: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .strict();

const routeFilterSchema = subResourceSchema
  .extend({
    location: z.string().describe("Resource location."),
    name: z.string().optional(),
    tags: z.record(z.string(), z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: routeFilterPropertiesSchema.optional(),
  })
  .strict();

const patchRouteFilterSchema = subResourceSchema
  .extend({
    name: z.string().optional(),
    tags: z.record(z.string(), z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: routeFilterPropertiesSchema.optional(),
  })
  .strict();

const routeFilterRuleSchema = subResourceSchema
  .extend({
    etag: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    properties: routeFilterRulePropertiesSchema.optional(),
  })
  .strict();

const patchRouteFilterRuleSchema = subResourceSchema
  .extend({
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: routeFilterRulePropertiesSchema.optional(),
  })
  .strict();

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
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
    apiVersion: apiVersionSchema,
    expand: z
      .string()
      .optional()
      .describe("Expands referenced express route bgp peering resources."),
  })
  .strict();

const filterBodySchema = filterSchema.extend({ body: routeFilterSchema }).strict();

const filterPatchSchema = filterSchema.extend({ body: patchRouteFilterSchema }).strict();

const ruleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    ruleName: ruleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const ruleBodySchema = ruleSchema.extend({ body: routeFilterRuleSchema }).strict();

const rulePatchSchema = ruleSchema.extend({ body: patchRouteFilterRuleSchema }).strict();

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
      description: `Gets all route filters in a subscription from GET ${SUBSCRIPTION_FILTERS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_FILTERS_PATH,
      operationId: "RouteFilters_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<RouteFilterListResult> =>
          client.routeFiltersList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "route_filters_list_by_resource_group",
      description: `Gets all route filters in a resource group from GET ${FILTERS_PATH}.`,
      method: "GET",
      path: FILTERS_PATH,
      operationId: "RouteFilters_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<RouteFilterListResult> =>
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
      description: `Creates or updates a route filter in a resource group via PUT ${FILTER_PATH}.`,
      method: "PUT",
      path: FILTER_PATH,
      operationId: "RouteFilters_CreateOrUpdate",
      inputSchema: filterBodySchema,
      handler: (input) =>
        run(filterBodySchema, input, async (parsed): Promise<RouteFilter> =>
          client.routeFiltersCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as RouteFilter
          )
        ),
    },
    {
      name: "route_filters_update",
      description: `Updates a route filter in a resource group via PATCH ${FILTER_PATH}.`,
      method: "PATCH",
      path: FILTER_PATH,
      operationId: "RouteFilters_Update",
      inputSchema: filterPatchSchema,
      handler: (input) =>
        run(filterPatchSchema, input, async (parsed): Promise<RouteFilter> =>
          client.routeFiltersUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as PatchRouteFilter
          )
        ),
    },
    {
      name: "route_filters_delete",
      description: `Deletes the specified route filter via DELETE ${FILTER_PATH}.`,
      method: "DELETE",
      path: FILTER_PATH,
      operationId: "RouteFilters_Delete",
      inputSchema: filterSchema,
      handler: (input) =>
        run(filterSchema, input, async (parsed): Promise<undefined> =>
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
      description: `Creates or updates a route filter rule via PUT ${RULE_PATH}.`,
      method: "PUT",
      path: RULE_PATH,
      operationId: "RouteFilterRules_CreateOrUpdate",
      inputSchema: ruleBodySchema,
      handler: (input) =>
        run(ruleBodySchema, input, async (parsed): Promise<RouteFilterRule> =>
          client.routeFilterRulesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeFilterName: parsed.routeFilterName,
              ruleName: parsed.ruleName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as RouteFilterRule
          )
        ),
    },
    {
      name: "route_filter_rules_update",
      description: `Updates a route filter rule via PATCH ${RULE_PATH}.`,
      method: "PATCH",
      path: RULE_PATH,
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
              apiVersion: parsed.apiVersion,
            },
            parsed.body as PatchRouteFilterRule
          )
        ),
    },
    {
      name: "route_filter_rules_delete",
      description: `Deletes the specified rule from a route filter via DELETE ${RULE_PATH}.`,
      method: "DELETE",
      path: RULE_PATH,
      operationId: "RouteFilterRules_Delete",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, async (parsed): Promise<undefined> =>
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
