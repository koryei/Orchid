import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Route,
  type RouteTable,
  type RouteTableListResult,
  type RouteListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-routetable-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const routeTableName = z.string().min(1).describe("The name of the route table.");
const routeName = z.string().min(1).describe("The name of the route.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, defaults to 2019-06-01.");

const routePropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("The destination CIDR to which the route applies."),
    nextHopIpAddress: z
      .string()
      .optional()
      .describe("The IP address packets should be forwarded to (VirtualAppliance next hop only)."),
    nextHopType: z
      .enum(["VirtualNetworkGateway", "VnetLocal", "Internet", "VirtualAppliance", "None"])
      .describe("The type of Azure hop the packet should be sent to."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
  })
  .strict()
  .describe("Properties of a route.");

const routeBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the resource."),
    etag: z.string().optional().describe("A unique read-only string that changes when updated."),
    properties: routePropertiesSchema.optional(),
  })
  .strict()
  .describe("Route resource payload.");

const routeTablePropertiesSchema = z
  .object({
    disableBgpRoutePropagation: z
      .boolean()
      .optional()
      .describe("Gets or sets whether to disable the routes learned by BGP on that route table."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    routes: z
      .array(routeBodySchema)
      .optional()
      .describe("Collection of routes contained within a route table."),
  })
  .strict()
  .describe("Properties of a route table.");

const routeTableBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags as a string-to-string map."),
    etag: z.string().optional().describe("A unique read-only string that changes when updated."),
    properties: routeTablePropertiesSchema.optional(),
  })
  .strict()
  .describe("Route table resource payload.");

const subscriptionSchema = z.object({ subscriptionId, apiVersion }).strict();

const routeTableSchema = z.object({ subscriptionId, resourceGroupName, routeTableName, apiVersion }).strict();

const getRouteTableSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    routeTableName,
    expand: z.string().optional().describe("Expands referenced resources."),
    apiVersion,
  })
  .strict();

const routeSchema = z.object({ subscriptionId, resourceGroupName, routeTableName, routeName, apiVersion }).strict();

const updateTagsSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    routeTableName,
    tags: z.record(z.string()).optional().describe("Resource tags to patch onto the route table."),
    apiVersion,
  })
  .strict();

const createRouteTableSchema = z
  .object({ subscriptionId, resourceGroupName, routeTableName, body: routeTableBodySchema, apiVersion })
  .strict();

const createRouteSchema = z
  .object({ subscriptionId, resourceGroupName, routeTableName, routeName, body: routeBodySchema, apiVersion })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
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
      description: "Gets all route tables in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables",
      operationId: "RouteTables_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<RouteTableListResult> =>
          client.routeTablesListAll(parsed)
        ),
    },
    {
      name: "route_tables_list",
      description: "Gets all route tables in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables",
      operationId: "RouteTables_List",
      inputSchema: routeTableSchema,
      handler: (input) =>
        run(routeTableSchema, input, async (parsed): Promise<RouteTableListResult> =>
          client.routeTablesList(parsed)
        ),
    },
    {
      name: "route_tables_delete",
      description: "Deletes the specified route table.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_Delete",
      inputSchema: routeTableSchema,
      handler: (input) =>
        run(routeTableSchema, input, async (parsed): Promise<void> => {
          await client.routeTablesDelete(parsed);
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
        run(getRouteTableSchema, input, async (parsed): Promise<RouteTable> => client.routeTablesGet(parsed)),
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
          client.routeTablesUpdateTags({ ...parsed, body: { tags: parsed.tags } })
        ),
    },
    {
      name: "route_tables_create_or_update",
      description: "Create or updates a route table in a specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_CreateOrUpdate",
      inputSchema: createRouteTableSchema,
      handler: (input) =>
        run(createRouteTableSchema, input, async (parsed): Promise<RouteTable> =>
          client.routeTablesCreateOrUpdate(parsed)
        ),
    },
    {
      name: "routes_list",
      description: "Gets all routes in a route table.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes",
      operationId: "Routes_List",
      inputSchema: routeTableSchema,
      handler: (input) =>
        run(routeTableSchema, input, async (parsed): Promise<RouteListResult> => client.routesList(parsed)),
    },
    {
      name: "routes_delete",
      description: "Deletes the specified route from a route table.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_Delete",
      inputSchema: routeSchema,
      handler: (input) =>
        run(routeSchema, input, async (parsed): Promise<void> => {
          await client.routesDelete(parsed);
        }),
    },
    {
      name: "routes_get",
      description: "Gets the specified route from a route table.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_Get",
      inputSchema: routeSchema,
      handler: (input) => run(routeSchema, input, async (parsed): Promise<Route> => client.routesGet(parsed)),
    },
    {
      name: "routes_create_or_update",
      description: "Creates or updates a route in the specified route table.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_CreateOrUpdate",
      inputSchema: createRouteSchema,
      handler: (input) =>
        run(createRouteSchema, input, async (parsed): Promise<Route> => client.routesCreateOrUpdate(parsed)),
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
