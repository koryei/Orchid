import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Route,
  type RouteListResult,
  type RouteTable,
  type RouteTableListResult,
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

/** Semantic MCP server exposing every operation of the Azure Route Tables API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routetable-2018-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_TABLES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables";
const TABLES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables";
const TABLE_PATH = `${TABLES_PATH}/{routeTableName}`;
const ROUTES_PATH = `${TABLE_PATH}/routes`;
const ROUTE_PATH = `${ROUTES_PATH}/{routeName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-02-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const routeTableNameSchema = z.string().min(1).describe("The name of the route table");

const routeNameSchema = z.string().min(1).describe("The name of the route");

const nextHopTypeSchema = z
  .enum(["VirtualNetworkGateway", "VnetLocal", "Internet", "VirtualAppliance", "None"])
  .describe("The type of Azure hop the packet should be sent to");

const tagsSchema = z.record(z.string()).describe("Resource tags");

const routePropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("The destination CIDR to which the route applies"),
    nextHopIpAddress: z
      .string()
      .optional()
      .describe("The IP address packets should be forwarded to (VirtualAppliance next hop only)"),
    nextHopType: nextHopTypeSchema,
    provisioningState: z.string().optional().describe("The provisioning state of the resource"),
  })
  .strict();

const routeSchema: z.ZodType<Route> = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    etag: z.string().optional().describe("A unique read-only string for the resource"),
    name: z.string().optional().describe("The name of the resource"),
    properties: routePropertiesSchema.optional().describe("Route resource properties"),
  })
  .strict();

const routeTablePropertiesSchema = z
  .object({
    disableBgpRoutePropagation: z
      .boolean()
      .optional()
      .describe("Whether to disable the routes learned by BGP on that route table"),
    provisioningState: z.string().optional().describe("The provisioning state of the resource"),
    routes: z.array(routeSchema).optional().describe("Collection of routes contained within a route table"),
    subnets: z
      .array(z.object({ id: z.string().optional() }).strict())
      .optional()
      .describe("A collection of references to subnets"),
  })
  .strict();

const routeTableSchema: z.ZodType<RouteTable> = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Resource type"),
    etag: z.string().optional().describe("A unique read-only string for the resource"),
    properties: routeTablePropertiesSchema.optional().describe("Route table properties"),
  })
  .strict();

const tagsObjectSchema = z
  .object({ tags: tagsSchema.optional() })
  .strict();

const subscriptionParamsSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const routeTableParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const routeTableGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
    expand: z.string().min(1).optional().describe("Expands referenced resources"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const routeTableCreateSchema = routeTableParamsSchema
  .extend({ body: routeTableSchema.describe("Parameters supplied to create or update a route table") })
  .strict();

const routeTableUpdateTagsSchema = routeTableParamsSchema
  .extend({ body: tagsObjectSchema.describe("Parameters supplied to update route table tags") })
  .strict();

const routeParamsSchema = routeTableParamsSchema
  .extend({ routeName: routeNameSchema })
  .strict();

const routeCreateSchema = routeParamsSchema
  .extend({ body: routeSchema.describe("Parameters supplied to create or update a route") })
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
      name: "route_tables_list_all",
      description: `Gets all route tables in a subscription from GET ${SUBSCRIPTION_TABLES_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_TABLES_PATH,
      operationId: "RouteTables_ListAll",
      inputSchema: subscriptionParamsSchema,
      handler: (input) =>
        run(subscriptionParamsSchema, input, async (parsed): Promise<RouteTableListResult> =>
          client.routeTablesListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "route_tables_list",
      description: `Gets all route tables in a resource group from GET ${TABLES_PATH}.`,
      method: "GET",
      path: TABLES_PATH,
      operationId: "RouteTables_List",
      inputSchema: resourceGroupParamsSchema,
      handler: (input) =>
        run(resourceGroupParamsSchema, input, async (parsed): Promise<RouteTableListResult> =>
          client.routeTablesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "route_tables_get",
      description: `Gets the specified route table from GET ${TABLE_PATH}.`,
      method: "GET",
      path: TABLE_PATH,
      operationId: "RouteTables_Get",
      inputSchema: routeTableGetSchema,
      handler: (input) =>
        run(routeTableGetSchema, input, async (parsed): Promise<RouteTable> =>
          client.routeTablesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeTableName: parsed.routeTableName,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "route_tables_create_or_update",
      description: `Creates or updates a route table in a specified resource group via PUT ${TABLE_PATH}.`,
      method: "PUT",
      path: TABLE_PATH,
      operationId: "RouteTables_CreateOrUpdate",
      inputSchema: routeTableCreateSchema,
      handler: (input) =>
        run(routeTableCreateSchema, input, async (parsed): Promise<RouteTable> =>
          client.routeTablesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeTableName: parsed.routeTableName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "route_tables_update_tags",
      description: `Updates route table tags via PATCH ${TABLE_PATH}.`,
      method: "PATCH",
      path: TABLE_PATH,
      operationId: "RouteTables_UpdateTags",
      inputSchema: routeTableUpdateTagsSchema,
      handler: (input) =>
        run(routeTableUpdateTagsSchema, input, async (parsed): Promise<RouteTable> =>
          client.routeTablesUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeTableName: parsed.routeTableName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "route_tables_delete",
      description: `Deletes the specified route table via DELETE ${TABLE_PATH}.`,
      method: "DELETE",
      path: TABLE_PATH,
      operationId: "RouteTables_Delete",
      inputSchema: routeTableParamsSchema,
      handler: (input) =>
        run(routeTableParamsSchema, input, async (parsed): Promise<undefined> =>
          client.routeTablesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeTableName: parsed.routeTableName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "routes_list",
      description: `Gets all routes in a route table from GET ${ROUTES_PATH}.`,
      method: "GET",
      path: ROUTES_PATH,
      operationId: "Routes_List",
      inputSchema: routeTableParamsSchema,
      handler: (input) =>
        run(routeTableParamsSchema, input, async (parsed): Promise<RouteListResult> =>
          client.routesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeTableName: parsed.routeTableName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "routes_get",
      description: `Gets the specified route from a route table via GET ${ROUTE_PATH}.`,
      method: "GET",
      path: ROUTE_PATH,
      operationId: "Routes_Get",
      inputSchema: routeParamsSchema,
      handler: (input) =>
        run(routeParamsSchema, input, async (parsed): Promise<Route> =>
          client.routesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeTableName: parsed.routeTableName,
            routeName: parsed.routeName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "routes_create_or_update",
      description: `Creates or updates a route in the specified route table via PUT ${ROUTE_PATH}.`,
      method: "PUT",
      path: ROUTE_PATH,
      operationId: "Routes_CreateOrUpdate",
      inputSchema: routeCreateSchema,
      handler: (input) =>
        run(routeCreateSchema, input, async (parsed): Promise<Route> =>
          client.routesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeTableName: parsed.routeTableName,
              routeName: parsed.routeName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "routes_delete",
      description: `Deletes the specified route from a route table via DELETE ${ROUTE_PATH}.`,
      method: "DELETE",
      path: ROUTE_PATH,
      operationId: "Routes_Delete",
      inputSchema: routeParamsSchema,
      handler: (input) =>
        run(routeParamsSchema, input, async (parsed): Promise<undefined> =>
          client.routesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeTableName: parsed.routeTableName,
            routeName: parsed.routeName,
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
