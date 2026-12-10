import { z } from "zod";
import {
  ApiError,
  ENDPOINT_PATHS,
  RouteTableClient,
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
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Route Tables API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routetable-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const NEXT_HOP_TYPES = [
  "VirtualNetworkGateway",
  "VnetLocal",
  "Internet",
  "VirtualAppliance",
  "None",
] as const satisfies readonly RouteNextHopType[];

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-07-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const routeTableNameSchema = z.string().min(1).describe("The name of the route table");

const routeNameSchema = z.string().min(1).describe("The name of the route");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags as a string-to-string map");

const routePropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("The destination CIDR to which the route applies"),
    nextHopIpAddress: z
      .string()
      .optional()
      .describe("The IP address packets should be forwarded to (VirtualAppliance next hops only)"),
    nextHopType: z.enum(NEXT_HOP_TYPES).describe("The type of Azure hop the packet should be sent to"),
    provisioningState: z
      .enum(["Succeeded", "Updating", "Deleting", "Failed"])
      .optional()
      .describe("The current provisioning state"),
  })
  .strict();

const routeSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    etag: z.string().optional().describe("A unique read-only string for the resource"),
    name: z.string().optional().describe("The name of the resource"),
    properties: routePropertiesSchema.optional().describe("Route properties"),
  })
  .strict();

const routeTablePropertiesSchema = z
  .object({
    disableBgpRoutePropagation: z
      .boolean()
      .optional()
      .describe("Whether to disable the routes learned by BGP on that route table"),
    provisioningState: z
      .enum(["Succeeded", "Updating", "Deleting", "Failed"])
      .optional()
      .describe("The current provisioning state"),
    routes: z.array(routeSchema).optional().describe("Collection of routes contained within the table"),
  })
  .strict();

const routeTableSchema = z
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

const tagsBodySchema = z.object({ tags: tagsSchema.optional() }).strict();

const subscriptionScopedSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupScopedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const routeTableScopedSchema = z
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

const routeTableTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
    body: tagsBodySchema.describe("Tags object for patch operations"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const routeTableBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
    body: routeTableSchema.describe("Parameters supplied to create or update a route table"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const routeScopedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
    routeName: routeNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const routeBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
    routeName: routeNameSchema,
    body: routeSchema.describe("Parameters supplied to create or update a route"),
    apiVersion: apiVersionSchema,
  })
  .strict();

type RouteTableTagsInput = z.infer<typeof routeTableTagsSchema>;
type RouteTableBodyInput = z.infer<typeof routeTableBodySchema>;
type RouteBodyInput = z.infer<typeof routeBodySchema>;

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

function toTagsObject(input: RouteTableTagsInput): TagsObject {
  return input.body.tags === undefined ? {} : { tags: input.body.tags };
}

function toRouteTable(input: RouteTableBodyInput): RouteTable {
  return input.body;
}

function toRoute(input: RouteBodyInput): Route {
  return input.body;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RouteTableClient): readonly McpTool[] {
  return [
    {
      name: "route_tables_list_all",
      description:
        "Gets all route tables in a subscription via GET " + ENDPOINT_PATHS.routeTablesSubscription,
      method: "GET",
      path: ENDPOINT_PATHS.routeTablesSubscription,
      operationId: "RouteTables_ListAll",
      inputSchema: subscriptionScopedSchema,
      handler: (input) =>
        run(
          subscriptionScopedSchema,
          input,
          async (parsed): Promise<RouteTableListResult> =>
            client.routeTablesListAll({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "route_tables_list",
      description:
        "Gets all route tables in a resource group via GET " + ENDPOINT_PATHS.routeTablesResourceGroup,
      method: "GET",
      path: ENDPOINT_PATHS.routeTablesResourceGroup,
      operationId: "RouteTables_List",
      inputSchema: resourceGroupScopedSchema,
      handler: (input) =>
        run(
          resourceGroupScopedSchema,
          input,
          async (parsed): Promise<RouteTableListResult> =>
            client.routeTablesList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "route_tables_get",
      description: "Gets the specified route table via GET " + ENDPOINT_PATHS.routeTable,
      method: "GET",
      path: ENDPOINT_PATHS.routeTable,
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
      description: "Creates or updates a route table in a resource group via PUT " + ENDPOINT_PATHS.routeTable,
      method: "PUT",
      path: ENDPOINT_PATHS.routeTable,
      operationId: "RouteTables_CreateOrUpdate",
      inputSchema: routeTableBodySchema,
      handler: (input) =>
        run(routeTableBodySchema, input, async (parsed): Promise<RouteTable> =>
          client.routeTablesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeTableName: parsed.routeTableName,
            body: toRouteTable(parsed),
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "route_tables_update_tags",
      description: "Updates the tags of a route table via PATCH " + ENDPOINT_PATHS.routeTable,
      method: "PATCH",
      path: ENDPOINT_PATHS.routeTable,
      operationId: "RouteTables_UpdateTags",
      inputSchema: routeTableTagsSchema,
      handler: (input) =>
        run(routeTableTagsSchema, input, async (parsed): Promise<RouteTable> =>
          client.routeTablesUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeTableName: parsed.routeTableName,
            body: toTagsObject(parsed),
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "route_tables_delete",
      description: "Deletes the specified route table via DELETE " + ENDPOINT_PATHS.routeTable,
      method: "DELETE",
      path: ENDPOINT_PATHS.routeTable,
      operationId: "RouteTables_Delete",
      inputSchema: routeTableScopedSchema,
      handler: (input) =>
        run(routeTableScopedSchema, input, async (parsed): Promise<RouteTable | undefined> =>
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
      description: "Gets all routes in a route table via GET " + ENDPOINT_PATHS.routes,
      method: "GET",
      path: ENDPOINT_PATHS.routes,
      operationId: "Routes_List",
      inputSchema: routeTableScopedSchema,
      handler: (input) =>
        run(routeTableScopedSchema, input, async (parsed): Promise<RouteListResult> =>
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
      description: "Gets the specified route from a route table via GET " + ENDPOINT_PATHS.route,
      method: "GET",
      path: ENDPOINT_PATHS.route,
      operationId: "Routes_Get",
      inputSchema: routeScopedSchema,
      handler: (input) =>
        run(routeScopedSchema, input, async (parsed): Promise<Route> =>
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
      description: "Creates or updates a route in a route table via PUT " + ENDPOINT_PATHS.route,
      method: "PUT",
      path: ENDPOINT_PATHS.route,
      operationId: "Routes_CreateOrUpdate",
      inputSchema: routeBodySchema,
      handler: (input) =>
        run(routeBodySchema, input, async (parsed): Promise<Route> =>
          client.routesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            routeTableName: parsed.routeTableName,
            routeName: parsed.routeName,
            body: toRoute(parsed),
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "routes_delete",
      description: "Deletes the specified route from a route table via DELETE " + ENDPOINT_PATHS.route,
      method: "DELETE",
      path: ENDPOINT_PATHS.route,
      operationId: "Routes_Delete",
      inputSchema: routeScopedSchema,
      handler: (input) =>
        run(routeScopedSchema, input, async (parsed): Promise<Route | undefined> =>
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

export type { ClientOptions };
