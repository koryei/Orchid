import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CallOptions,
  type ClientOptions,
  type Route,
  type RouteNextHopType,
  type RouteTable,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-routetable-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const nextHopTypeSchema = z
  .enum(["VirtualNetworkGateway", "VnetLocal", "Internet", "VirtualAppliance", "None"])
  .describe("The type of Azure hop the packet should be sent to");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags as a flat string map, e.g. { env: 'prod' }");

const subscriptionField = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; overrides the client default");
const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("ARM api-version; defaults to 2019-04-01");
const expandField = z
  .string()
  .min(1)
  .optional()
  .describe("Expands referenced resources");

const routePropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("Destination CIDR the route applies to"),
    nextHopIpAddress: z.string().optional().describe("Next hop IP for VirtualAppliance routes"),
    nextHopType: nextHopTypeSchema,
    provisioningState: z.string().optional(),
  })
  .strict();

const routeBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: routePropertiesSchema.optional(),
  })
  .strict()
  .describe("Route resource payload");

const routeTableBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: tagsSchema.optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        disableBgpRoutePropagation: z
          .boolean()
          .optional()
          .describe("True disables routes learned by BGP on the route table"),
        provisioningState: z.string().optional(),
        routes: z.array(routeBodySchema).optional().describe("Routes contained in the route table"),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Route table resource payload");

const subscriptionOnly = z.object({ subscriptionId: subscriptionField, apiVersion: apiVersionField }).strict();
const subscriptionList = z
  .object({ subscriptionId: subscriptionField, apiVersion: apiVersionField, expand: expandField })
  .strict();
const resourceGroupPath = z
  .object({
    subscriptionId: subscriptionField,
    apiVersion: apiVersionField,
    resourceGroupName: z.string().min(1).describe("Resource group name"),
  })
  .strict();
const resourceGroupList = z
  .object({
    subscriptionId: subscriptionField,
    apiVersion: apiVersionField,
    resourceGroupName: z.string().min(1).describe("Resource group name"),
    expand: expandField,
  })
  .strict();
const routeTablePath = z
  .object({
    subscriptionId: subscriptionField,
    apiVersion: apiVersionField,
    resourceGroupName: z.string().min(1).describe("Resource group name"),
    routeTableName: z.string().min(1).describe("Route table name"),
  })
  .strict();
const routeTableGet = routeTablePath.extend({ expand: expandField }).strict();
const routeTablePut = routeTablePath
  .extend({ body: routeTableBodySchema })
  .strict();
const routeTablePatch = routeTablePath
  .extend({ tags: tagsSchema })
  .strict();
const routePath = routeTablePath
  .extend({ routeName: z.string().min(1).describe("Route name") })
  .strict();
const routePut = routePath.extend({ body: routeBodySchema }).strict();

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

function callOptions(parsed: { subscriptionId?: string; apiVersion?: string }): CallOptions {
  return { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "route_tables_list_all",
      description:
        "Gets all route tables in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables",
      operationId: "RouteTables_ListAll",
      inputSchema: subscriptionList,
      handler: (input) =>
        run(subscriptionList, input, (parsed) =>
          client.listAllRouteTables({ ...callOptions(parsed), expand: parsed.expand })
        ),
    },
    {
      name: "route_tables_list",
      description:
        "Gets all route tables in a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables",
      operationId: "RouteTables_List",
      inputSchema: resourceGroupList,
      handler: (input) =>
        run(resourceGroupList, input, (parsed) =>
          client.listRouteTables(parsed.resourceGroupName, {
            ...callOptions(parsed),
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "route_tables_get",
      description:
        "Gets the specified route table from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_Get",
      inputSchema: routeTableGet,
      handler: (input) =>
        run(routeTableGet, input, (parsed) =>
          client.getRouteTable(parsed.resourceGroupName, parsed.routeTableName, {
            ...callOptions(parsed),
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "route_tables_create_or_update",
      description:
        "Create or updates a route table in a specified resource group via PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_CreateOrUpdate",
      inputSchema: routeTablePut,
      handler: (input) =>
        run(routeTablePut, input, (parsed) =>
          client.createOrUpdateRouteTable(
            parsed.resourceGroupName,
            parsed.routeTableName,
            parsed.body as RouteTable,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "route_tables_update_tags",
      description:
        "Updates a route table tags via PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_UpdateTags",
      inputSchema: routeTablePatch,
      handler: (input) =>
        run(routeTablePatch, input, (parsed) =>
          client.updateRouteTableTags(parsed.resourceGroupName, parsed.routeTableName, parsed.tags, callOptions(parsed))
        ),
    },
    {
      name: "route_tables_delete",
      description:
        "Deletes the specified route table via DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_Delete",
      inputSchema: routeTablePath,
      handler: (input) =>
        run(routeTablePath, input, async (parsed) => {
          await client.deleteRouteTable(parsed.resourceGroupName, parsed.routeTableName, callOptions(parsed));
          return { status: "deleted", routeTableName: parsed.routeTableName };
        }),
    },
    {
      name: "routes_list",
      description:
        "Gets all routes in a route table from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes",
      operationId: "Routes_List",
      inputSchema: routeTablePath,
      handler: (input) =>
        run(routeTablePath, input, (parsed) =>
          client.listRoutes(parsed.resourceGroupName, parsed.routeTableName, callOptions(parsed))
        ),
    },
    {
      name: "routes_get",
      description:
        "Gets the specified route from a route table from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_Get",
      inputSchema: routePath,
      handler: (input) =>
        run(routePath, input, (parsed) =>
          client.getRoute(parsed.resourceGroupName, parsed.routeTableName, parsed.routeName, callOptions(parsed))
        ),
    },
    {
      name: "routes_create_or_update",
      description:
        "Creates or updates a route in the specified route table via PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_CreateOrUpdate",
      inputSchema: routePut,
      handler: (input) =>
        run(routePut, input, (parsed) =>
          client.createOrUpdateRoute(
            parsed.resourceGroupName,
            parsed.routeTableName,
            parsed.routeName,
            parsed.body as Route,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "routes_delete",
      description:
        "Deletes the specified route from a route table via DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_Delete",
      inputSchema: routePath,
      handler: (input) =>
        run(routePath, input, async (parsed) => {
          await client.deleteRoute(
            parsed.resourceGroupName,
            parsed.routeTableName,
            parsed.routeName,
            callOptions(parsed)
          );
          return { status: "deleted", routeName: parsed.routeName };
        }),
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

export type { ClientOptions, Route, RouteNextHopType, RouteTable };
