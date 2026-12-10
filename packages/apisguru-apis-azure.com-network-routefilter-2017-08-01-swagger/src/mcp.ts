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

/** Semantic MCP server exposing every operation of the Route Filter API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2017-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const FILTERS_ROOT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters";
const FILTERS_SUB_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters";
const FILTER_PATH = `${FILTERS_ROOT}/{routeFilterName}`;
const RULES_PATH = `${FILTER_PATH}/routeFilterRules`;
const RULE_PATH = `${RULES_PATH}/{ruleName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-08-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const routeFilterNameSchema = z.string().min(1).describe("The name of the route filter");

const ruleNameSchema = z.string().min(1).describe("The name of the route filter rule");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Expands referenced express route bgp peering resources");

const rulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).describe("The access type of the rule"),
    communities: z
      .array(z.string())
      .describe("The collection for bgp community values to filter on. e.g. ['12076:5010','12076:5020']"),
    routeFilterRuleType: z.literal("Community").describe("The rule type of the rule"),
    provisioningState: z.string().optional(),
  })
  .strict();

const filterPropertiesSchema = z
  .object({
    peerings: z
      .array(z.object({ id: z.string().optional(), name: z.string().optional() }).strict())
      .optional(),
    provisioningState: z.string().optional(),
    rules: z
      .array(
        z
          .object({
            id: z.string().optional(),
            etag: z.string().optional(),
            location: z.string().optional(),
            name: z.string().optional(),
            tags: z.record(z.string()).optional(),
            properties: rulePropertiesSchema.optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const routeFilterBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().min(1).describe("Resource location"),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: filterPropertiesSchema.optional(),
  })
  .strict();

const patchRouteFilterBodySchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: filterPropertiesSchema.optional(),
  })
  .strict();

const routeFilterRuleBodySchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: rulePropertiesSchema.optional(),
  })
  .strict();

const patchRouteFilterRuleBodySchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: rulePropertiesSchema.optional(),
  })
  .strict();

const listSubscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const listResourceGroupSchema = z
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
    expand: expandSchema,
  })
  .strict();

const filterWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    apiVersion: apiVersionSchema,
    body: routeFilterBodySchema,
  })
  .strict();

const patchFilterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    apiVersion: apiVersionSchema,
    body: patchRouteFilterBodySchema,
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

const ruleWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    ruleName: ruleNameSchema,
    apiVersion: apiVersionSchema,
    body: routeFilterRuleBodySchema,
  })
  .strict();

const patchRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    ruleName: ruleNameSchema,
    apiVersion: apiVersionSchema,
    body: patchRouteFilterRuleBodySchema,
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
      description: "Gets all route filters in a subscription from GET " + FILTERS_SUB_PATH + ".",
      method: "GET",
      path: FILTERS_SUB_PATH,
      operationId: "RouteFilters_List",
      inputSchema: listSubscriptionSchema,
      handler: (input) =>
        run(
          listSubscriptionSchema,
          input,
          async (parsed): Promise<RouteFilterListResult> =>
            client.routeFiltersList({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "route_filters_list_by_resource_group",
      description: "Gets all route filters in a resource group from GET " + FILTERS_ROOT + ".",
      method: "GET",
      path: FILTERS_ROOT,
      operationId: "RouteFilters_ListByResourceGroup",
      inputSchema: listResourceGroupSchema,
      handler: (input) =>
        run(
          listResourceGroupSchema,
          input,
          async (parsed): Promise<RouteFilterListResult> =>
            client.routeFiltersListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "route_filters_get",
      description: "Gets the specified route filter from GET " + FILTER_PATH + ".",
      method: "GET",
      path: FILTER_PATH,
      operationId: "RouteFilters_Get",
      inputSchema: filterSchema,
      handler: (input) =>
        run(
          filterSchema,
          input,
          async (parsed): Promise<RouteFilter> =>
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
      description: "Creates or updates a route filter in a specified resource group from PUT " + FILTER_PATH + ".",
      method: "PUT",
      path: FILTER_PATH,
      operationId: "RouteFilters_CreateOrUpdate",
      inputSchema: filterWithBodySchema,
      handler: (input) =>
        run(
          filterWithBodySchema,
          input,
          async (parsed): Promise<RouteFilter> =>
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
      description: "Updates a route filter in a specified resource group from PATCH " + FILTER_PATH + ".",
      method: "PATCH",
      path: FILTER_PATH,
      operationId: "RouteFilters_Update",
      inputSchema: patchFilterSchema,
      handler: (input) =>
        run(
          patchFilterSchema,
          input,
          async (parsed): Promise<RouteFilter> =>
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
      description: "Deletes the specified route filter from DELETE " + FILTER_PATH + ".",
      method: "DELETE",
      path: FILTER_PATH,
      operationId: "RouteFilters_Delete",
      inputSchema: filterSchema,
      handler: (input) =>
        run(
          filterSchema,
          input,
          async (parsed): Promise<undefined> =>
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
      description: "Gets all route filter rules in a route filter from GET " + RULES_PATH + ".",
      method: "GET",
      path: RULES_PATH,
      operationId: "RouteFilterRules_ListByRouteFilter",
      inputSchema: filterSchema,
      handler: (input) =>
        run(
          filterSchema,
          input,
          async (parsed): Promise<RouteFilterRuleListResult> =>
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
      description: "Gets the specified rule from a route filter from GET " + RULE_PATH + ".",
      method: "GET",
      path: RULE_PATH,
      operationId: "RouteFilterRules_Get",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(
          ruleSchema,
          input,
          async (parsed): Promise<RouteFilterRule> =>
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
      description: "Creates or updates a route filter rule from PUT " + RULE_PATH + ".",
      method: "PUT",
      path: RULE_PATH,
      operationId: "RouteFilterRules_CreateOrUpdate",
      inputSchema: ruleWithBodySchema,
      handler: (input) =>
        run(
          ruleWithBodySchema,
          input,
          async (parsed): Promise<RouteFilterRule> =>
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
      description: "Updates a route filter rule from PATCH " + RULE_PATH + ".",
      method: "PATCH",
      path: RULE_PATH,
      operationId: "RouteFilterRules_Update",
      inputSchema: patchRuleSchema,
      handler: (input) =>
        run(
          patchRuleSchema,
          input,
          async (parsed): Promise<RouteFilterRule> =>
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
      description: "Deletes the specified rule from a route filter from DELETE " + RULE_PATH + ".",
      method: "DELETE",
      path: RULE_PATH,
      operationId: "RouteFilterRules_Delete",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(
          ruleSchema,
          input,
          async (parsed): Promise<undefined> =>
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
