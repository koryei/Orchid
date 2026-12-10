import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutegateway-2018-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const GATEWAYS_SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways";
const GATEWAYS_RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways";
const GATEWAY = `${GATEWAYS_RG}/{expressRouteGatewayName}`;
const CONNECTIONS = `${GATEWAY}/expressRouteConnections`;
const CONNECTION = `${CONNECTIONS}/{connectionName}`;

const subscriptionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Microsoft Azure subscription identifier."),
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Microsoft Azure subscription identifier."),
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
  })
  .strict();

const gatewaySchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Microsoft Azure subscription identifier."),
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
    expressRouteGatewayName: z.string().min(1).describe("The name of the ExpressRoute gateway."),
  })
  .strict();

const connectionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Microsoft Azure subscription identifier."),
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
    expressRouteGatewayName: z.string().min(1).describe("The name of the ExpressRoute gateway."),
    connectionName: z.string().min(1).describe("The name of the connection subresource."),
  })
  .strict();

const gatewayBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    etag: z
      .string()
      .optional()
      .describe("A unique read-only string that changes whenever the resource is updated."),
    properties: z
      .object({
        virtualHub: z
          .object({
            id: z.string().optional().describe("The resource URI for the Virtual Hub."),
          })
          .strict()
          .describe("Virtual Hub identifier."),
        autoScaleConfiguration: z
          .object({
            bounds: z
              .object({
                min: z.number().int().optional().describe("Minimum scale units deployed."),
                max: z.number().int().optional().describe("Maximum scale units deployed."),
              })
              .strict()
              .optional()
              .describe("Minimum and maximum number of scale units to deploy."),
          })
          .strict()
          .optional()
          .describe("Configuration for auto scaling."),
      })
      .strict()
      .optional()
      .describe("ExpressRoute gateway resource properties."),
  })
  .strict();

const connectionBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().min(1).describe("The name of the resource."),
    properties: z
      .object({
        authorizationKey: z
          .string()
          .optional()
          .describe("Authorization key to establish the connection."),
        expressRouteCircuitPeering: z
          .object({
            id: z.string().optional().describe("The ID of the ExpressRoute circuit peering."),
          })
          .strict()
          .describe("ExpressRoute circuit peering identifier."),
        routingWeight: z
          .number()
          .int()
          .optional()
          .describe("The routing weight associated to the connection."),
      })
      .strict()
      .optional()
      .describe("Properties of the ExpressRouteConnection subresource."),
  })
  .strict();

const gatewayUpsertSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Microsoft Azure subscription identifier."),
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
    expressRouteGatewayName: z.string().min(1).describe("The name of the ExpressRoute gateway."),
    body: gatewayBodySchema.describe("Parameters required in an ExpressRoute gateway PUT operation."),
  })
  .strict();

const connectionUpsertSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Microsoft Azure subscription identifier."),
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
    expressRouteGatewayName: z.string().min(1).describe("The name of the ExpressRoute gateway."),
    connectionName: z.string().min(1).describe("The name of the connection subresource."),
    body: connectionBodySchema.describe(
      "Parameters required in an ExpressRouteConnection PUT operation."
    ),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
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

function toGateway(body: z.infer<typeof gatewayBodySchema>): ExpressRouteGateway {
  const gateway: ExpressRouteGateway = {
    ...(body.id === undefined ? {} : { id: body.id }),
    ...(body.name === undefined ? {} : { name: body.name }),
    ...(body.type === undefined ? {} : { type: body.type }),
    ...(body.location === undefined ? {} : { location: body.location }),
    ...(body.tags === undefined ? {} : { tags: body.tags }),
    ...(body.etag === undefined ? {} : { etag: body.etag }),
    ...(body.properties === undefined
      ? {}
      : {
          properties: {
            virtualHub: body.properties.virtualHub,
            ...(body.properties.autoScaleConfiguration === undefined
              ? {}
              : { autoScaleConfiguration: body.properties.autoScaleConfiguration }),
          },
        }),
  };
  return gateway;
}

