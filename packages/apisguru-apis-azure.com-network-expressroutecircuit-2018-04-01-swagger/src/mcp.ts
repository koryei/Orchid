import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitAuthorization,
  type ExpressRouteCircuitConnection,
  type ExpressRouteCircuitPeering,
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

/** Semantic MCP server exposing every operation of the ExpressRouteCircuit API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2018-04-01-swagger";
const SERVER_VERSION = "2018-04-01";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const circuitName = z.string().min(1).describe("The name of the express route circuit.");
const authorizationName = z.string().min(1).describe("The name of the authorization.");
const peeringName = z.string().min(1).describe("The name of the peering.");
const connectionName = z.string().min(1).describe("The name of the express route circuit connection.");
const devicePath = z.string().min(1).describe("The path of the device.");

const tagsObjectSchema: z.ZodType<TagsObject> = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const circuitSchema: z.ZodType<ExpressRouteCircuit> = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    tags: z.record(z.string()).optional(),
    sku: z
      .object({
        name: z.string().optional(),
        tier: z.enum(["Standard", "Premium"]).optional(),
        family: z.enum(["UnlimitedData", "MeteredData"]).optional(),
      })
      .strict()
      .optional(),
    properties: z
      .object({
        allowClassicOperations: z.boolean().optional(),
        circuitProvisioningState: z.string().optional(),
        gatewayManagerEtag: z.string().optional(),
        provisioningState: z.string().optional(),
        serviceKey: z.string().optional(),
        serviceProviderNotes: z.string().optional(),
        serviceProviderProvisioningState: z
          .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
          .optional(),
        serviceProviderProperties: z
          .object({
            serviceProviderName: z.string().optional(),
            peeringLocation: z.string().optional(),
            bandwidthInMbps: z.number().int().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const authorizationSchema: z.ZodType<ExpressRouteCircuitAuthorization> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        authorizationKey: z.string().optional(),
        authorizationUseStatus: z.enum(["Available", "InUse"]).optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const peeringSchema: z.ZodType<ExpressRouteCircuitPeering> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        azureASN: z.number().int().optional(),
        peerASN: z.number().int().min(1).max(4294967295).optional(),
        peeringType: z.enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"]).optional(),
        state: z.enum(["Disabled", "Enabled"]).optional(),
        vlanId: z.number().int().optional(),
        primaryAzurePort: z.string().optional(),
        secondaryAzurePort: z.string().optional(),
        primaryPeerAddressPrefix: z.string().optional(),
        secondaryPeerAddressPrefix: z.string().optional(),
        sharedKey: z.string().optional(),
        gatewayManagerEtag: z.string().optional(),
        lastModifiedBy: z.string().optional(),
        provisioningState: z.string().optional(),
        microsoftPeeringConfig: z
          .object({
            advertisedPublicPrefixes: z.array(z.string()).optional(),
            advertisedCommunities: z.array(z.string()).optional(),
            advertisedPublicPrefixesState: z
              .enum(["NotConfigured", "Configuring", "Configured", "ValidationNeeded"])
              .optional(),
            customerASN: z.number().int().optional(),
            legacyMode: z.number().int().optional(),
            routingRegistryName: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const connectionSchema: z.ZodType<ExpressRouteCircuitConnection> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        addressPrefix: z.string().optional(),
        authorizationKey: z.string().optional(),
        expressRouteCircuitPeering: z.object({ id: z.string().optional() }).strict().optional(),
        peerExpressRouteCircuitPeering: z.object({ id: z.string().optional() }).strict().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const emptySchema = z.object({}).strict();

/** Derive the MCP tool name from an OpenAPI operationId. */
export function toolNameFor(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}

