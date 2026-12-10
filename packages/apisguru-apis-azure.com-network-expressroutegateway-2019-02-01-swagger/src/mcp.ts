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

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutegateway-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const GATEWAYS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways";
const RESOURCE_GROUP_GATEWAYS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways";
const GATEWAY_PATH = `${RESOURCE_GROUP_GATEWAYS_PATH}/{expressRouteGatewayName}`;
const CONNECTIONS_PATH = `${GATEWAY_PATH}/expressRouteConnections`;
const CONNECTION_PATH = `${CONNECTIONS_PATH}/{connectionName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-02-01");
const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");
const gatewayNameSchema = z.string().min(1).describe("The name of the ExpressRoute gateway");
const connectionNameSchema = z.string().min(1).describe("The name of the ExpressRoute connection subresource");

const peeringIdSchema = z
  .object({ id: z.string().optional().describe("The ID of the ExpressRoute circuit peering") })
  .strict()
  .describe("ExpressRoute circuit peering identifier");

const connectionPropertiesSchema = z
  .object({
    authorizationKey: z.string().optional().describe("Authorization key to establish the connection"),
    expressRouteCircuitPeering: peeringIdSchema,
    routingWeight: z.number().int().optional().describe("The routing weight associated to the connection"),
  })
  .strict()
  .describe("Properties of the ExpressRouteConnection subresource");

const expressRouteConnectionSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().min(1).describe("The name of the resource"),
    properties: connectionPropertiesSchema.optional(),
  })
  .strict()
  .describe("ExpressRouteConnection resource");

const expressRouteGatewaySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z
      .object({
        autoScaleConfiguration: z
          .object({
            bounds: z
              .object({
                max: z.number().int().optional().describe("Maximum number of scale units deployed"),
                min: z.number().int().optional().describe("Minimum number of scale units deployed"),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
        virtualHub: z
          .object({
            id: z
              .string()
              .optional()
              .describe("The resource URI for the Virtual Hub where the gateway is or will be deployed"),
          })
          .strict()
          .describe("Virtual Hub identifier"),
      })
      .strict()
      .describe("ExpressRoute gateway resource properties"),
  })
  .strict()
  .describe("ExpressRoute gateway resource");

const listBySubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();
const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const gatewaySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: gatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const gatewayBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: gatewayNameSchema,
    apiVersion: apiVersionSchema,
    body: expressRouteGatewaySchema,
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
const connectionBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: gatewayNameSchema,
    connectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
    body: expressRouteConnectionSchema,
  })
  .strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "express_route_gateways_list_by_subscription",
      description: `Lists ExpressRoute gateways under a given subscription. GET ${GATEWAYS_PATH}`,
      method: "GET",
      path: GATEWAYS_PATH,
      operationId: "ExpressRouteGateways_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(listBySubscriptionSchema, input, async (parsed): Promise<ExpressRouteGatewayList> =>
          client.expressRouteGatewaysListBySubscription({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_gateways_list_by_resource_group",
      description: `Lists ExpressRoute gateways in a given resource group. GET ${RESOURCE_GROUP_GATEWAYS_PATH}`,
      method: "GET",
      path: RESOURCE_GROUP_GATEWAYS_PATH,
      operationId: "ExpressRouteGateways_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed): Promise<ExpressRouteGatewayList> =>
          client.expressRouteGatewaysListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_gateways_get",
      description: `Fetches the details of an ExpressRoute gateway in a resource group. GET ${GATEWAY_PATH}`,
      method: "GET",
      path: GATEWAY_PATH,
      operationId: "ExpressRouteGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<ExpressRouteGateway> =>
          client.expressRouteGatewaysGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRouteGatewayName: parsed.expressRouteGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_gateways_create_or_update",
      description: `Creates or updates an ExpressRoute gateway in a specified resource group. PUT ${GATEWAY_PATH}`,
      method: "PUT",
      path: GATEWAY_PATH,
      operationId: "ExpressRouteGateways_CreateOrUpdate",
      inputSchema: gatewayBodySchema,
      handler: (input) =>
        run(gatewayBodySchema, input, async (parsed): Promise<ExpressRouteGateway> =>
          client.expressRouteGatewaysCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              expressRouteGatewayName: parsed.expressRouteGatewayName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "express_route_gateways_delete",
      description: `Deletes the specified ExpressRoute gateway in a resource group. DELETE ${GATEWAY_PATH}`,
      method: "DELETE",
      path: GATEWAY_PATH,
      operationId: "ExpressRouteGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<undefined> =>
          client.expressRouteGatewaysDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRouteGatewayName: parsed.expressRouteGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_connections_list",
      description: `Lists ExpressRoute connections of a gateway. GET ${CONNECTIONS_PATH}`,
      method: "GET",
      path: CONNECTIONS_PATH,
      operationId: "ExpressRouteConnections_List",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<ExpressRouteConnectionList> =>
          client.expressRouteConnectionsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRouteGatewayName: parsed.expressRouteGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_connections_get",
      description: `Gets the specified ExpressRoute connection. GET ${CONNECTION_PATH}`,
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "ExpressRouteConnections_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<ExpressRouteConnection> =>
          client.expressRouteConnectionsGet({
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
      description: `Creates a connection between an ExpressRoute gateway and a circuit. PUT ${CONNECTION_PATH}`,
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "ExpressRouteConnections_CreateOrUpdate",
      inputSchema: connectionBodySchema,
      handler: (input) =>
        run(connectionBodySchema, input, async (parsed): Promise<ExpressRouteConnection> =>
          client.expressRouteConnectionsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              expressRouteGatewayName: parsed.expressRouteGatewayName,
              connectionName: parsed.connectionName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "express_route_connections_delete",
      description: `Deletes a connection to an ExpressRoute circuit. DELETE ${CONNECTION_PATH}`,
      method: "DELETE",
      path: CONNECTION_PATH,
      operationId: "ExpressRouteConnections_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<undefined> =>
          client.expressRouteConnectionsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRouteGatewayName: parsed.expressRouteGatewayName,
            connectionName: parsed.connectionName,
            apiVersion: parsed.apiVersion,
          })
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
