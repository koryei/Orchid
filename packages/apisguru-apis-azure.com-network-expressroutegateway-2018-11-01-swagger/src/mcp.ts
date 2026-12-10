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

/** Semantic MCP server exposing every operation of the Azure ExpressRoute Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutegateway-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const gatewayNameSchema = z.string().min(1).describe("The name of the ExpressRoute gateway.");
const connectionNameSchema = z.string().min(1).describe("The name of the connection subresource.");
const apiVersionSchema = z.string().min(1).optional().describe("Client API version, defaults to 2018-11-01.");

const peeringIdSchema = z
  .object({ id: z.string().optional().describe("The ID of the ExpressRoute circuit peering.") })
  .strict()
  .describe("ExpressRoute circuit peering identifier.");

const virtualHubIdSchema = z
  .object({ id: z.string().optional().describe("Resource URI of the Virtual Hub.") })
  .strict()
  .describe("Virtual Hub identifier.");

const connectionPropertiesSchema = z
  .object({
    authorizationKey: z.string().optional().describe("Authorization key to establish the connection."),
    expressRouteCircuitPeering: peeringIdSchema,
    routingWeight: z.number().int().optional().describe("The routing weight associated to the connection."),
  })
  .strict()
  .describe("Properties of the ExpressRouteConnection subresource.");

const connectionBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().min(1).describe("The name of the resource."),
    properties: connectionPropertiesSchema.optional(),
  })
  .strict()
  .describe("ExpressRouteConnection resource.");

const gatewayPropertiesSchema = z
  .object({
    autoScaleConfiguration: z
      .object({
        bounds: z
          .object({
            max: z.number().int().optional().describe("Maximum number of scale units deployed."),
            min: z.number().int().optional().describe("Minimum number of scale units deployed."),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional()
      .describe("Configuration for auto scaling."),
    virtualHub: virtualHubIdSchema,
  })
  .strict()
  .describe("ExpressRoute gateway resource properties.");

const gatewayBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: gatewayPropertiesSchema.optional(),
  })
  .strict()
  .describe("ExpressRoute gateway resource.");

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema, apiVersion: apiVersionSchema })
  .strict();

const gatewaySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: gatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: gatewayNameSchema,
    connectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayBodyRequestSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: gatewayNameSchema,
    apiVersion: apiVersionSchema,
    body: gatewayBodySchema,
  })
  .strict();

const connectionBodyRequestSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: gatewayNameSchema,
    connectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
    body: connectionBodySchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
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

const GATEWAYS_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}";
const CONNECTIONS_PATH = `${GATEWAYS_PATH}/expressRouteConnections`;
const CONNECTION_PATH = `${CONNECTIONS_PATH}/{connectionName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "express_route_gateways_list_by_subscription",
      description:
        "Lists ExpressRoute gateways under a given subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways",
      operationId: "ExpressRouteGateways_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ExpressRouteGatewayList> =>
          client.listGatewaysBySubscription({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_gateways_list_by_resource_group",
      description:
        "Lists ExpressRoute gateways in a given resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways",
      operationId: "ExpressRouteGateways_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ExpressRouteGatewayList> =>
          client.listGatewaysByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_gateways_get",
      description: "Fetches the details of an ExpressRoute gateway in a resource group.",
      method: "GET",
      path: GATEWAYS_PATH,
      operationId: "ExpressRouteGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<ExpressRouteGateway> =>
          client.getGateway({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRouteGatewayName: parsed.expressRouteGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_gateways_create_or_update",
      description: "Creates or updates an ExpressRoute gateway in a specified resource group.",
      method: "PUT",
      path: GATEWAYS_PATH,
      operationId: "ExpressRouteGateways_CreateOrUpdate",
      inputSchema: gatewayBodyRequestSchema,
      handler: (input) =>
        run(gatewayBodyRequestSchema, input, async (parsed): Promise<ExpressRouteGateway> =>
          client.createOrUpdateGateway(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              expressRouteGatewayName: parsed.expressRouteGatewayName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as ExpressRouteGateway
          )
        ),
    },
    {
      name: "express_route_gateways_delete",
      description:
        "Deletes the specified ExpressRoute gateway in a resource group (only when it has no connection subresources).",
      method: "DELETE",
      path: GATEWAYS_PATH,
      operationId: "ExpressRouteGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<undefined> => {
          await client.deleteGateway({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRouteGatewayName: parsed.expressRouteGatewayName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "express_route_connections_list",
      description: "Lists the ExpressRoute connections of an ExpressRoute gateway.",
      method: "GET",
      path: CONNECTIONS_PATH,
      operationId: "ExpressRouteConnections_List",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<ExpressRouteConnectionList> =>
          client.listConnections({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRouteGatewayName: parsed.expressRouteGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_connections_get",
      description: "Gets the specified ExpressRouteConnection.",
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "ExpressRouteConnections_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<ExpressRouteConnection> =>
          client.getConnection({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRouteGatewayName: parsed.expressRouteGatewayName,
            connectionName: parsed.connectionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_connections_create_or_update",
      description: "Creates a connection between an ExpressRoute gateway and an ExpressRoute circuit.",
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "ExpressRouteConnections_CreateOrUpdate",
      inputSchema: connectionBodyRequestSchema,
      handler: (input) =>
        run(connectionBodyRequestSchema, input, async (parsed): Promise<ExpressRouteConnection> =>
          client.createOrUpdateConnection(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              expressRouteGatewayName: parsed.expressRouteGatewayName,
              connectionName: parsed.connectionName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as ExpressRouteConnection
          )
        ),
    },
    {
      name: "express_route_connections_delete",
      description: "Deletes a connection from an ExpressRoute circuit.",
      method: "DELETE",
      path: CONNECTION_PATH,
      operationId: "ExpressRouteConnections_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<undefined> => {
          await client.deleteConnection({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRouteGatewayName: parsed.expressRouteGatewayName,
            connectionName: parsed.connectionName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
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
