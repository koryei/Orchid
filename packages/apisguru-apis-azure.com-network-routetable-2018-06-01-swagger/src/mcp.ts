import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Route,
  type RouteListResult,
  type RouteNextHopType,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Summary entry returned by {@link McpServer.listTools}. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Azure RouteTable API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routetable-2018-06-01-swagger";
const SERVER_VERSION = "2018-06-01";

const ROUTE_TABLES_SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables";
const ROUTE_TABLES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables";
const ROUTE_TABLE = `${ROUTE_TABLES}/{routeTableName}`;
const ROUTES = `${ROUTE_TABLE}/routes`;
const ROUTE = `${ROUTES}/{routeName}`;

const subscriptionId = z.string().min(1).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("Name of the Azure resource group");
const routeTableName = z.string().min(1).describe("Name of the route table");
const routeName = z.string().min(1).describe("Name of the route inside the route table");

const NEXT_HOP_TYPES: readonly [RouteNextHopType, ...RouteNextHopType[]] = [
  "VirtualNetworkGateway",
  "VnetLocal",
  "Internet",
  "VirtualAppliance",
  "None",
];

const routePropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("The destination CIDR to which the route applies"),
    nextHopType: z.enum(NEXT_HOP_TYPES).describe("The type of Azure hop the packet should be sent to"),
    nextHopIpAddress: z.string().optional().describe("IP address packets should be forwarded to"),
    provisioningState: z.string().optional().describe("Provisioning state of the resource"),
  })
  .strict();

const resourceIdentityShape = {
  id: z.string().optional().describe("Resource ID"),
  name: z.string().optional().describe("Resource name"),
  type: z.string().optional().describe("Resource type"),
  location: z.string().optional().describe("Resource location"),
  tags: z.record(z.string()).optional().describe("Resource tags"),
  etag: z.string().optional().describe("Unique read-only string changed on update"),
};

const routeSchema = z
  .object({
    ...resourceIdentityShape,
    properties: routePropertiesSchema.optional(),
  })
  .strict();

const subnetReferenceSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
  })
  .strict();

const routeTablePropertiesSchema = z
  .object({
    routes: z.array(routeSchema).optional().describe("Collection of routes contained within the route table"),
    subnets: z.array(subnetReferenceSchema).optional().describe("References to subnets using the route table"),
    disableBgpRoutePropagation: z
      .boolean()
      .optional()
      .describe("Whether routes learned by BGP are disabled on the route table"),
    provisioningState: z.string().optional().describe("Provisioning state of the resource"),
  })
  .strict();

const routeTableSchema = z
  .object({
    ...resourceIdentityShape,
    properties: routeTablePropertiesSchema.optional(),
  })
  .strict();

const listAllSchema = z.object({ subscriptionId }).strict();

const collectionParamsSchema = z.object({ subscriptionId, resourceGroupName }).strict();

const tableParamsSchema = z.object({ subscriptionId, resourceGroupName, routeTableName }).strict();

const routeParamsSchema = tableParamsSchema.extend({ routeName }).strict();

const getTableSchema = tableParamsSchema
  .extend({ expand: z.string().optional().describe("Expands referenced resources") })
  .strict();

const updateTagsSchema = tableParamsSchema
  .extend({ tags: z.record(z.string()).describe("Tags to merge onto the route table") })
  .strict();

const createTableSchema = tableParamsSchema
  .extend({ body: routeTableSchema.describe("Route table to create or replace") })
  .strict();

