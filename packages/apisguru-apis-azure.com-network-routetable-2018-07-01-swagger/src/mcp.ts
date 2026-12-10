import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Route, type RouteTable } from "./client";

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

/** Semantic MCP server exposing every operation of the RouteTable API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routetable-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const routeTableName = z.string().min(1).describe("The name of the route table.");
const routeName = z.string().min(1).describe("The name of the route.");

const routePropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("The destination CIDR to which the route applies."),
    nextHopType: z
      .enum(["VirtualNetworkGateway", "VnetLocal", "Internet", "VirtualAppliance", "None"])
      .describe("The type of Azure hop the packet should be sent to."),
    nextHopIpAddress: z
      .string()
      .optional()
      .describe("The IP address packets should be forwarded to (VirtualAppliance next hop only)."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
  })
  .strict();

const routeBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the resource."),
    etag: z.string().optional().describe("A unique read-only string for the resource."),
    properties: routePropertiesSchema.optional().describe("Route resource properties."),
  })
  .strict()
  .describe("Route resource payload.");

const routeTableBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    etag: z.string().optional().describe("A unique read-only string for the resource."),
    properties: z
      .object({
        disableBgpRoutePropagation: z
          .boolean()
          .optional()
          .describe("Whether to disable the routes learned by BGP on that route table."),
        provisioningState: z.string().optional().describe("The provisioning state of the resource."),
        routes: z.array(routeBodySchema).optional().describe("Collection of routes contained within the table."),
      })
      .strict()
      .optional()
      .describe("Route table properties."),
  })
  .strict()
  .describe("Route table resource payload.");

const tagsBodySchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict()
  .describe("Tags object for patch operations.");

const listAllSchema = z.object({ subscriptionId }).strict();
const listSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const tableRefSchema = z.object({ subscriptionId, resourceGroupName, routeTableName }).strict();
const getTableSchema = z
  .object({ subscriptionId, resourceGroupName, routeTableName, expand: z.string().optional() })
  .strict();
const putTableSchema = z
  .object({ subscriptionId, resourceGroupName, routeTableName, body: routeTableBodySchema })
  .strict();
const patchTableSchema = z
  .object({ subscriptionId, resourceGroupName, routeTableName, body: tagsBodySchema })
  .strict();
const routeRefSchema = z
  .object({ subscriptionId, resourceGroupName, routeTableName, routeName })
  .strict();
const putRouteSchema = z
  .object({ subscriptionId, resourceGroupName, routeTableName, routeName, body: routeBodySchema })
  .strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "route_tables_list_all",
      description: "Gets all route tables in a subscription (GET, RouteTables_ListAll).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables",
      operationId: "RouteTables_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, (parsed) => client.listAllRouteTables(parsed.subscriptionId)),
    },
    {
      name: "route_tables_list",
      description: "Gets all route tables in a resource group (GET, RouteTables_List).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables",
      operationId: "RouteTables_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed) =>
          client.listRouteTables(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "route_tables_delete",
      description: "Deletes the specified route table (DELETE, RouteTables_Delete).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_Delete",
      inputSchema: tableRefSchema,
      handler: (input) =>
        run(tableRefSchema, input, async (parsed) => {
          await client.deleteRouteTable(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.routeTableName
          );
          return { deleted: parsed.routeTableName };
        }),
    },
    {
      name: "route_tables_get",
      description: "Gets the specified route table (GET, RouteTables_Get).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_Get",
      inputSchema: getTableSchema,
      handler: (input) =>
        run(getTableSchema, input, (parsed): Promise<RouteTable> =>
          client.getRouteTable(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.routeTableName,
            { expand: parsed.expand }
          )
        ),
    },
    {
      name: "route_tables_update_tags",
      description: "Updates route table tags (PATCH, RouteTables_UpdateTags).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_UpdateTags",
      inputSchema: patchTableSchema,
      handler: (input) =>
        run(patchTableSchema, input, (parsed): Promise<RouteTable> =>
          client.updateRouteTableTags(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.routeTableName,
            parsed.body
          )
        ),
    },
    {
      name: "route_tables_create_or_update",
      description: "Creates or updates a route table in a resource group (PUT, RouteTables_CreateOrUpdate).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_CreateOrUpdate",
      inputSchema: putTableSchema,
      handler: (input) =>
        run(putTableSchema, input, (parsed): Promise<RouteTable> =>
          client.createOrUpdateRouteTable(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.routeTableName,
            parsed.body
          )
        ),
    },
    {
      name: "routes_list",
      description: "Gets all routes in a route table (GET, Routes_List).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes",
      operationId: "Routes_List",
      inputSchema: tableRefSchema,
      handler: (input) =>
        run(tableRefSchema, input, (parsed) =>
          client.listRoutes(parsed.subscriptionId, parsed.resourceGroupName, parsed.routeTableName)
        ),
    },
    {
      name: "routes_delete",
      description: "Deletes the specified route from a route table (DELETE, Routes_Delete).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_Delete",
      inputSchema: routeRefSchema,
      handler: (input) =>
        run(routeRefSchema, input, async (parsed) => {
          await client.deleteRoute(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.routeTableName,
            parsed.routeName
          );
          return { deleted: parsed.routeName };
        }),
    },
    {
      name: "routes_get",
      description: "Gets the specified route from a route table (GET, Routes_Get).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_Get",
      inputSchema: routeRefSchema,
      handler: (input) =>
        run(routeRefSchema, input, (parsed): Promise<Route> =>
          client.getRoute(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.routeTableName,
            parsed.routeName
          )
        ),
    },
    {
      name: "routes_create_or_update",
      description: "Creates or updates a route in a route table (PUT, Routes_CreateOrUpdate).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_CreateOrUpdate",
      inputSchema: putRouteSchema,
      handler: (input) =>
        run(putRouteSchema, input, (parsed): Promise<Route> =>
          client.createOrUpdateRoute(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.routeTableName,
            parsed.routeName,
            parsed.body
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
