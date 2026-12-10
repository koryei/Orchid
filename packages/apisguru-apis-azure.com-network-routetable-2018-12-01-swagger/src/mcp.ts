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

/** Semantic MCP server exposing every operation of the RouteTables API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routetable-2018-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("Resource group name");
const routeTableName = z.string().min(1).describe("Route table name");
const routeName = z.string().min(1).describe("Route name");

const tags = z.record(z.string()).describe("Resource tags");

const routeProperties = z
  .object({
    addressPrefix: z.string().optional().describe("Destination CIDR the route applies to"),
    nextHopIpAddress: z.string().optional().describe("Next hop IP address"),
    nextHopType: z
      .enum(["VirtualNetworkGateway", "VnetLocal", "Internet", "VirtualAppliance", "None"])
      .optional()
      .describe("Azure hop type"),
    provisioningState: z.string().optional().describe("Provisioning state"),
  })
  .strict();

const routeBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: routeProperties.optional(),
  })
  .strict()
  .describe("Route resource payload");

const routeTableBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: tags.optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        disableBgpRoutePropagation: z.boolean().optional(),
        provisioningState: z.string().optional(),
        routes: z.array(routeBody).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Route table resource payload");

const subscriptionScope = { subscriptionId };
const resourceGroupScope = { subscriptionId, resourceGroupName };
const routeTableScope = { subscriptionId, resourceGroupName, routeTableName };
const routeScope = { subscriptionId, resourceGroupName, routeTableName, routeName };

const listAllSchema = z.object(subscriptionScope).strict();
const listSchema = z.object(resourceGroupScope).strict();
const getRouteTableSchema = z
  .object({ ...routeTableScope, $expand: z.string().optional().describe("Expands referenced resources") })
  .strict();
const createRouteTableSchema = z.object({ ...routeTableScope, body: routeTableBody }).strict();
const updateTagsSchema = z
  .object({ ...routeTableScope, body: z.object({ tags: tags.optional() }).strict() })
  .strict();
const deleteRouteTableSchema = z.object(routeTableScope).strict();
const listRoutesSchema = z.object(routeTableScope).strict();
const getRouteSchema = z.object(routeScope).strict();
const createRouteSchema = z.object({ ...routeScope, body: routeBody }).strict();
const deleteRouteSchema = z.object(routeScope).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204: No content" }] };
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
      description:
        "Gets all route tables in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables).",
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
      description: "Gets all route tables in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables",
      operationId: "RouteTables_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<RouteTableListResult> =>
          client.listRouteTables(parsed)
        ),
    },
    {
      name: "route_tables_delete",
      description: "Deletes the specified route table.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_Delete",
      inputSchema: deleteRouteTableSchema,
      handler: (input) =>
        run(deleteRouteTableSchema, input, async (parsed): Promise<void> => {
          await client.deleteRouteTable(parsed);
        }),
    },
    {
      name: "route_tables_get",
      description: "Gets the specified route table.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_Get",
      inputSchema: getRouteTableSchema,
      handler: (input) =>
        run(getRouteTableSchema, input, async (parsed): Promise<RouteTable> => client.getRouteTable(parsed)),
    },
    {
      name: "route_tables_update_tags",
      description: "Updates a route table tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<RouteTable> =>
          client.updateRouteTableTags(parsed)
        ),
    },
    {
      name: "route_tables_create_or_update",
      description: "Creates or updates a route table in a specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_CreateOrUpdate",
      inputSchema: createRouteTableSchema,
      handler: (input) =>
        run(createRouteTableSchema, input, async (parsed): Promise<RouteTable> =>
          client.createOrUpdateRouteTable(parsed)
        ),
    },
    {
      name: "routes_list",
      description: "Gets all routes in a route table.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes",
      operationId: "Routes_List",
      inputSchema: listRoutesSchema,
      handler: (input) =>
        run(listRoutesSchema, input, async (parsed): Promise<RouteListResult> => client.listRoutes(parsed)),
    },
    {
      name: "routes_delete",
      description: "Deletes the specified route from a route table.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_Delete",
      inputSchema: deleteRouteSchema,
      handler: (input) =>
        run(deleteRouteSchema, input, async (parsed): Promise<void> => {
          await client.deleteRoute(parsed);
        }),
    },
    {
      name: "routes_get",
      description: "Gets the specified route from a route table.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_Get",
      inputSchema: getRouteSchema,
      handler: (input) =>
        run(getRouteSchema, input, async (parsed): Promise<Route> => client.getRoute(parsed)),
    },
    {
      name: "routes_create_or_update",
      description: "Creates or updates a route in the specified route table.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_CreateOrUpdate",
      inputSchema: createRouteSchema,
      handler: (input) =>
        run(createRouteSchema, input, async (parsed): Promise<Route> =>
          client.createOrUpdateRoute(parsed)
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