const createRouteSchema = routeParamsSchema
  .extend({ body: routeSchema.describe("Route to create or replace") })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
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
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(detail));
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
      description: "Gets all route tables in a subscription (RouteTables_ListAll).",
      method: "GET",
      path: ROUTE_TABLES_SUB,
      operationId: "RouteTables_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, (parsed): Promise<RouteTableListResult> =>
          client.routeTablesListAll({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "route_tables_list",
      description: "Gets all route tables in a resource group (RouteTables_List).",
      method: "GET",
      path: ROUTE_TABLES,
      operationId: "RouteTables_List",
      inputSchema: collectionParamsSchema,
      handler: (input) =>
        run(collectionParamsSchema, input, (parsed): Promise<RouteTableListResult> =>
          client.routeTablesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
          })
        ),
    },
    {
      name: "route_tables_delete",
      description: "Deletes the specified route table (RouteTables_Delete).",
      method: "DELETE",
      path: ROUTE_TABLE,
      operationId: "RouteTables_Delete",
      inputSchema: tableParamsSchema,
      handler: (input) =>
        run(tableParamsSchema, input, (parsed): Promise<void> =>
          client.routeTablesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeTableName: parsed.routeTableName,
          })
        ),
    },
    {
      name: "route_tables_get",
      description: "Gets the specified route table (RouteTables_Get).",
      method: "GET",
      path: ROUTE_TABLE,
      operationId: "RouteTables_Get",
      inputSchema: getTableSchema,
      handler: (input) =>
        run(getTableSchema, input, (parsed): Promise<RouteTable> =>
          client.routeTablesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeTableName: parsed.routeTableName,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "route_tables_update_tags",
      description: "Updates the tags of a route table (RouteTables_UpdateTags).",
      method: "PATCH",
      path: ROUTE_TABLE,
      operationId: "RouteTables_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, (parsed): Promise<RouteTable> => {
          const body: TagsObject = { tags: parsed.tags };
          return client.routeTablesUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeTableName: parsed.routeTableName,
            body,
          });
        }),
    },
    {
      name: "route_tables_create_or_update",
      description: "Creates or updates a route table in a resource group (RouteTables_CreateOrUpdate).",
      method: "PUT",
      path: ROUTE_TABLE,
      operationId: "RouteTables_CreateOrUpdate",
      inputSchema: createTableSchema,
      handler: (input) =>
        run(createTableSchema, input, (parsed): Promise<RouteTable> =>
          client.routeTablesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeTableName: parsed.routeTableName,
            body: parsed.body,
          })
        ),
    },
    {
      name: "routes_list",
      description: "Gets all routes in a route table (Routes_List).",
      method: "GET",
      path: ROUTES,
      operationId: "Routes_List",
      inputSchema: tableParamsSchema,
      handler: (input) =>
        run(tableParamsSchema, input, (parsed): Promise<RouteListResult> =>
          client.routesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeTableName: parsed.routeTableName,
          })
        ),
    },
    {
      name: "routes_delete",
      description: "Deletes the specified route from a route table (Routes_Delete).",
      method: "DELETE",
      path: ROUTE,
      operationId: "Routes_Delete",
      inputSchema: routeParamsSchema,
      handler: (input) =>
        run(routeParamsSchema, input, (parsed): Promise<void> =>
          client.routesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeTableName: parsed.routeTableName,
            routeName: parsed.routeName,
          })
        ),
    },
    {
      name: "routes_get",
      description: "Gets the specified route from a route table (Routes_Get).",
      method: "GET",
      path: ROUTE,
      operationId: "Routes_Get",
      inputSchema: routeParamsSchema,
      handler: (input) =>
        run(routeParamsSchema, input, (parsed): Promise<Route> =>
          client.routesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeTableName: parsed.routeTableName,
            routeName: parsed.routeName,
          })
        ),
    },
    {
      name: "routes_create_or_update",
      description: "Creates or updates a route in the specified route table (Routes_CreateOrUpdate).",
      method: "PUT",
      path: ROUTE,
      operationId: "Routes_CreateOrUpdate",
      inputSchema: createRouteSchema,
      handler: (input) =>
        run(createRouteSchema, input, (parsed): Promise<Route> =>
          client.routesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeTableName: parsed.routeTableName,
            routeName: parsed.routeName,
            body: parsed.body,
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
