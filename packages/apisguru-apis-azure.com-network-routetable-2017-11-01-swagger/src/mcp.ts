import { z } from "zod";
import {
  RouteTableClient,
  type ClientOptions,
  type Route,
  type RouteTable,
  type TagsObject,
} from "./client.js";

const nextHopTypeSchema = z
  .enum(["VirtualNetworkGateway", "VnetLocal", "Internet", "VirtualAppliance", "None"])
  .describe("The type of Azure hop the packet should be sent to.");

const routePropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("The destination CIDR to which the route applies."),
    nextHopIpAddress: z
      .string()
      .optional()
      .describe("The IP address packets should be forwarded to when the next hop type is VirtualAppliance."),
    nextHopType: nextHopTypeSchema,
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
  })
  .strict();

const subResourceSchema = z.object({ id: z.string().optional().describe("Resource ID.") }).strict();

const routeSchema = subResourceSchema
  .extend({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    name: z.string().optional().describe("The name of the resource that is unique within a resource group."),
    properties: routePropertiesSchema.optional().describe("Route resource properties."),
  })
  .strict();

const routeTableSchema = subResourceSchema
  .extend({
    etag: z.string().optional().describe("Gets a unique read-only string that changes whenever the resource is updated."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z
      .record(z.string())
      .optional()
      .describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    properties: z
      .object({
        disableBgpRoutePropagation: z
          .boolean()
          .optional()
          .describe("Whether to disable the routes learned by BGP on that route table."),
        provisioningState: z.string().optional().describe("The provisioning state of the resource."),
        routes: z.array(routeSchema).optional().describe("Collection of routes contained within a route table."),
        subnets: z.array(subResourceSchema).optional().describe("A collection of references to subnets."),
      })
      .strict()
      .optional()
      .describe("Route table properties."),
  })
  .strict();

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const routeTableName = z.string().min(1).describe("The name of the route table.");
const routeName = z.string().min(1).describe("The name of the route.");

const subscriptionScope = { subscriptionId };
const resourceGroupScope = { subscriptionId, resourceGroupName };
const routeTableScope = { subscriptionId, resourceGroupName, routeTableName };
const routeScope = { subscriptionId, resourceGroupName, routeTableName, routeName };

export const RouteTablesListAllInput = z.object(subscriptionScope).strict();
export const RouteTablesListInput = z.object(resourceGroupScope).strict();
export const RouteTablesDeleteInput = z.object(routeTableScope).strict();
export const RouteTablesGetInput = z
  .object({
    ...routeTableScope,
    expand: z.string().min(1).optional().describe("Expands referenced resources."),
  })
  .strict();
export const RouteTablesUpdateTagsInput = z
  .object({
    ...routeTableScope,
    body: tagsObjectSchema.describe("Parameters supplied to update route table tags."),
  })
  .strict();
export const RouteTablesCreateOrUpdateInput = z
  .object({
    ...routeTableScope,
    body: routeTableSchema.describe("Parameters supplied to the create or update route table operation."),
  })
  .strict();
export const RoutesListInput = z.object(routeTableScope).strict();
export const RoutesDeleteInput = z.object(routeScope).strict();
export const RoutesGetInput = z.object(routeScope).strict();
export const RoutesCreateOrUpdateInput = z
  .object({
    ...routeScope,
    body: routeSchema.describe("Parameters supplied to the create or update route operation."),
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const ROUTE_TABLES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables";
const ROUTE_TABLE = `${ROUTE_TABLES}/{routeTableName}`;
const ROUTES = `${ROUTE_TABLE}/routes`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new RouteTableClient(options);
  return [
    {
      name: "route_tables_list_all",
      description: "Gets all route tables in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables",
      operationId: "RouteTables_ListAll",
      inputSchema: RouteTablesListAllInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RouteTablesListAllInput.parse(input);
        return client.listAllRouteTables(parsed);
      },
    },
    {
      name: "route_tables_list",
      description: "Gets all route tables in a resource group.",
      method: "GET",
      path: ROUTE_TABLES,
      operationId: "RouteTables_List",
      inputSchema: RouteTablesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RouteTablesListInput.parse(input);
        return client.listRouteTables(parsed);
      },
    },
    {
      name: "route_tables_delete",
      description: "Deletes the specified route table.",
      method: "DELETE",
      path: ROUTE_TABLE,
      operationId: "RouteTables_Delete",
      inputSchema: RouteTablesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RouteTablesDeleteInput.parse(input);
        await client.deleteRouteTable(parsed);
        return { deleted: true };
      },
    },
    {
      name: "route_tables_get",
      description: "Gets the specified route table.",
      method: "GET",
      path: ROUTE_TABLE,
      operationId: "RouteTables_Get",
      inputSchema: RouteTablesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RouteTablesGetInput.parse(input);
        return client.getRouteTable(parsed);
      },
    },
    {
      name: "route_tables_update_tags",
      description: "Updates a route table tags.",
      method: "PATCH",
      path: ROUTE_TABLE,
      operationId: "RouteTables_UpdateTags",
      inputSchema: RouteTablesUpdateTagsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RouteTablesUpdateTagsInput.parse(input);
        return client.updateRouteTableTags({ ...parsed, body: parsed.body as TagsObject });
      },
    },
    {
      name: "route_tables_create_or_update",
      description: "Create or updates a route table in a specified resource group.",
      method: "PUT",
      path: ROUTE_TABLE,
      operationId: "RouteTables_CreateOrUpdate",
      inputSchema: RouteTablesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RouteTablesCreateOrUpdateInput.parse(input);
        return client.createOrUpdateRouteTable({ ...parsed, body: parsed.body as RouteTable });
      },
    },
    {
      name: "routes_list",
      description: "Gets all routes in a route table.",
      method: "GET",
      path: ROUTES,
      operationId: "Routes_List",
      inputSchema: RoutesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RoutesListInput.parse(input);
        return client.listRoutes(parsed);
      },
    },
    {
      name: "routes_delete",
      description: "Deletes the specified route from a route table.",
      method: "DELETE",
      path: `${ROUTES}/{routeName}`,
      operationId: "Routes_Delete",
      inputSchema: RoutesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RoutesDeleteInput.parse(input);
        await client.deleteRoute(parsed);
        return { deleted: true };
      },
    },
    {
      name: "routes_get",
      description: "Gets the specified route from a route table.",
      method: "GET",
      path: `${ROUTES}/{routeName}`,
      operationId: "Routes_Get",
      inputSchema: RoutesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RoutesGetInput.parse(input);
        return client.getRoute(parsed);
      },
    },
    {
      name: "routes_create_or_update",
      description: "Creates or updates a route in the specified route table.",
      method: "PUT",
      path: `${ROUTES}/{routeName}`,
      operationId: "Routes_CreateOrUpdate",
      inputSchema: RoutesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RoutesCreateOrUpdateInput.parse(input);
        return client.createOrUpdateRoute({ ...parsed, body: parsed.body as Route });
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
