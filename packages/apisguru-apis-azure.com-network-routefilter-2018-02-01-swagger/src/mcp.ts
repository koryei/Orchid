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

/** Semantic MCP server exposing every operation of the route filter API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routefilter-2018-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const NETWORK_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters";
const RG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters";
const ITEM_PATH = `${RG_PATH}/{routeFilterName}`;
const RULES_PATH = `${ITEM_PATH}/routeFilterRules`;
const RULE_PATH = `${RULES_PATH}/{ruleName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const routeFilterNameSchema = z.string().min(1).describe("The name of the route filter");

const ruleNameSchema = z.string().min(1).describe("The name of the route filter rule");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2018-02-01");

const expandSchema = z
  .string()
  .optional()
  .describe("Expands referenced express route bgp peering resources");

const accessSchema = z
  .enum(["Allow", "Deny"])
  .describe("The access type of the rule. Valid values are: Allow, Deny");

const communitiesSchema = z
  .array(z.string())
  .describe("The collection for bgp community values to filter on, e.g. ['12076:5010','12076:5020']");

const ruleTypeSchema = z.enum(["Community"]).describe("The rule type of the rule. Valid value is: Community");

const subResourceSchema = z.object({ id: z.string().optional() });

const rulePropertiesSchema = z.object({
  access: accessSchema,
  communities: communitiesSchema,
  provisioningState: z.string().optional(),
  routeFilterRuleType: ruleTypeSchema,
});

const routeFilterRuleSchema = subResourceSchema.extend({
  etag: z.string().optional(),
  location: z.string().optional(),
  name: z.string().optional(),
  properties: rulePropertiesSchema,
});

const patchRouteFilterRuleSchema = subResourceSchema.extend({
  etag: z.string().optional(),
  name: z.string().optional(),
  properties: rulePropertiesSchema,
});

const filterPropertiesSchema = z.object({
  peerings: z.array(z.record(z.unknown())).optional(),
  provisioningState: z.string().optional(),
  rules: z.array(routeFilterRuleSchema).optional(),
});

const routeFilterSchema = subResourceSchema.extend({
  etag: z.string().optional(),
  location: z.string().min(1),
  name: z.string().optional(),
  tags: z.record(z.string()).optional(),
  type: z.string().optional(),
  properties: filterPropertiesSchema.optional(),
});

const patchRouteFilterSchema = subResourceSchema.extend({
  etag: z.string().optional(),
  name: z.string().optional(),
  tags: z.record(z.string()).optional(),
  type: z.string().optional(),
  properties: filterPropertiesSchema.optional(),
});

const listSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const itemSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeFilterName: routeFilterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getSchema = itemSchema.extend({ expand: expandSchema }).strict();

const createSchema = itemSchema.extend({ body: routeFilterSchema }).strict();

const updateSchema = itemSchema.extend({ body: patchRouteFilterSchema }).strict();

const ruleItemSchema = itemSchema.extend({ ruleName: ruleNameSchema }).strict();

const createRuleSchema = ruleItemSchema.extend({ body: routeFilterRuleSchema }).strict();

const updateRuleSchema = ruleItemSchema.extend({ body: patchRouteFilterRuleSchema }).strict();

type ListInput = z.infer<typeof listSchema>;
type ListByResourceGroupInput = z.infer<typeof listByResourceGroupSchema>;
type ItemInput = z.infer<typeof itemSchema>;
type GetInput = z.infer<typeof getSchema>;
type CreateInput = z.infer<typeof createSchema>;
type UpdateInput = z.infer<typeof updateSchema>;
type RuleItemInput = z.infer<typeof ruleItemSchema>;
type CreateRuleInput = z.infer<typeof createRuleSchema>;
type UpdateRuleInput = z.infer<typeof updateRuleSchema>;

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
      description: `Gets all route filters in a subscription with GET ${NETWORK_PATH}.`,
      method: "GET",
      path: NETWORK_PATH,
      operationId: "RouteFilters_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed: ListInput): Promise<RouteFilterListResult> =>
          client.routeFiltersList({ ...parsed })
        ),
    },
    {
      name: "route_filters_list_by_resource_group",
      description: `Gets all route filters in a resource group with GET ${RG_PATH}.`,
      method: "GET",
      path: RG_PATH,
      operationId: "RouteFilters_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed: ListByResourceGroupInput): Promise<RouteFilterListResult> =>
            client.routeFiltersListByResourceGroup({ ...parsed })
        ),
    },
    {
      name: "route_filters_get",
      description: `Gets the specified route filter with GET ${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "RouteFilters_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed: GetInput): Promise<RouteFilter> =>
          client.routeFiltersGet({ ...parsed })
        ),
    },
    {
      name: "route_filters_create_or_update",
      description: `Creates or updates a route filter with PUT ${ITEM_PATH}.`,
      method: "PUT",
      path: ITEM_PATH,
      operationId: "RouteFilters_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed: CreateInput): Promise<RouteFilter> =>
          client.routeFiltersCreateOrUpdate({ ...parsed })
        ),
    },
    {
      name: "route_filters_update",
      description: `Updates a route filter in a resource group with PATCH ${ITEM_PATH}.`,
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "RouteFilters_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed: UpdateInput): Promise<RouteFilter> =>
          client.routeFiltersUpdate({ ...parsed })
        ),
    },
    {
      name: "route_filters_delete",
      description: `Deletes the specified route filter with DELETE ${ITEM_PATH}.`,
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "RouteFilters_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed: ItemInput): Promise<undefined> =>
          client.routeFiltersDelete({ ...parsed })
        ),
    },
    {
      name: "route_filter_rules_list_by_route_filter",
      description: `Gets all route filter rules in a route filter with GET ${RULES_PATH}.`,
      method: "GET",
      path: RULES_PATH,
      operationId: "RouteFilterRules_ListByRouteFilter",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed: ItemInput): Promise<RouteFilterRuleListResult> =>
          client.routeFilterRulesListByRouteFilter({ ...parsed })
        ),
    },
    {
      name: "route_filter_rules_get",
      description: `Gets the specified rule from a route filter with GET ${RULE_PATH}.`,
      method: "GET",
      path: RULE_PATH,
      operationId: "RouteFilterRules_Get",
      inputSchema: ruleItemSchema,
      handler: (input) =>
        run(ruleItemSchema, input, async (parsed: RuleItemInput): Promise<RouteFilterRule> =>
          client.routeFilterRulesGet({ ...parsed })
        ),
    },
    {
      name: "route_filter_rules_create_or_update",
      description: `Creates or updates a route filter rule with PUT ${RULE_PATH}.`,
      method: "PUT",
      path: RULE_PATH,
      operationId: "RouteFilterRules_CreateOrUpdate",
      inputSchema: createRuleSchema,
      handler: (input) =>
        run(createRuleSchema, input, async (parsed: CreateRuleInput): Promise<RouteFilterRule> =>
          client.routeFilterRulesCreateOrUpdate({ ...parsed })
        ),
    },
    {
      name: "route_filter_rules_update",
      description: `Updates a route filter rule with PATCH ${RULE_PATH}.`,
      method: "PATCH",
      path: RULE_PATH,
      operationId: "RouteFilterRules_Update",
      inputSchema: updateRuleSchema,
      handler: (input) =>
        run(updateRuleSchema, input, async (parsed: UpdateRuleInput): Promise<RouteFilterRule> =>
          client.routeFilterRulesUpdate({ ...parsed })
        ),
    },
    {
      name: "route_filter_rules_delete",
      description: `Deletes the specified rule from a route filter with DELETE ${RULE_PATH}.`,
      method: "DELETE",
      path: RULE_PATH,
      operationId: "RouteFilterRules_Delete",
      inputSchema: ruleItemSchema,
      handler: (input) =>
        run(ruleItemSchema, input, async (parsed: RuleItemInput): Promise<undefined> =>
          client.routeFilterRulesDelete({ ...parsed })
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