function toConnection(body: z.infer<typeof connectionBodySchema>): ExpressRouteConnection {
  const connection: ExpressRouteConnection = {
    name: body.name,
    ...(body.id === undefined ? {} : { id: body.id }),
    ...(body.properties === undefined
      ? {}
      : {
          properties: {
            expressRouteCircuitPeering: body.properties.expressRouteCircuitPeering,
            ...(body.properties.authorizationKey === undefined
              ? {}
              : { authorizationKey: body.properties.authorizationKey }),
            ...(body.properties.routingWeight === undefined
              ? {}
              : { routingWeight: body.properties.routingWeight }),
          },
        }),
  };
  return connection;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "express_route_gateways_list_by_subscription",
      description: "Lists ExpressRoute gateways under a given subscription.",
      method: "GET",
      path: GATEWAYS_SUB,
      operationId: "ExpressRouteGateways_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed): Promise<ExpressRouteGatewayList> =>
          client.expressRouteGatewaysListBySubscription(parsed)
        ),
    },
    {
      name: "express_route_gateways_list_by_resource_group",
      description: "Lists ExpressRoute gateways in a given resource group.",
      method: "GET",
      path: GATEWAYS_RG,
      operationId: "ExpressRouteGateways_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (parsed): Promise<ExpressRouteGatewayList> =>
          client.expressRouteGatewaysListByResourceGroup(parsed)
        ),
    },
    {
      name: "express_route_gateways_get",
      description: "Fetches the details of an ExpressRoute gateway in a resource group.",
      method: "GET",
      path: GATEWAY,
      operationId: "ExpressRouteGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (parsed): Promise<ExpressRouteGateway> =>
          client.expressRouteGatewaysGet(parsed)
        ),
    },
    {
      name: "express_route_gateways_create_or_update",
      description: "Creates or updates an ExpressRoute gateway in a specified resource group.",
      method: "PUT",
      path: GATEWAY,
      operationId: "ExpressRouteGateways_CreateOrUpdate",
      inputSchema: gatewayUpsertSchema,
      handler: (input) =>
        run(gatewayUpsertSchema, input, (parsed): Promise<ExpressRouteGateway> =>
          client.expressRouteGatewaysCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              expressRouteGatewayName: parsed.expressRouteGatewayName,
            },
            toGateway(parsed.body)
          )
        ),
    },
    {
      name: "express_route_gateways_delete",
      description: "Deletes the specified ExpressRoute gateway in a resource group.",
      method: "DELETE",
      path: GATEWAY,
      operationId: "ExpressRouteGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (parsed): Promise<void> =>
          client.expressRouteGatewaysDelete(parsed)
        ),
    },
    {
      name: "express_route_connections_list",
      description: "Lists the ExpressRoute connections of an ExpressRoute gateway.",
      method: "GET",
      path: CONNECTIONS,
      operationId: "ExpressRouteConnections_List",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (parsed): Promise<ExpressRouteConnectionList> =>
          client.expressRouteConnectionsList(parsed)
        ),
    },
    {
      name: "express_route_connections_get",
      description: "Gets the specified ExpressRouteConnection.",
      method: "GET",
      path: CONNECTION,
      operationId: "ExpressRouteConnections_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, (parsed): Promise<ExpressRouteConnection> =>
          client.expressRouteConnectionsGet(parsed)
        ),
    },
    {
      name: "express_route_connections_create_or_update",
      description: "Creates a connection between an ExpressRoute gateway and an ExpressRoute circuit.",
      method: "PUT",
      path: CONNECTION,
      operationId: "ExpressRouteConnections_CreateOrUpdate",
      inputSchema: connectionUpsertSchema,
      handler: (input) =>
        run(connectionUpsertSchema, input, (parsed): Promise<ExpressRouteConnection> =>
          client.expressRouteConnectionsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              expressRouteGatewayName: parsed.expressRouteGatewayName,
              connectionName: parsed.connectionName,
            },
            toConnection(parsed.body)
          )
        ),
    },
    {
      name: "express_route_connections_delete",
      description: "Deletes a connection to an ExpressRoute circuit.",
      method: "DELETE",
      path: CONNECTION,
      operationId: "ExpressRouteConnections_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, (parsed): Promise<void> =>
          client.expressRouteConnectionsDelete(parsed)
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

export type { ClientOptions };
