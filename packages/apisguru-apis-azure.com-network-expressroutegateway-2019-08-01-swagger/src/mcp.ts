import { z } from "zod";
import {
  ApiError,
  ExpressRouteGatewayClient,
  type ClientOptions,
  type ExpressRouteConnection,
  type ExpressRouteGateway,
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

/** Semantic MCP server exposing every ExpressRoute gateway operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutegateway-2019-08-01-swagger";
const SERVER_VERSION = "2019-08-01";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "subscriptionId must be a plain ARM identifier")
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._()-]*$/, "resourceGroupName must be a valid ARM resource group name")
  .describe("The name of the resource group");

const gatewayNameSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "expressRouteGatewayName must be a plain resource name")
  .describe("The name of the ExpressRoute gateway");

const connectionNameSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "connectionName must be a plain resource name")
  .describe("The name of the connection subresource");

const provisioningStateSchema = z
  .enum(["Succeeded", "Updating", "Deleting", "Failed"])
  .describe("The current provisioning state");

const circuitPeeringSchema = z
  .object({
    id: z.string().optional().describe("The ID of the ExpressRoute circuit peering"),
  })
  .strict()
  .describe("ExpressRoute circuit peering identifier");

const virtualHubSchema = z
  .object({
    id: z
      .string()
      .optional()
      .describe("The resource URI for the Virtual Hub where the ExpressRoute gateway is deployed"),
  })
  .strict()
  .describe("Virtual Hub identifier");

const connectionPropertiesSchema = z
  .object({
    authorizationKey: z.string().optional().describe("Authorization key to establish the connection"),
    expressRouteCircuitPeering: circuitPeeringSchema,
    provisioningState: provisioningStateSchema.optional(),
    routingWeight: z
      .number()
      .int()
      .optional()
      .describe("The routing weight associated to the connection"),
  })
  .strict()
  .describe("Properties of the ExpressRouteConnection subresource");

const connectionSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().min(1).describe("The name of the resource"),
    properties: connectionPropertiesSchema.optional(),
  })
  .strict()
  .describe("ExpressRouteConnection resource");

const gatewayPropertiesSchema = z
  .object({
    autoScaleConfiguration: z
      .object({
        bounds: z
          .object({ min: z.number().int().optional(), max: z.number().int().optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    provisioningState: provisioningStateSchema.optional(),
    virtualHub: virtualHubSchema,
  })
  .strict()
  .describe("ExpressRoute gateway resource properties");

const gatewaySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z
      .string()
      .optional()
      .describe("A unique read-only string that changes whenever the resource is updated"),
    properties: gatewayPropertiesSchema.optional(),
  })
  .strict()
  .describe("ExpressRoute gateway resource");

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const gatewaySchemaObject = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: gatewayNameSchema,
  })
  .strict();

const gatewayBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: gatewayNameSchema,
    body: gatewaySchema,
  })
  .strict();

const connectionSchemaObject = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: gatewayNameSchema,
    connectionName: connectionNameSchema,
  })
  .strict();

const connectionBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: gatewayNameSchema,
    connectionName: connectionNameSchema,
    body: connectionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ExpressRouteGatewayClient): readonly McpTool[] {
  return [
    {
      name: "express_route_gateways_list_by_subscription",
      description:
        "Lists ExpressRoute gateways under a given subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways",
      operationId: "ExpressRouteGateways_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed) =>
          client.expressRouteGatewaysListBySubscription(parsed.subscriptionId)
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
        run(resourceGroupSchema, input, async (parsed) =>
          client.expressRouteGatewaysListByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "express_route_gateways_delete",
      description:
        "Deletes the specified ExpressRoute gateway in a resource group; it can only be deleted when there are no connection subresources (DELETE .../expressRouteGateways/{expressRouteGatewayName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
      operationId: "ExpressRouteGateways_Delete",
      inputSchema: gatewaySchemaObject,
      handler: (input) =>
        run(gatewaySchemaObject, input, async (parsed) => {
          await client.expressRouteGatewaysDelete(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.expressRouteGatewayName
          );
          return { deleted: parsed.expressRouteGatewayName };
        }),
    },
    {
      name: "express_route_gateways_get",
      description:
        "Fetches the details of an ExpressRoute gateway in a resource group (GET .../expressRouteGateways/{expressRouteGatewayName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
      operationId: "ExpressRouteGateways_Get",
      inputSchema: gatewaySchemaObject,
      handler: (input) =>
        run(gatewaySchemaObject, input, async (parsed): Promise<ExpressRouteGateway> =>
          client.expressRouteGatewaysGet(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.expressRouteGatewayName
          )
        ),
    },
    {
      name: "express_route_gateways_create_or_update",
      description:
        "Creates or updates an ExpressRoute gateway in a specified resource group (PUT .../expressRouteGateways/{expressRouteGatewayName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
      operationId: "ExpressRouteGateways_CreateOrUpdate",
      inputSchema: gatewayBodySchema,
      handler: (input) =>
        run(gatewayBodySchema, input, async (parsed): Promise<ExpressRouteGateway> =>
          client.expressRouteGatewaysCreateOrUpdate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.expressRouteGatewayName,
            parsed.body
          )
        ),
    },
    {
      name: "express_route_connections_list",
      description:
        "Lists the ExpressRoute connections of a gateway (GET .../expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections",
      operationId: "ExpressRouteConnections_List",
      inputSchema: gatewaySchemaObject,
      handler: (input) =>
        run(gatewaySchemaObject, input, async (parsed) =>
          client.expressRouteConnectionsList(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.expressRouteGatewayName
          )
        ),
    },
    {
      name: "express_route_connections_delete",
      description:
        "Deletes a connection to an ExpressRoute circuit (DELETE .../expressRouteConnections/{connectionName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
      operationId: "ExpressRouteConnections_Delete",
      inputSchema: connectionSchemaObject,
      handler: (input) =>
        run(connectionSchemaObject, input, async (parsed) => {
          await client.expressRouteConnectionsDelete(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.expressRouteGatewayName,
            parsed.connectionName
          );
          return { deleted: parsed.connectionName };
        }),
    },
    {
      name: "express_route_connections_get",
      description:
        "Gets the specified ExpressRouteConnection (GET .../expressRouteConnections/{connectionName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
      operationId: "ExpressRouteConnections_Get",
      inputSchema: connectionSchemaObject,
      handler: (input) =>
        run(connectionSchemaObject, input, async (parsed): Promise<ExpressRouteConnection> =>
          client.expressRouteConnectionsGet(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.expressRouteGatewayName,
            parsed.connectionName
          )
        ),
    },
    {
      name: "express_route_connections_create_or_update",
      description:
        "Creates a connection between an ExpressRoute gateway and an ExpressRoute circuit (PUT .../expressRouteConnections/{connectionName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
      operationId: "ExpressRouteConnections_CreateOrUpdate",
      inputSchema: connectionBodySchema,
      handler: (input) =>
        run(connectionBodySchema, input, async (parsed): Promise<ExpressRouteConnection> =>
          client.expressRouteConnectionsCreateOrUpdate(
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

export type { ClientOptions };
