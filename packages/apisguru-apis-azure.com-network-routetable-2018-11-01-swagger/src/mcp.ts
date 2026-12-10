import { z } from "zod";
import {
  ApiError,
  RouteTableClient,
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

/** Semantic MCP server exposing every operation of the Azure Route Tables API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routetable-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const routeTableNameSchema = z.string().min(1).describe("The name of the route table.");
const routeNameSchema = z.string().min(1).describe("The name of the route.");

const nextHopTypeSchema = z
  .enum(["VirtualNetworkGateway", "VnetLocal", "Internet", "VirtualAppliance", "None"])
  .describe("The type of Azure hop the packet should be sent to.");

const routePropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("The destination CIDR to which the route applies."),
    nextHopIpAddress: z
      .string()
      .optional()
      .describe("The IP address packets should be forwarded to."),
    nextHopType: nextHopTypeSchema,
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
  })
  .strict();

const routeSchema: z.ZodType<Route> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    etag: z.string().optional().describe("A unique read-only string for the resource."),
    name: z.string().optional().describe("The name of the resource."),
    properties: routePropertiesSchema.optional().describe("Route resource properties."),
  })
  .strict();

const routeTablePropertiesSchema = z
  .object({
    disableBgpRoutePropagation: z
      .boolean()
      .optional()
      .describe("Whether routes learned by BGP are disabled on that route table."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    routes: z.array(routeSchema).optional().describe("Collection of routes in a route table."),
  })
  .strict();

const routeTableSchema: z.ZodType<RouteTable> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string for the resource."),
    properties: routeTablePropertiesSchema.optional().describe("Route table properties."),
  })
  .strict();

const tagsObjectSchema: z.ZodType<TagsObject> = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const routeTableKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
  })
  .strict();

const routeTableGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
    expand: z.string().optional().describe("Expands referenced resources."),
  })
  .strict();

const routeTableBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
    body: routeTableSchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();

const routeTableTagsSchema = z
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

const routeBodySchema = z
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
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<RouteTableListResult> =>
            client.routeTablesListAll(parsed.subscriptionId)
        ),
    },
    {
      name: "route_tables_list",
      description: "Gets all route tables in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables",
      operationId: "RouteTables_List",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<RouteTableListResult> =>
            client.routeTablesList(parsed.subscriptionId, parsed.resourceGroupName)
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
          await client.routeTablesDelete(parsed);
          return null;
        }),
    },
    {
      name: "route_tables_get",
      description: "Gets the specified route table.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_Get",
      inputSchema: routeTableGetSchema,
      handler: (input) =>
        run(
          routeTableGetSchema,
          input,
          async (parsed): Promise<RouteTable> => client.routeTablesGet(parsed, parsed.expand)
        ),
    },
    {
      name: "route_tables_update_tags",
      description: "Updates a route table tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_UpdateTags",
      inputSchema: routeTableTagsSchema,
      handler: (input) =>
        run(
          routeTableTagsSchema,
          input,
          async (parsed): Promise<RouteTable> => client.routeTablesUpdateTags(parsed, parsed.body)
        ),
    },
    {
      name: "route_tables_create_or_update",
      description: "Create or updates a route table in a specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_CreateOrUpdate",
      inputSchema: routeTableBodySchema,
      handler: (input) =>
        run(
          routeTableBodySchema,
          input,
          async (parsed): Promise<RouteTable> => client.routeTablesCreateOrUpdate(parsed, parsed.body)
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
          async (parsed): Promise<RouteListResult> => client.routesList(parsed)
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
          await client.routesDelete(parsed);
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
        run(routeKeySchema, input, async (parsed): Promise<Route> => client.routesGet(parsed)),
    },
    {
      name: "routes_create_or_update",
      description: "Creates or updates a route in the specified route table.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_CreateOrUpdate",
      inputSchema: routeBodySchema,
      handler: (input) =>
        run(
          routeBodySchema,
          input,
          async (parsed): Promise<Route> => client.routesCreateOrUpdate(parsed, parsed.body)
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
