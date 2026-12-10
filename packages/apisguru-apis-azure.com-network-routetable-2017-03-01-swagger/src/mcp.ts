import { z } from "zod";
import { RouteTableClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const routeTableName = z.string().min(1).describe("The name of the route table.");
const routeName = z.string().min(1).describe("The name of the route.");

const nextHopType = z
  .enum(["VirtualNetworkGateway", "VnetLocal", "Internet", "VirtualAppliance", "None"])
  .describe("The type of Azure hop the packet should be sent to.");

const routePropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("The destination CIDR to which the route applies."),
    nextHopIpAddress: z
      .string()
      .optional()
      .describe("The IP address packets should be forwarded to; only allowed when nextHopType is VirtualAppliance."),
    nextHopType,
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
  })
  .strict();

const routeSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    name: z.string().optional().describe("The name of the resource that is unique within a resource group."),
    properties: routePropertiesSchema.optional().describe("Route resource properties."),
  })
  .strict();

const routeTablePropertiesSchema = z
  .object({
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    routes: z.array(routeSchema).optional().describe("Collection of routes contained within a route table."),
    subnets: z
      .array(z.object({ id: z.string().optional() }).passthrough())
      .optional()
      .describe("A collection of references to subnets."),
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
    properties: routeTablePropertiesSchema.optional().describe("Route table resource properties."),
  })
  .strict();

export const RouteTablesListAllInput = z.object({ subscriptionId }).strict();
export const RouteTablesListInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const RouteTablesGetInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    routeTableName,
    expand: z.string().min(1).optional().describe("Expands referenced resources."),
  })
  .strict();
export const RouteTablesCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    routeTableName,
    body: routeTableSchema.describe("Parameters supplied to the create or update route table operation."),
  })
  .strict();
export const RouteTablesDeleteInput = z.object({ subscriptionId, resourceGroupName, routeTableName }).strict();
export const RoutesListInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    routeTableName,
    filter: z.string().min(1).optional().describe("The filter to apply on the operation."),
    top: z.number().int().positive().optional().describe("The maximum number of routes to return."),
    skipToken: z.string().min(1).optional().describe("The page-continuation token."),
  })
  .strict();
export const RoutesGetInput = z.object({ subscriptionId, resourceGroupName, routeTableName, routeName }).strict();
export const RoutesCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    routeTableName,
    routeName,
    body: routeSchema.describe("Parameters supplied to the create or update route operation."),
  })
  .strict();
export const RoutesDeleteInput = z.object({ subscriptionId, resourceGroupName, routeTableName, routeName }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new RouteTableClient(options);
  return [
    {
      name: "routetables_list_all",
      description: "Gets all route tables in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables",
      operationId: "RouteTables_ListAll",
      inputSchema: RouteTablesListAllInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RouteTablesListAllInput.parse(input);
        return client.listAll(parsed);
      },
    },
    {
      name: "routetables_list",
      description: "Gets all route tables in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables",
      operationId: "RouteTables_List",
      inputSchema: RouteTablesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RouteTablesListInput.parse(input);
        return client.list(parsed);
      },
    },
    {
      name: "routetables_get",
      description: "Gets the specified route table.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_Get",
      inputSchema: RouteTablesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RouteTablesGetInput.parse(input);
        return client.get(parsed);
      },
    },
    {
      name: "routetables_create_or_update",
      description: "Creates or updates a route table in a specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_CreateOrUpdate",
      inputSchema: RouteTablesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RouteTablesCreateOrUpdateInput.parse(input);
        const result = await client.createOrUpdate(parsed);
        return { routeTable: result.routeTable, status: result.status };
      },
    },
    {
      name: "routetables_delete",
      description: "Deletes the specified route table.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      operationId: "RouteTables_Delete",
      inputSchema: RouteTablesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RouteTablesDeleteInput.parse(input);
        const status = await client.del(parsed);
        return { deleted: true, status };
      },
    },
    {
      name: "routes_list",
      description: "Gets all routes in a route table.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes",
      operationId: "Routes_List",
      inputSchema: RoutesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RoutesListInput.parse(input);
        return client.listRoutes(parsed);
      },
    },
    {
      name: "routes_get",
      description: "Gets the specified route from a route table.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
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
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_CreateOrUpdate",
      inputSchema: RoutesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RoutesCreateOrUpdateInput.parse(input);
        const result = await client.createOrUpdateRoute(parsed);
        return { route: result.route, status: result.status };
      },
    },
    {
      name: "routes_delete",
      description: "Deletes the specified route from a route table.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      operationId: "Routes_Delete",
      inputSchema: RoutesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RoutesDeleteInput.parse(input);
        const status = await client.delRoute(parsed);
        return { deleted: true, status };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
