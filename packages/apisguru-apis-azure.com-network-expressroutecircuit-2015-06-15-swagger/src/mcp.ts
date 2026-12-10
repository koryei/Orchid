import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationListResult,
  type ClientOptions,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitAuthorization,
  type ExpressRouteCircuitListResult,
  type ExpressRouteCircuitPeering,
  type ExpressRouteCircuitPeeringListResult,
  type ExpressRouteCircuitsArpTableListResult,
  type ExpressRouteCircuitsRoutesTableListResult,
  type ExpressRouteCircuitsStatsListResult,
  type ExpressRouteServiceProviderListResult,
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

/** Semantic MCP server exposing every operation of the express route circuit API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2015-06-15-swagger";
const SERVER_VERSION = "0.0.1";

const CIRCUITS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits";
const PROVIDERS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders";
const RG_CIRCUITS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";
const CIRCUIT = `${RG_CIRCUITS}/{circuitName}`;
const AUTHORIZATIONS = `${CIRCUIT}/authorizations`;
const AUTHORIZATION = `${AUTHORIZATIONS}/{authorizationName}`;
const PEERINGS = `${CIRCUIT}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const circuitName = z.string().min(1).describe("The name of the express route circuit.");
const authorizationName = z.string().min(1).describe("The name of the authorization.");
const peeringName = z.string().min(1).describe("The name of the peering.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2015-06-15.");

const subscriptionScope = { subscriptionId, apiVersion };
const groupScope = { ...subscriptionScope, resourceGroupName };
const circuitScope = { ...groupScope, circuitName };
const authorizationScope = { ...circuitScope, authorizationName };
const peeringScope = { ...circuitScope, peeringName };

const skuSchema = z
  .object({
    name: z.string().optional().describe("The name of the SKU."),
    tier: z.enum(["Standard", "Premium"]).optional().describe("The tier of the SKU."),
    family: z.enum(["UnlimitedData", "MeteredData"]).optional().describe("The family of the SKU."),
  })
  .strict();

const serviceProviderPropertiesSchema = z
  .object({
    serviceProviderName: z.string().optional(),
    peeringLocation: z.string().optional(),
    bandwidthInMbps: z.number().int().optional(),
  })
  .strict();

const statsSchema = z
  .object({ bytesIn: z.number().int().optional(), bytesOut: z.number().int().optional() })
  .strict();

const peeringConfigSchema = z
  .object({
    advertisedPublicPrefixes: z.array(z.string()).optional(),
    advertisedPublicPrefixesState: z
      .enum(["NotConfigured", "Configuring", "Configured", "ValidationNeeded"])
      .optional(),
    customerASN: z.number().int().optional(),
    routingRegistryName: z.string().optional(),
  })
  .strict();

const authorizationPropertiesSchema = z
  .object({
    authorizationKey: z.string().optional().describe("The authorization key."),
    authorizationUseStatus: z.enum(["Available", "InUse"]).optional(),
    provisioningState: z.string().optional(),
  })
  .strict();

const peeringPropertiesSchema = z
  .object({
    peeringType: z.enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"]).optional(),
    state: z.enum(["Disabled", "Enabled"]).optional(),
    azureASN: z.number().int().optional(),
    peerASN: z.number().int().optional(),
    primaryPeerAddressPrefix: z.string().optional(),
    secondaryPeerAddressPrefix: z.string().optional(),
    primaryAzurePort: z.string().optional(),
    secondaryAzurePort: z.string().optional(),
    sharedKey: z.string().optional(),
    vlanId: z.number().int().optional(),
    microsoftPeeringConfig: peeringConfigSchema.optional(),
    stats: statsSchema.optional(),
    provisioningState: z.string().optional(),
  })
  .strict();

const authorizationSchema = z
  .object({
    id: z.string().optional().describe("Resource Identifier."),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: authorizationPropertiesSchema.optional(),
  })
  .strict();

const peeringSchema = z
  .object({
    id: z.string().optional().describe("Resource Identifier."),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: peeringPropertiesSchema.optional(),
  })
  .strict();

const circuitPropertiesSchema = z
  .object({
    circuitProvisioningState: z.string().optional(),
    serviceProviderProvisioningState: z
      .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
      .optional(),
    authorizations: z.array(authorizationSchema).optional(),
    peerings: z.array(peeringSchema).optional(),
    serviceKey: z.string().optional(),
    serviceProviderNotes: z.string().optional(),
    serviceProviderProperties: serviceProviderPropertiesSchema.optional(),
    provisioningState: z.string().optional(),
  })
  .strict();

const circuitSchema = z
  .object({
    id: z.string().optional().describe("Resource Identifier."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    etag: z.string().optional(),
    sku: skuSchema.optional(),
    properties: circuitPropertiesSchema.optional(),
  })
  .strict();

const circuitListSchema = z.object({ ...groupScope }).strict();
const circuitCrudSchema = z.object({ ...circuitScope }).strict();
const circuitPutSchema = z.object({ ...circuitScope, body: circuitSchema }).strict();
const authorizationCrudSchema = z.object({ ...authorizationScope }).strict();
const authorizationPutSchema = z.object({ ...authorizationScope, body: authorizationSchema }).strict();
const peeringCrudSchema = z.object({ ...peeringScope }).strict();
const peeringPutSchema = z.object({ ...peeringScope, body: peeringSchema }).strict();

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

function defineTool<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: (input) => run(inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(
      "express_route_circuits_list_all",
      `Gets all the express route circuits in a subscription from GET ${CIRCUITS}.`,
      "GET",
      CIRCUITS,
      "ExpressRouteCircuits_ListAll",
      z.object({ ...subscriptionScope }).strict(),
      (parsed): Promise<ExpressRouteCircuitListResult> =>
        client.expressRouteCircuitsListAll({
          subscriptionId: parsed.subscriptionId,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      "express_route_service_providers_list",
      `Gets all the available express route service providers from GET ${PROVIDERS}.`,
      "GET",
      PROVIDERS,
      "ExpressRouteServiceProviders_List",
      z.object({ ...subscriptionScope }).strict(),
      (parsed): Promise<ExpressRouteServiceProviderListResult> =>
        client.expressRouteServiceProvidersList({
          subscriptionId: parsed.subscriptionId,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      "express_route_circuits_list",
      `Gets all the express route circuits in a resource group from GET ${RG_CIRCUITS}.`,
      "GET",
      RG_CIRCUITS,
      "ExpressRouteCircuits_List",
      circuitListSchema,
      (parsed): Promise<ExpressRouteCircuitListResult> =>
        client.expressRouteCircuitsList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      "express_route_circuits_delete",
      `Deletes the specified express route circuit from DELETE ${CIRCUIT}.`,
      "DELETE",
      CIRCUIT,
      "ExpressRouteCircuits_Delete",
      circuitCrudSchema,
      (parsed): Promise<void> =>
        client.expressRouteCircuitsDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          circuitName: parsed.circuitName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      "express_route_circuits_get",
      `Gets information about the specified express route circuit from GET ${CIRCUIT}.`,
      "GET",
      CIRCUIT,
      "ExpressRouteCircuits_Get",
      circuitCrudSchema,
      (parsed): Promise<ExpressRouteCircuit> =>
        client.expressRouteCircuitsGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          circuitName: parsed.circuitName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      "express_route_circuits_create_or_update",
      `Creates or updates an express route circuit from PUT ${CIRCUIT}.`,
      "PUT",
      CIRCUIT,
      "ExpressRouteCircuits_CreateOrUpdate",
      circuitPutSchema,
      (parsed): Promise<ExpressRouteCircuit> =>
        client.expressRouteCircuitsCreateOrUpdate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          circuitName: parsed.circuitName,
          apiVersion: parsed.apiVersion,
          body: parsed.body as ExpressRouteCircuit,
        })
    ),
    defineTool(
      "express_route_circuits_list_arp_table",
      `Retrieves the currently advertised arp table of a circuit from GET ${CIRCUIT}/arpTable.`,
      "GET",
      `${CIRCUIT}/arpTable`,
      "ExpressRouteCircuits_ListArpTable",
      circuitCrudSchema,
      (parsed): Promise<ExpressRouteCircuitsArpTableListResult> =>
        client.expressRouteCircuitsListArpTable({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          circuitName: parsed.circuitName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      "express_route_circuit_authorizations_list",
      `Gets all authorizations in an express route circuit from GET ${AUTHORIZATIONS}.`,
      "GET",
      AUTHORIZATIONS,
      "ExpressRouteCircuitAuthorizations_List",
      circuitCrudSchema,
      (parsed): Promise<AuthorizationListResult> =>
        client.expressRouteCircuitAuthorizationsList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          circuitName: parsed.circuitName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      "express_route_circuit_authorizations_delete",
      `Deletes the specified authorization from the circuit via DELETE ${AUTHORIZATION}.`,
      "DELETE",
      AUTHORIZATION,
      "ExpressRouteCircuitAuthorizations_Delete",
      authorizationCrudSchema,
      (parsed): Promise<void> =>
        client.expressRouteCircuitAuthorizationsDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          circuitName: parsed.circuitName,
          authorizationName: parsed.authorizationName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      "express_route_circuit_authorizations_get",
      `Gets the specified authorization from the circuit via GET ${AUTHORIZATION}.`,
      "GET",
      AUTHORIZATION,
      "ExpressRouteCircuitAuthorizations_Get",
      authorizationCrudSchema,
      (parsed): Promise<ExpressRouteCircuitAuthorization> =>
        client.expressRouteCircuitAuthorizationsGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          circuitName: parsed.circuitName,
          authorizationName: parsed.authorizationName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      "express_route_circuit_authorizations_create_or_update",
      `Creates or updates an authorization in the circuit via PUT ${AUTHORIZATION}.`,
      "PUT",
      AUTHORIZATION,
      "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      authorizationPutSchema,
      (parsed): Promise<ExpressRouteCircuitAuthorization> =>
        client.expressRouteCircuitAuthorizationsCreateOrUpdate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          circuitName: parsed.circuitName,
          authorizationName: parsed.authorizationName,
          apiVersion: parsed.apiVersion,
          body: parsed.body as ExpressRouteCircuitAuthorization,
        })
    ),
    defineTool(
      "express_route_circuit_peerings_list",
      `Gets all peerings in a specified express route circuit from GET ${PEERINGS}.`,
      "GET",
      PEERINGS,
      "ExpressRouteCircuitPeerings_List",
      circuitCrudSchema,
      (parsed): Promise<ExpressRouteCircuitPeeringListResult> =>
        client.expressRouteCircuitPeeringsList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          circuitName: parsed.circuitName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      "express_route_circuit_peerings_delete",
      `Deletes the specified peering from the circuit via DELETE ${PEERING}.`,
      "DELETE",
      PEERING,
      "ExpressRouteCircuitPeerings_Delete",
      peeringCrudSchema,
      (parsed): Promise<void> =>
        client.expressRouteCircuitPeeringsDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          circuitName: parsed.circuitName,
          peeringName: parsed.peeringName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      "express_route_circuit_peerings_get",
      `Gets the specified peering from the circuit via GET ${PEERING}.`,
      "GET",
      PEERING,
      "ExpressRouteCircuitPeerings_Get",
      peeringCrudSchema,
      (parsed): Promise<ExpressRouteCircuitPeering> =>
        client.expressRouteCircuitPeeringsGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          circuitName: parsed.circuitName,
          peeringName: parsed.peeringName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      "express_route_circuit_peerings_create_or_update",
      `Creates or updates a peering in the circuit via PUT ${PEERING}.`,
      "PUT",
      PEERING,
      "ExpressRouteCircuitPeerings_CreateOrUpdate",
      peeringPutSchema,
      (parsed): Promise<ExpressRouteCircuitPeering> =>
        client.expressRouteCircuitPeeringsCreateOrUpdate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          circuitName: parsed.circuitName,
          peeringName: parsed.peeringName,
          apiVersion: parsed.apiVersion,
          body: parsed.body as ExpressRouteCircuitPeering,
        })
    ),
    defineTool(
      "express_route_circuits_list_routes_table",
      `Retrieves the currently advertised routes table of a circuit from GET ${CIRCUIT}/routesTable.`,
      "GET",
      `${CIRCUIT}/routesTable`,
      "ExpressRouteCircuits_ListRoutesTable",
      circuitCrudSchema,
      (parsed): Promise<ExpressRouteCircuitsRoutesTableListResult> =>
        client.expressRouteCircuitsListRoutesTable({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          circuitName: parsed.circuitName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      "express_route_circuits_list_stats",
      `Retrieves all the stats from an express route circuit in a resource group from GET ${CIRCUIT}/stats.`,
      "GET",
      `${CIRCUIT}/stats`,
      "ExpressRouteCircuits_ListStats",
      circuitCrudSchema,
      (parsed): Promise<ExpressRouteCircuitsStatsListResult> =>
        client.expressRouteCircuitsListStats({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          circuitName: parsed.circuitName,
          apiVersion: parsed.apiVersion,
        })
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

export type { ClientOptions };
