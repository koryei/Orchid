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

/** Semantic MCP server exposing every operation of the Azure RouteTables API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routetable-2016-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id overriding the client default");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const routeTableName = z.string().min(1).describe("The name of the route table");
const routeName = z.string().min(1).describe("The name of the route");

const nextHopType = z
  .enum(["VirtualNetworkGateway", "VnetLocal", "Internet", "VirtualAppliance", "None"])
  .describe("The type of Azure hop the packet should be sent to");

const routePropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("The destination CIDR to which the route applies"),
    nextHopIpAddress: z.string().optional().describe("The IP address packets should be forwarded to"),
    nextHopType,
    provisioningState: z.string().optional(),
  })
  .strict();

const routeSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: routePropertiesSchema.optional(),
  })
  .strict();

const routeTablePropertiesSchema = z
  .object({
    provisioningState: z.string().optional(),
    routes: z.array(routeSchema).optional(),
    subnets: z.array(z.object({ id: z.string().optional(), name: z.string().optional() }).strict()).optional(),
  })
  .strict();

const routeTableSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: routeTablePropertiesSchema.optional(),
  })
  .strict();

const listAllSchema = z.object({ subscriptionId }).strict();

const listSchema = z.object({ resourceGroupName, subscriptionId }).strict();

const getRouteTableSchema = z
  .object({
    resourceGroupName,
    routeTableName,
    expand: z.string().optional().describe("Expands referenced resources"),
    subscriptionId,
  })
  .strict();

const putRouteTableSchema = z
  .object({ resourceGroupName, routeTableName, body: routeTableSchema, subscriptionId })
  .strict();

const deleteRouteTableSchema = z.object({ resourceGroupName, routeTableName, subscriptionId }).strict();

const listRoutesSchema = z.object({ resourceGroupName, routeTableName, subscriptionId }).strict();

const getRouteSchema = z.object({ resourceGroupName, routeTableName, routeName, subscriptionId }).strict();

const putRouteSchema = z
  .object({ resourceGroupName, routeTableName, routeName, body: routeSchema, subscriptionId })
  .strict();

const deleteRouteSchema = z.object({ resourceGroupName, routeTableName, routeName, subscriptionId }).strict();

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

const ROUTE_TABLES = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables";
const ROUTES = `${ROUTE_TABLES}/{routeTableName}/routes`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "route_tables_list_all",
      description: "Gets all route tables in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables",
      operationId: "RouteTables_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<RouteTableListResult> =>
          client.listAllRouteTables(parsed.subscriptionId)
        ),
    },
    {
      name: "route_tables_list",
      description: "Gets all route tables in a resource group.",
      method: "GET",
      path: ROUTE_TABLES,
      operationId: "RouteTables_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<RouteTableListResult> =>
          client.listRouteTables(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "route_tables_delete",
      description: "Deletes the specified route table.",
      method: "DELETE",
      path: `${ROUTE_TABLES}/{routeTableName}`,
      operationId: "RouteTables_Delete",
      inputSchema: deleteRouteTableSchema,
      handler: (input) =>
        run(deleteRouteTableSchema, input, async (parsed): Promise<null> => {
          await client.deleteRouteTable(parsed.resourceGroupName, parsed.routeTableName, parsed.subscriptionId);
          return null;
        }),
    },
    {
      name: "route_tables_get",
      description: "Gets the specified route table.",
      method: "GET",
      path: `${ROUTE_TABLES}/{routeTableName}`,
      operationId: "RouteTables_Get",
      inputSchema: getRouteTableSchema,
      handler: (input) =>
        run(getRouteTableSchema, input, async (parsed): Promise<RouteTable> =>
          client.getRouteTable(
            parsed.resourceGroupName,
            parsed.routeTableName,
            parsed.expand,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "route_tables_create_or_update",
      description: "Create or updates a route table in a specified resource group.",
      method: "PUT",
      path: `${ROUTE_TABLES}/{routeTableName}`,
      operationId: "RouteTables_CreateOrUpdate",
      inputSchema: putRouteTableSchema,
      handler: (input) =>
        run(putRouteTableSchema, input, async (parsed): Promise<RouteTable> =>
          client.createOrUpdateRouteTable(
            parsed.resourceGroupName,
            parsed.routeTableName,
            parsed.body as RouteTable,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "routes_list",
      description: "Gets all routes in a route table.",
      method: "GET",
      path: ROUTES,
      operationId: "Routes_List",
      inputSchema: listRoutesSchema,
      handler: (input) =>
        run(listRoutesSchema, input, async (parsed): Promise<RouteListResult> =>
          client.listRoutes(parsed.resourceGroupName, parsed.routeTableName, parsed.subscriptionId)
        ),
    },
    {
      name: "routes_delete",
      description: "Deletes the specified route from a route table.",
      method: "DELETE",
      path: `${ROUTES}/{routeName}`,
      operationId: "Routes_Delete",
      inputSchema: deleteRouteSchema,
      handler: (input) =>
        run(deleteRouteSchema, input, async (parsed): Promise<null> => {
          await client.deleteRoute(
            parsed.resourceGroupName,
            parsed.routeTableName,
            parsed.routeName,
            parsed.subscriptionId
          );
          return null;
        }),
    },
    {
      name: "routes_get",
      description: "Gets the specified route from a route table.",
      method: "GET",
      path: `${ROUTES}/{routeName}`,
      operationId: "Routes_Get",
      inputSchema: getRouteSchema,
      handler: (input) =>
        run(getRouteSchema, input, async (parsed): Promise<Route> =>
          client.getRoute(
            parsed.resourceGroupName,
            parsed.routeTableName,
            parsed.routeName,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "routes_create_or_update",
      description: "Creates or updates a route in the specified route table.",
      method: "PUT",
      path: `${ROUTES}/{routeName}`,
      operationId: "Routes_CreateOrUpdate",
      inputSchema: putRouteSchema,
      handler: (input) =>
        run(putRouteSchema, input, async (parsed): Promise<Route> =>
          client.createOrUpdateRoute(
            parsed.resourceGroupName,
            parsed.routeTableName,
            parsed.routeName,
            parsed.body as Route,
            parsed.subscriptionId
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
