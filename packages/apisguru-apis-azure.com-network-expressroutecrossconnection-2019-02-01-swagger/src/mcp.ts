import { z } from "zod";
import {
  ApiError,
  ExpressRouteCrossConnectionClient,
  type ExpressRouteCircuitsArpTableListResult,
  type ExpressRouteCircuitsRoutesTableListResult,
  type ExpressRouteCrossConnection,
  type ExpressRouteCrossConnectionListResult,
  type ExpressRouteCrossConnectionPeering,
  type ExpressRouteCrossConnectionPeeringList,
  type ExpressRouteCrossConnectionsRoutesTableSummaryListResult,
  type LongRunningOperationResult,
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

/** Semantic MCP server exposing every ExpressRouteCrossConnection operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecrossconnection-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group (peering location of the circuit).");
const crossConnectionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the ExpressRouteCrossConnection (service key of the circuit).");
const peeringNameSchema = z
  .string()
  .min(1)
  .describe("The name of the peering, e.g. AzurePrivatePeering.");
const devicePathSchema = z
  .string()
  .min(1)
  .describe("The path of the device, usually primary or secondary.");

const resourceParamsShape = {
  resourceGroupName: resourceGroupNameSchema,
  crossConnectionName: crossConnectionNameSchema,
  subscriptionId: subscriptionIdSchema,
};

const peeringParamsShape = { ...resourceParamsShape, peeringName: peeringNameSchema };

const metadataPropertiesSchema = z
  .record(z.unknown())
  .describe("Provider-specific resource properties as returned by Azure.");

const crossConnectionSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("Unique read-only string that changes on update."),
    properties: metadataPropertiesSchema.optional(),
  })
  .strict();

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const peeringSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Name of the resource that is unique within a resource group."),
    etag: z.string().optional().describe("Unique read-only string that changes on update."),
    properties: metadataPropertiesSchema.optional(),
  })
  .strict();

const listSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listByResourceGroupSchema = z
  .object({ resourceGroupName: resourceGroupNameSchema, subscriptionId: subscriptionIdSchema })
  .strict();

const crossConnectionKeySchema = z.object(resourceParamsShape).strict();
const peeringKeySchema = z.object(peeringParamsShape).strict();
const deviceKeySchema = z.object({ ...peeringParamsShape, devicePath: devicePathSchema }).strict();

const updateTagsSchema = z
  .object({ ...resourceParamsShape, body: tagsObjectSchema.describe("Tags object for patch operations.") })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...resourceParamsShape,
    body: crossConnectionSchema.describe("ExpressRouteCrossConnection resource to create or update."),
  })
  .strict();

const createOrUpdatePeeringSchema = z
  .object({
    ...peeringParamsShape,
    body: peeringSchema.describe("Peering parameters supplied to the create or update operation."),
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
export function createMcpTools(
  client: ExpressRouteCrossConnectionClient
): readonly McpTool[] {
  return [
    {
      name: "express_route_cross_connections_list",
      description:
        "Retrieves all the ExpressRouteCrossConnections in a subscription. Pass api-version through the client (default 2019-02-01).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections",
      operationId: "ExpressRouteCrossConnections_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed): Promise<ExpressRouteCrossConnectionListResult> =>
          client.list(parsed.subscriptionId)
        ),
    },
    {
      name: "express_route_cross_connections_list_by_resource_group",
      description: "Retrieves all the ExpressRouteCrossConnections in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections",
      operationId: "ExpressRouteCrossConnections_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, (parsed): Promise<ExpressRouteCrossConnectionListResult> =>
          client.listByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "express_route_cross_connections_get",
      description: "Gets details about the specified ExpressRouteCrossConnection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
      operationId: "ExpressRouteCrossConnections_Get",
      inputSchema: crossConnectionKeySchema,
      handler: (input) =>
        run(crossConnectionKeySchema, input, (parsed): Promise<ExpressRouteCrossConnection> =>
          client.get(parsed)
        ),
    },
    {
      name: "express_route_cross_connections_update_tags",
      description: "Updates the tags of an ExpressRouteCrossConnection (long running PATCH).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
      operationId: "ExpressRouteCrossConnections_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, (parsed): Promise<ExpressRouteCrossConnection> =>
          client.updateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
            },
            parsed.body
          )
        ),
    },
    {
      name: "express_route_cross_connections_create_or_update",
      description: "Updates the specified ExpressRouteCrossConnection (long running PUT).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
      operationId: "ExpressRouteCrossConnections_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, (parsed): Promise<ExpressRouteCrossConnection> =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
            },
            parsed.body
          )
        ),
    },
    {
      name: "express_route_cross_connection_peerings_list",
      description: "Gets all peerings in a specified ExpressRouteCrossConnection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings",
      operationId: "ExpressRouteCrossConnectionPeerings_List",
      inputSchema: crossConnectionKeySchema,
      handler: (input) =>
        run(crossConnectionKeySchema, input, (parsed): Promise<ExpressRouteCrossConnectionPeeringList> =>
          client.listPeerings(parsed)
        ),
    },
    {
      name: "express_route_cross_connection_peerings_delete",
      description: "Deletes the specified peering from the ExpressRouteCrossConnection (long running DELETE).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
      operationId: "ExpressRouteCrossConnectionPeerings_Delete",
      inputSchema: peeringKeySchema,
      handler: (input) =>
        run(peeringKeySchema, input, async (parsed): Promise<null> => {
          await client.deletePeering(parsed);
          return null;
        }),
    },
    {
      name: "express_route_cross_connection_peerings_get",
      description: "Gets the specified peering for the ExpressRouteCrossConnection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
      operationId: "ExpressRouteCrossConnectionPeerings_Get",
      inputSchema: peeringKeySchema,
      handler: (input) =>
        run(peeringKeySchema, input, (parsed): Promise<ExpressRouteCrossConnectionPeering> =>
          client.getPeering(parsed)
        ),
    },
    {
      name: "express_route_cross_connection_peerings_create_or_update",
      description: "Creates or updates a peering in the specified ExpressRouteCrossConnection (long running PUT).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
      operationId: "ExpressRouteCrossConnectionPeerings_CreateOrUpdate",
      inputSchema: createOrUpdatePeeringSchema,
      handler: (input) =>
        run(createOrUpdatePeeringSchema, input, (parsed): Promise<ExpressRouteCrossConnectionPeering> =>
          client.createOrUpdatePeering(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
              peeringName: parsed.peeringName,
            },
            parsed.body
          )
        ),
    },
    {
      name: "express_route_cross_connections_list_arp_table",
      description: "Gets the currently advertised ARP table of the express route cross connection peering.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/arpTables/{devicePath}",
      operationId: "ExpressRouteCrossConnections_ListArpTable",
      inputSchema: deviceKeySchema,
      handler: (input) =>
        run(
          deviceKeySchema,
          input,
          (
            parsed
          ): Promise<ExpressRouteCircuitsArpTableListResult | LongRunningOperationResult> =>
            client.listArpTable(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                crossConnectionName: parsed.crossConnectionName,
                peeringName: parsed.peeringName,
              },
              parsed.devicePath
            )
        ),
    },
    {
      name: "express_route_cross_connections_list_routes_table",
      description: "Gets the currently advertised routes table of the express route cross connection peering.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTables/{devicePath}",
      operationId: "ExpressRouteCrossConnections_ListRoutesTable",
      inputSchema: deviceKeySchema,
      handler: (input) =>
        run(
          deviceKeySchema,
          input,
          (
            parsed
          ): Promise<ExpressRouteCircuitsRoutesTableListResult | LongRunningOperationResult> =>
            client.listRoutesTable(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                crossConnectionName: parsed.crossConnectionName,
                peeringName: parsed.peeringName,
              },
              parsed.devicePath
            )
        ),
    },
    {
      name: "express_route_cross_connections_list_routes_table_summary",
      description: "Gets the route table summary of the express route cross connection peering.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTablesSummary/{devicePath}",
      operationId: "ExpressRouteCrossConnections_ListRoutesTableSummary",
      inputSchema: deviceKeySchema,
      handler: (input) =>
        run(
          deviceKeySchema,
          input,
          (
            parsed
          ): Promise<
            ExpressRouteCrossConnectionsRoutesTableSummaryListResult | LongRunningOperationResult
          > =>
            client.listRoutesTableSummary(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                crossConnectionName: parsed.crossConnectionName,
                peeringName: parsed.peeringName,
              },
              parsed.devicePath
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ExpressRouteCrossConnectionClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ExpressRouteCrossConnectionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ExpressRouteCrossConnectionClient());
