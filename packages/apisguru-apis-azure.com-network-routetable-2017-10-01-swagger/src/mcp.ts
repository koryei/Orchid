import { z } from "zod";
import {
  ApiError,
  RouteTableClient,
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

/** Semantic MCP server exposing every operation of the route table API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routetable-2017-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const routeTableNameSchema = z.string().min(1).describe("The name of the route table.");
const routeNameSchema = z.string().min(1).describe("The name of the route.");

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const subResourceSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
  })
  .strict();

const routeNextHopTypeSchema = z
  .enum(["VirtualNetworkGateway", "VnetLocal", "Internet", "VirtualAppliance", "None"])
  .describe("The type of Azure hop the packet should be sent to.");

const routePropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("The destination CIDR to which the route applies."),
    nextHopIpAddress: z
      .string()
      .optional()
      .describe("The IP address packets should be forwarded to (VirtualAppliance next hop only)."),
    nextHopType: routeNextHopTypeSchema,
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
  })
  .strict();

const routeSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    etag: z.string().optional().describe("A unique read-only string that changes on update."),
    name: z.string().optional().describe("The name of the resource."),
    properties: routePropertiesSchema.optional().describe("Route resource properties."),
  })
  .strict();

const routeTablePropertiesSchema = z
  .object({
    disableBgpRoutePropagation: z
      .boolean()
      .optional()
      .describe("Whether to disable the routes learned by BGP on that route table."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    routes: z.array(routeSchema).optional().describe("Collection of routes in the route table."),
    subnets: z.array(subResourceSchema).optional().describe("A collection of references to subnets."),
  })
  .strict();

const routeTableSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string that changes on update."),
    properties: routeTablePropertiesSchema.optional().describe("Route table resource properties."),
  })
  .strict();

const tagsObjectSchema = z
  .object({
    tags: tagsSchema.optional(),
  })
  .strict();

const listAllRouteTablesSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listRouteTablesSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const getRouteTableSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
    expand: z.string().optional().describe("Expands referenced resources."),
  })
  .strict();

const routeTableKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
  })
  .strict();

const createRouteTableSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
    body: routeTableSchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
    body: tagsObjectSchema.describe("Parameters supplied to update route table tags."),
  })
  .strict();

const routeKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
    routeName: routeNameSchema,
  })
  .strict();

const createRouteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
    routeName: routeNameSchema,
    body: routeSchema.describe("Parameters supplied to the create or update route operation."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RouteTableClient): readonly McpTool[] {
  return [
    {
      name: "route_tables_list_all",
      description: "Gets all route tables in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables",
      operationId: "RouteTables_ListAll",
      inputSchema: listAllRouteTablesSchema,
      handler: (input) =>
        run(
          listAllRouteTablesSchema,
          input,
          async (parsed): Promise<RouteTableListResult> => client.listAllRouteTables(parsed.subscriptionId)
        ),
    },
    {
      name: "route_tables_list",
      description: "Gets all route tables in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables",
      operationId: "RouteTables_List",
      inputSchema: listRouteTablesSchema,
      handler: (input) =>
        run(
          listRouteTablesSchema,
          input,
          async (parsed): Promise<RouteTableListResult> =>
            client.listRouteTables(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "route_tables_delete",
      description: "Deletes the specified route table.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_Delete",
      inputSchema: routeTableKeySchema,
      handler: (input) =>
        run(routeTableKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteRouteTable(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.routeTableName
          );
          return null;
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
        run(
          getRouteTableSchema,
          input,
          async (parsed): Promise<RouteTable> =>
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
      description: "Updates a route table tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<RouteTable> =>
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
      description: "Create or updates a route table in a specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_CreateOrUpdate",
      inputSchema: createRouteTableSchema,
      handler: (input) =>
        run(
          createRouteTableSchema,
          input,
          async (parsed): Promise<RouteTable> =>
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
      description: "Gets all routes in a route table.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes",
      operationId: "Routes_List",
      inputSchema: routeTableKeySchema,
      handler: (input) =>
        run(
          routeTableKeySchema,
          input,
          async (parsed): Promise<RouteListResult> =>
            client.listRoutes(parsed.subscriptionId, parsed.resourceGroupName, parsed.routeTableName)
        ),
    },
    {
      name: "routes_delete",
      description: "Deletes the specified route from a route table.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_Delete",
      inputSchema: routeKeySchema,
      handler: (input) =>
        run(routeKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteRoute(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.routeTableName,
            parsed.routeName
          );
          return null;
        }),
    },
    {
      name: "routes_get",
      description: "Gets the specified route from a route table.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_Get",
      inputSchema: routeKeySchema,
      handler: (input) =>
        run(
          routeKeySchema,
          input,
          async (parsed): Promise<Route> =>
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
      description: "Creates or updates a route in the specified route table.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_CreateOrUpdate",
      inputSchema: createRouteSchema,
      handler: (input) =>
        run(
          createRouteSchema,
          input,
          async (parsed): Promise<Route> =>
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
export function createMcpServer(client: RouteTableClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RouteTableClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RouteTableClient());
