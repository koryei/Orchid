import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Route,
  type RouteListResult,
  type RouteTable,
  type RouteTableListResult,
  type TagsObject,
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

/** Semantic MCP server exposing every operation of the Azure route table API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routetable-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const routeTableName = z.string().min(1).describe("The name of the route table");
const routeName = z.string().min(1).describe("The name of the route");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override, defaults to 2018-10-01");

const subscriptionScope = { subscriptionId, apiVersion };
const resourceGroupScope = { subscriptionId, resourceGroupName, apiVersion };
const routeTableScope = { subscriptionId, resourceGroupName, routeTableName, apiVersion };
const routeScope = { subscriptionId, resourceGroupName, routeTableName, routeName, apiVersion };

const tagsObject = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags") })
  .strict()
  .describe("Tags object for patch operations");

const routeTableBody = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        disableBgpRoutePropagation: z.boolean().optional(),
        provisioningState: z.string().optional(),
        routes: z.array(z.record(z.unknown())).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Route table resource");

const routeBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        addressPrefix: z.string().optional(),
        nextHopIpAddress: z.string().optional(),
        nextHopType: z
          .enum(["VirtualNetworkGateway", "VnetLocal", "Internet", "VirtualAppliance", "None"])
          .describe("The type of Azure hop the packet should be sent to"),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Route resource");

const listAllSchema = z.object(subscriptionScope).strict();
const listSchema = z.object(resourceGroupScope).strict();
const getTableSchema = z
  .object({ ...routeTableScope, expand: z.string().optional().describe("Expands referenced resources") })
  .strict();
const tableSchema = z.object(routeTableScope).strict();
const updateTagsSchema = z
  .object({ ...routeTableScope, body: tagsObject })
  .strict();
const createTableSchema = z
  .object({ ...routeTableScope, body: routeTableBody })
  .strict();
const listRoutesSchema = z.object(routeTableScope).strict();
const routeSchema = z.object(routeScope).strict();
const createRouteSchema = z.object({ ...routeScope, body: routeBody }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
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
      description: "Gets all route tables in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables",
      operationId: "RouteTables_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<RouteTableListResult> =>
          client.listAllRouteTables(parsed)
        ),
    },
    {
      name: "route_tables_list",
      description: "Gets all route tables in a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables",
      operationId: "RouteTables_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<RouteTableListResult> => client.listRouteTables(parsed)),
    },
    {
      name: "route_tables_delete",
      description: "Deletes the specified route table from DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_Delete",
      inputSchema: tableSchema,
      handler: (input) =>
        run(tableSchema, input, async (parsed): Promise<void> => client.deleteRouteTable(parsed)),
    },
    {
      name: "route_tables_get",
      description: "Gets the specified route table from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_Get",
      inputSchema: getTableSchema,
      handler: (input) =>
        run(getTableSchema, input, async (parsed): Promise<RouteTable> => client.getRouteTable(parsed)),
    },
    {
      name: "route_tables_update_tags",
      description: "Updates a route table tags from PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<RouteTable> =>
          client.updateRouteTableTags(parsed, parsed.body as TagsObject)
        ),
    },
    {
      name: "route_tables_create_or_update",
      description: "Creates or updates a route table in a specified resource group from PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_CreateOrUpdate",
      inputSchema: createTableSchema,
      handler: (input) =>
        run(createTableSchema, input, async (parsed): Promise<RouteTable> =>
          client.createOrUpdateRouteTable(parsed, parsed.body as RouteTable)
        ),
    },
    {
      name: "routes_list",
      description: "Gets all routes in a route table from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes",
      operationId: "Routes_List",
      inputSchema: listRoutesSchema,
      handler: (input) =>
        run(listRoutesSchema, input, async (parsed): Promise<RouteListResult> => client.listRoutes(parsed)),
    },
    {
      name: "routes_delete",
      description: "Deletes the specified route from a route table from DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_Delete",
      inputSchema: routeSchema,
      handler: (input) => run(routeSchema, input, async (parsed): Promise<void> => client.deleteRoute(parsed)),
    },
    {
      name: "routes_get",
      description: "Gets the specified route from a route table from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_Get",
      inputSchema: routeSchema,
      handler: (input) => run(routeSchema, input, async (parsed): Promise<Route> => client.getRoute(parsed)),
    },
    {
      name: "routes_create_or_update",
      description: "Creates or updates a route in the specified route table from PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_CreateOrUpdate",
      inputSchema: createRouteSchema,
      handler: (input) =>
        run(createRouteSchema, input, async (parsed): Promise<Route> =>
          client.createOrUpdateRoute(parsed, parsed.body as Route)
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
