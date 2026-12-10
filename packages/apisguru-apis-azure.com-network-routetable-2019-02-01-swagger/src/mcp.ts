import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the Route Tables API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-routetable-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables";
const RG_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables";
const TABLE_BASE = `${RG_BASE}/{routeTableName}`;
const ROUTES_BASE = `${TABLE_BASE}/routes`;
const ROUTE_BASE = `${ROUTES_BASE}/{routeName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group.");

const routeTableNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the route table.");

const routeNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the route.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-02-01).");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Expands referenced resources.");

const nextHopTypeSchema = z
  .enum(["VirtualNetworkGateway", "VnetLocal", "Internet", "VirtualAppliance", "None"])
  .describe("The type of Azure hop the packet should be sent to.");

const routePropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("The destination CIDR to which the route applies."),
    nextHopIpAddress: z
      .string()
      .optional()
      .describe("The IP address packets should be forwarded to for VirtualAppliance next hops."),
    nextHopType: nextHopTypeSchema,
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
  })
  .strict();

const routeSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    name: z.string().optional().describe("The name of the resource that is unique within a resource group."),
    properties: routePropertiesSchema.optional(),
  })
  .strict();

const routeTablePropertiesSchema = z
  .object({
    disableBgpRoutePropagation: z
      .boolean()
      .optional()
      .describe("Whether to disable the routes learned by BGP on that route table."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    routes: z.array(routeSchema).optional().describe("Collection of routes contained within a route table."),
  })
  .strict();

const routeTableSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("Gets a unique read-only string that changes whenever the resource is updated."),
    properties: routeTablePropertiesSchema.optional(),
  })
  .strict();

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const routeTableSchemaInput = z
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
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const routeTableWithTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
    body: tagsObjectSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const routeTableWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
    body: routeTableSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const routeSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
    routeName: routeNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const routeWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    routeTableName: routeTableNameSchema,
    routeName: routeNameSchema,
    body: routeSchema,
    apiVersion: apiVersionSchema,
  })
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
        "Gets all route tables in a subscription via GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables.",
      method: "GET",
      path: SUB_BASE,
      operationId: "RouteTables_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<RouteTableListResult> =>
          client.routeTablesListAll({ subscriptionId: parsed.subscriptionId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "route_tables_list",
      description: "Gets all route tables in a resource group.",
      method: "GET",
      path: RG_BASE,
      operationId: "RouteTables_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<RouteTableListResult> =>
          client.routeTablesList(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_tables_delete",
      description: "Deletes the specified route table (long running operation).",
      method: "DELETE",
      path: TABLE_BASE,
      operationId: "RouteTables_Delete",
      inputSchema: routeTableSchemaInput,
      handler: (input) =>
        run(routeTableSchemaInput, input, async (parsed): Promise<void> =>
          client.routeTablesDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeTableName: parsed.routeTableName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_tables_get",
      description: "Gets the specified route table, optionally expanding referenced resources.",
      method: "GET",
      path: TABLE_BASE,
      operationId: "RouteTables_Get",
      inputSchema: routeTableGetSchema,
      handler: (input) =>
        run(routeTableGetSchema, input, async (parsed): Promise<RouteTable> =>
          client.routeTablesGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeTableName: parsed.routeTableName,
            },
            parsed.expand,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_tables_update_tags",
      description: "Updates a route table tags.",
      method: "PATCH",
      path: TABLE_BASE,
      operationId: "RouteTables_UpdateTags",
      inputSchema: routeTableWithTagsSchema,
      handler: (input) =>
        run(routeTableWithTagsSchema, input, async (parsed): Promise<RouteTable> =>
          client.routeTablesUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeTableName: parsed.routeTableName,
            },
            parsed.body as TagsObject,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "route_tables_create_or_update",
      description: "Create or updates a route table in a specified resource group (long running operation).",
      method: "PUT",
      path: TABLE_BASE,
      operationId: "RouteTables_CreateOrUpdate",
      inputSchema: routeTableWithBodySchema,
      handler: (input) =>
        run(routeTableWithBodySchema, input, async (parsed): Promise<RouteTable> =>
          client.routeTablesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeTableName: parsed.routeTableName,
            },
            parsed.body as RouteTable,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "routes_list",
      description: "Gets all routes in a route table.",
      method: "GET",
      path: ROUTES_BASE,
      operationId: "Routes_List",
      inputSchema: routeTableSchemaInput,
      handler: (input) =>
        run(routeTableSchemaInput, input, async (parsed): Promise<RouteListResult> =>
          client.routesList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeTableName: parsed.routeTableName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "routes_delete",
      description: "Deletes the specified route from a route table (long running operation).",
      method: "DELETE",
      path: ROUTE_BASE,
      operationId: "Routes_Delete",
      inputSchema: routeSchemaInput,
      handler: (input) =>
        run(routeSchemaInput, input, async (parsed): Promise<void> =>
          client.routesDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeTableName: parsed.routeTableName,
              routeName: parsed.routeName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "routes_get",
      description: "Gets the specified route from a route table.",
      method: "GET",
      path: ROUTE_BASE,
      operationId: "Routes_Get",
      inputSchema: routeSchemaInput,
      handler: (input) =>
        run(routeSchemaInput, input, async (parsed): Promise<Route> =>
          client.routesGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeTableName: parsed.routeTableName,
              routeName: parsed.routeName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "routes_create_or_update",
      description: "Creates or updates a route in the specified route table (long running operation).",
      method: "PUT",
      path: ROUTE_BASE,
      operationId: "Routes_CreateOrUpdate",
      inputSchema: routeWithBodySchema,
      handler: (input) =>
        run(routeWithBodySchema, input, async (parsed): Promise<Route> =>
          client.routesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              routeTableName: parsed.routeTableName,
              routeName: parsed.routeName,
            },
            parsed.body as Route,
            { apiVersion: parsed.apiVersion }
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
