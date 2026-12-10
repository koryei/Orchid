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

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutegateway-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways";
const GATEWAY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}";
const CONNECTION_PATH = `${GATEWAY_PATH}/expressRouteConnections/{connectionName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-10-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const expressRouteGatewayNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the ExpressRoute gateway");

const connectionNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the connection subresource");

const peeringIdSchema = z
  .object({
    id: z.string().min(1).optional().describe("The ID of the ExpressRoute circuit peering"),
  })
  .strict();

const provisioningStateSchema = z.enum(["Succeeded", "Updating", "Deleting", "Failed"]);

const connectionPropertiesSchema = z
  .object({
    authorizationKey: z.string().min(1).optional().describe("Authorization key to establish the connection"),
    expressRouteCircuitPeering: peeringIdSchema,
    provisioningState: provisioningStateSchema.optional(),
    routingWeight: z.number().int().optional().describe("The routing weight associated to the connection"),
  })
  .strict();

const connectionSchema = z
  .object({
    id: z.string().min(1).optional().describe("Resource ID"),
    name: z.string().min(1).describe("The name of the resource"),
    properties: connectionPropertiesSchema.optional(),
  })
  .strict();

const gatewayPropertiesSchema = z
  .object({
    autoScaleConfiguration: z
      .object({
        bounds: z
          .object({
            min: z.number().int().optional(),
            max: z.number().int().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    expressRouteConnections: z.array(connectionSchema).optional(),
    provisioningState: provisioningStateSchema.optional(),
    virtualHub: z
      .object({
        id: z.string().min(1).optional().describe("The resource URI for the Virtual Hub"),
      })
      .strict(),
  })
  .strict();

const gatewaySchema = z
  .object({
    etag: z.string().min(1).optional(),
    id: z.string().min(1).optional(),
    location: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().min(1).optional(),
    properties: gatewayPropertiesSchema.optional(),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: expressRouteGatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: expressRouteGatewayNameSchema,
    connectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const putGatewaySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: expressRouteGatewayNameSchema,
    gateway: gatewaySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const putConnectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: expressRouteGatewayNameSchema,
    connectionName: connectionNameSchema,
    connection: connectionSchema,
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
      name: "express_route_gateways_list_by_subscription",
      description: "Lists ExpressRoute gateways under a given subscription.",
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "ExpressRouteGateways_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ExpressRouteGatewayList> =>
          client.listGatewaysBySubscription({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_gateways_list_by_resource_group",
      description: "Lists ExpressRoute gateways in a given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways",
      operationId: "ExpressRouteGateways_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<ExpressRouteGatewayList> =>
          client.listGatewaysByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_gateways_delete",
      description: "Deletes the specified ExpressRoute gateway in a resource group (long running operation).",
      method: "DELETE",
      path: GATEWAY_PATH,
      operationId: "ExpressRouteGateways_Delete",
      inputSchema: gatewayInputSchema,
      handler: (input) =>
        run(gatewayInputSchema, input, async (parsed): Promise<null> => {
          await client.deleteGateway(
            {
              resourceGroupName: parsed.resourceGroupName,
              expressRouteGatewayName: parsed.expressRouteGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "express_route_gateways_get",
      description: "Fetches the details of an ExpressRoute gateway in a resource group.",
      method: "GET",
      path: GATEWAY_PATH,
      operationId: "ExpressRouteGateways_Get",
      inputSchema: gatewayInputSchema,
      handler: (input) =>
        run(gatewayInputSchema, input, async (parsed): Promise<ExpressRouteGateway> =>
          client.getGateway(
            {
              resourceGroupName: parsed.resourceGroupName,
              expressRouteGatewayName: parsed.expressRouteGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_gateways_create_or_update",
      description: "Creates or updates an ExpressRoute gateway in a specified resource group (long running operation).",
      method: "PUT",
      path: GATEWAY_PATH,
      operationId: "ExpressRouteGateways_CreateOrUpdate",
      inputSchema: putGatewaySchema,
      handler: (input) =>
        run(putGatewaySchema, input, async (parsed): Promise<ExpressRouteGateway> => {
          const body: ExpressRouteGateway = parsed.gateway;
          return client.createOrUpdateGateway(
            {
              resourceGroupName: parsed.resourceGroupName,
              expressRouteGatewayName: parsed.expressRouteGatewayName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "express_route_connections_list",
      description: "Lists the ExpressRoute connections of an ExpressRoute gateway.",
      method: "GET",
      path: `${GATEWAY_PATH}/expressRouteConnections`,
      operationId: "ExpressRouteConnections_List",
      inputSchema: gatewayInputSchema,
      handler: (input) =>
        run(gatewayInputSchema, input, async (parsed): Promise<ExpressRouteConnectionList> =>
          client.listConnections(
            {
              resourceGroupName: parsed.resourceGroupName,
              expressRouteGatewayName: parsed.expressRouteGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_connections_delete",
      description: "Deletes a connection to an ExpressRoute circuit (long running operation).",
      method: "DELETE",
      path: CONNECTION_PATH,
      operationId: "ExpressRouteConnections_Delete",
      inputSchema: connectionInputSchema,
      handler: (input) =>
        run(connectionInputSchema, input, async (parsed): Promise<null> => {
          await client.deleteConnection(
            {
              resourceGroupName: parsed.resourceGroupName,
              expressRouteGatewayName: parsed.expressRouteGatewayName,
              connectionName: parsed.connectionName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "express_route_connections_get",
      description: "Gets the specified ExpressRouteConnection.",
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "ExpressRouteConnections_Get",
      inputSchema: connectionInputSchema,
      handler: (input) =>
        run(connectionInputSchema, input, async (parsed): Promise<ExpressRouteConnection> =>
          client.getConnection(
            {
              resourceGroupName: parsed.resourceGroupName,
              expressRouteGatewayName: parsed.expressRouteGatewayName,
              connectionName: parsed.connectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_connections_create_or_update",
      description: "Creates a connection between an ExpressRoute gateway and an ExpressRoute circuit (long running).",
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "ExpressRouteConnections_CreateOrUpdate",
      inputSchema: putConnectionSchema,
      handler: (input) =>
        run(putConnectionSchema, input, async (parsed): Promise<ExpressRouteConnection> => {
          const body: ExpressRouteConnection = parsed.connection;
          return client.createOrUpdateConnection(
            {
              resourceGroupName: parsed.resourceGroupName,
              expressRouteGatewayName: parsed.expressRouteGatewayName,
              connectionName: parsed.connectionName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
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