/** Look up the endpoint descriptor for a known operationId. */
function endpointFor(operationId: string): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operationId: ${operationId}`);
  }
  return found;
}

function textResult(data: unknown): McpToolResult {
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

function defineTool<Schema extends z.ZodTypeAny, Out>(
  meta: { operationId: string; description: string; inputSchema: Schema },
  execute: (input: z.infer<Schema>) => Promise<Out>
): McpTool<Schema> {
  const endpoint = endpointFor(meta.operationId);
  return {
    name: toolNameFor(meta.operationId),
    description: meta.description,
    method: endpoint.method,
    path: endpoint.path,
    operationId: meta.operationId,
    inputSchema: meta.inputSchema,
    handler: (input: unknown) => run(meta.inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(
      {
        operationId: "ExpressRouteCircuits_ListAll",
        description: "Gets all the express route circuits in a subscription.",
        inputSchema: z.object({ subscriptionId }).strict(),
      },
      async (p) => client.listAllExpressRouteCircuits(p.subscriptionId)
    ),
    defineTool(
      {
        operationId: "ExpressRouteServiceProviders_List",
        description: "Gets all the available express route service providers.",
        inputSchema: z.object({ subscriptionId }).strict(),
      },
      async (p) => client.listExpressRouteServiceProviders(p.subscriptionId)
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuits_List",
        description: "Gets all the express route circuits in a resource group.",
        inputSchema: z.object({ subscriptionId, resourceGroupName }).strict(),
      },
      async (p) => client.listExpressRouteCircuits(p.subscriptionId, p.resourceGroupName)
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuits_Delete",
        description: "Deletes the specified express route circuit.",
        inputSchema: z.object({ subscriptionId, resourceGroupName, circuitName }).strict(),
      },
      async (p) => {
        await client.deleteExpressRouteCircuit(p.subscriptionId, p.resourceGroupName, p.circuitName);
        return { deleted: true, circuitName: p.circuitName };
      }
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuits_Get",
        description: "Gets information about the specified express route circuit.",
        inputSchema: z.object({ subscriptionId, resourceGroupName, circuitName }).strict(),
      },
      async (p) => client.getExpressRouteCircuit(p.subscriptionId, p.resourceGroupName, p.circuitName)
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuits_UpdateTags",
        description: "Updates an express route circuit tags.",
        inputSchema: z.object({ subscriptionId, resourceGroupName, circuitName, body: tagsObjectSchema }).strict(),
      },
      async (p) =>
        client.updateExpressRouteCircuitTags(p.subscriptionId, p.resourceGroupName, p.circuitName, p.body)
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuits_CreateOrUpdate",
        description: "Creates or updates an express route circuit.",
        inputSchema: z.object({ subscriptionId, resourceGroupName, circuitName, body: circuitSchema }).strict(),
      },
      async (p) =>
        client.createOrUpdateExpressRouteCircuit(p.subscriptionId, p.resourceGroupName, p.circuitName, p.body)
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuitAuthorizations_List",
        description: "Gets all authorizations in an express route circuit.",
        inputSchema: z.object({ subscriptionId, resourceGroupName, circuitName }).strict(),
      },
      async (p) =>
        client.listExpressRouteCircuitAuthorizations(p.subscriptionId, p.resourceGroupName, p.circuitName)
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuitAuthorizations_Delete",
        description: "Deletes the specified authorization from the specified express route circuit.",
        inputSchema: z.object({ subscriptionId, resourceGroupName, circuitName, authorizationName }).strict(),
      },
      async (p) => {
        await client.deleteExpressRouteCircuitAuthorization(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.authorizationName
        );
        return { deleted: true, authorizationName: p.authorizationName };
      }
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuitAuthorizations_Get",
        description: "Gets the specified authorization from the specified express route circuit.",
        inputSchema: z.object({ subscriptionId, resourceGroupName, circuitName, authorizationName }).strict(),
      },
      async (p) =>
        client.getExpressRouteCircuitAuthorization(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.authorizationName
        )
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
        description: "Creates or updates an authorization in the specified express route circuit.",
        inputSchema: z
          .object({ subscriptionId, resourceGroupName, circuitName, authorizationName, body: authorizationSchema })
          .strict(),
      },
      async (p) =>
        client.createOrUpdateExpressRouteCircuitAuthorization(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.authorizationName,
          p.body
        )
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuitPeerings_List",
        description: "Gets all peerings in a specified express route circuit.",
        inputSchema: z.object({ subscriptionId, resourceGroupName, circuitName }).strict(),
      },
      async (p) => client.listExpressRouteCircuitPeerings(p.subscriptionId, p.resourceGroupName, p.circuitName)
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuitPeerings_Delete",
        description: "Deletes the specified peering from the specified express route circuit.",
        inputSchema: z.object({ subscriptionId, resourceGroupName, circuitName, peeringName }).strict(),
      },
      async (p) => {
        await client.deleteExpressRouteCircuitPeering(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.peeringName
        );
        return { deleted: true, peeringName: p.peeringName };
      }
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuitPeerings_Get",
        description: "Gets the specified peering for the express route circuit.",
        inputSchema: z.object({ subscriptionId, resourceGroupName, circuitName, peeringName }).strict(),
      },
      async (p) =>
        client.getExpressRouteCircuitPeering(p.subscriptionId, p.resourceGroupName, p.circuitName, p.peeringName)
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
        description: "Creates or updates a peering in the specified express route circuits.",
        inputSchema: z
          .object({ subscriptionId, resourceGroupName, circuitName, peeringName, body: peeringSchema })
          .strict(),
      },
      async (p) =>
        client.createOrUpdateExpressRouteCircuitPeering(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.peeringName,
          p.body
        )
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuits_ListArpTable",
        description: "Gets the currently advertised ARP table associated with the express route circuit.",
        inputSchema: z.object({ subscriptionId, resourceGroupName, circuitName, peeringName, devicePath }).strict(),
      },
      async (p) =>
        client.listExpressRouteCircuitArpTable(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.peeringName,
          p.devicePath
        )
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuitConnections_Delete",
        description: "Deletes the specified Express Route Circuit Connection from the specified express route circuit.",
        inputSchema: z
          .object({ subscriptionId, resourceGroupName, circuitName, peeringName, connectionName })
          .strict(),
      },
      async (p) => {
        await client.deleteExpressRouteCircuitConnection(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.peeringName,
          p.connectionName
        );
        return { deleted: true, connectionName: p.connectionName };
      }
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuitConnections_Get",
        description: "Gets the specified Express Route Circuit Connection from the specified express route circuit.",
        inputSchema: z
          .object({ subscriptionId, resourceGroupName, circuitName, peeringName, connectionName })
          .strict(),
      },
      async (p) =>
        client.getExpressRouteCircuitConnection(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.peeringName,
          p.connectionName
        )
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
        description: "Creates or updates a Express Route Circuit Connection in the specified express route circuits.",
        inputSchema: z
          .object({ subscriptionId, resourceGroupName, circuitName, peeringName, connectionName, body: connectionSchema })
          .strict(),
      },
      async (p) =>
        client.createOrUpdateExpressRouteCircuitConnection(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.peeringName,
          p.connectionName,
          p.body
        )
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuits_ListRoutesTable",
        description: "Gets the currently advertised routes table associated with the express route circuit.",
        inputSchema: z.object({ subscriptionId, resourceGroupName, circuitName, peeringName, devicePath }).strict(),
      },
      async (p) =>
        client.listExpressRouteCircuitRoutesTable(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.peeringName,
          p.devicePath
        )
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
        description: "Gets the currently advertised routes table summary associated with the express route circuit.",
        inputSchema: z.object({ subscriptionId, resourceGroupName, circuitName, peeringName, devicePath }).strict(),
      },
      async (p) =>
        client.listExpressRouteCircuitRoutesTableSummary(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.peeringName,
          p.devicePath
        )
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuits_GetPeeringStats",
        description: "Gets all stats from an express route circuit in a resource group.",
        inputSchema: z.object({ subscriptionId, resourceGroupName, circuitName, peeringName }).strict(),
      },
      async (p) =>
        client.getExpressRouteCircuitPeeringStats(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.peeringName
        )
    ),
    defineTool(
      {
        operationId: "ExpressRouteCircuits_GetStats",
        description: "Gets all the stats from an express route circuit in a resource group.",
        inputSchema: z.object({ subscriptionId, resourceGroupName, circuitName }).strict(),
      },
      async (p) => client.getExpressRouteCircuitStats(p.subscriptionId, p.resourceGroupName, p.circuitName)
    ),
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

export { emptySchema };
export type { ClientOptions };
