import { z } from "zod";
import {
  ApiError,
  ExpressRouteGatewayClient,
  type ExpressRouteConnection,
  type ExpressRouteConnectionList,
  type ExpressRouteGateway,
  type ExpressRouteGatewayList,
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

/** Semantic MCP server exposing every operation of the ExpressRoute Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutegateway-2018-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const gatewayNameSchema = z.string().min(1).describe("The name of the ExpressRoute gateway.");
const connectionNameSchema = z.string().min(1).describe("The name of the connection subresource.");

const provisioningStateSchema = z
  .enum(["Succeeded", "Updating", "Deleting", "Failed"])
  .describe("The provisioning state of the resource.");

const peeringIdSchema = z
  .object({ id: z.string().optional().describe("The ID of the ExpressRoute circuit peering.") })
  .strict();

const connectionPropertiesSchema = z
  .object({
    authorizationKey: z.string().optional().describe("Authorization key to establish the connection."),
    expressRouteCircuitPeering: peeringIdSchema.describe("The ExpressRoute circuit peering."),
    provisioningState: provisioningStateSchema.optional(),
    routingWeight: z.number().int().optional().describe("The routing weight associated to the connection."),
  })
  .strict();

const connectionSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().min(1).describe("The name of the resource."),
    properties: connectionPropertiesSchema.optional(),
  })
  .strict();

const gatewayPropertiesSchema = z
  .object({
    autoScaleConfiguration: z
      .object({
        bounds: z
          .object({ max: z.number().int().optional(), min: z.number().int().optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional()
      .describe("Configuration for auto scaling."),
    expressRouteConnections: z.array(connectionSchema).optional(),
    provisioningState: provisioningStateSchema.optional(),
    virtualHub: z
      .object({ id: z.string().optional().describe("The resource URI of the Virtual Hub.") })
      .strict()
      .describe("The Virtual Hub where the ExpressRoute gateway is deployed."),
  })
  .strict();

const gatewaySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    etag: z.string().optional().describe("A unique read-only string that changes on update."),
    properties: gatewayPropertiesSchema.optional(),
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const gatewayKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: gatewayNameSchema,
  })
  .strict();

const connectionKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: gatewayNameSchema,
    connectionName: connectionNameSchema,
  })
  .strict();

const createOrUpdateGatewaySchema = gatewayKeySchema
  .extend({ body: gatewaySchema.describe("Parameters required in an ExpressRoute gateway PUT operation.") })
  .strict();

const createOrUpdateConnectionSchema = connectionKeySchema
  .extend({
    body: connectionSchema.describe("Parameters required in an ExpressRouteConnection PUT operation."),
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
export function createMcpTools(client: ExpressRouteGatewayClient): readonly McpTool[] {
  return [
    {
      name: "express_route_gateways_list_by_subscription",
      description: "Lists ExpressRoute gateways under a given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways",
      operationId: "ExpressRouteGateways_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<ExpressRouteGatewayList> => client.listBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "express_route_gateways_list_by_resource_group",
      description: "Lists ExpressRoute gateways in a given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways",
      operationId: "ExpressRouteGateways_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<ExpressRouteGatewayList> =>
            client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "express_route_gateways_delete",
      description:
        "Deletes the specified ExpressRoute gateway in a resource group. A gateway can only be deleted when there are no connection subresources.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
      operationId: "ExpressRouteGateways_Delete",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(gatewayKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteGateway(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.expressRouteGatewayName
          );
          return null;
        }),
    },
    {
      name: "express_route_gateways_get",
      description: "Fetches the details of an ExpressRoute gateway in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
      operationId: "ExpressRouteGateways_Get",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(
          gatewayKeySchema,
          input,
          async (parsed): Promise<ExpressRouteGateway> =>
            client.getGateway(parsed.subscriptionId, parsed.resourceGroupName, parsed.expressRouteGatewayName)
        ),
    },
    {
      name: "express_route_gateways_create_or_update",
      description: "Creates or updates an ExpressRoute gateway in a specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
      operationId: "ExpressRouteGateways_CreateOrUpdate",
      inputSchema: createOrUpdateGatewaySchema,
      handler: (input) =>
        run(
          createOrUpdateGatewaySchema,
          input,
          async (parsed): Promise<ExpressRouteGateway> =>
            client.createOrUpdateGateway(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.expressRouteGatewayName,
              parsed.body
            )
        ),
    },
    {
      name: "express_route_connections_list",
      description: "Lists the ExpressRoute connections of a gateway.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections",
      operationId: "ExpressRouteConnections_List",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(
          gatewayKeySchema,
          input,
          async (parsed): Promise<ExpressRouteConnectionList> =>
            client.listConnections(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.expressRouteGatewayName
            )
        ),
    },
    {
      name: "express_route_connections_delete",
      description: "Deletes a connection to an ExpressRoute circuit.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
      operationId: "ExpressRouteConnections_Delete",
      inputSchema: connectionKeySchema,
      handler: (input) =>
        run(connectionKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteConnection(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.expressRouteGatewayName,
            parsed.connectionName
          );
          return null;
        }),
    },
    {
      name: "express_route_connections_get",
      description: "Gets the specified ExpressRoute connection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
      operationId: "ExpressRouteConnections_Get",
      inputSchema: connectionKeySchema,
      handler: (input) =>
        run(
          connectionKeySchema,
          input,
          async (parsed): Promise<ExpressRouteConnection> =>
            client.getConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.expressRouteGatewayName,
              parsed.connectionName
            )
        ),
    },
    {
      name: "express_route_connections_create_or_update",
      description: "Creates a connection between an ExpressRoute gateway and an ExpressRoute circuit.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
      operationId: "ExpressRouteConnections_CreateOrUpdate",
      inputSchema: createOrUpdateConnectionSchema,
      handler: (input) =>
        run(
          createOrUpdateConnectionSchema,
          input,
          async (parsed): Promise<ExpressRouteConnection> =>
            client.createOrUpdateConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.expressRouteGatewayName,
              parsed.connectionName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ExpressRouteGatewayClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ExpressRouteGatewayClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ExpressRouteGatewayClient());
