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
  type ExpressRouteCircuitStats,
  type ExpressRouteCircuitsArpTableListResult,
  type ExpressRouteCircuitsRoutesTableListResult,
  type ExpressRouteCircuitsRoutesTableSummaryListResult,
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

/** Semantic MCP server exposing every operation of the Azure ExpressRoute Circuit API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2016-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const NETWORK = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const CIRCUIT = `${NETWORK}/expressRouteCircuits/{circuitName}`;
const AUTHORIZATION = `${CIRCUIT}/authorizations/{authorizationName}`;
const PEERING = `${CIRCUIT}/peerings/{peeringName}`;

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
  .describe("Client API version override (defaults to 2016-09-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const circuitNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()_]+$/)
  .describe("The name of the express route circuit");

const authorizationNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()_]+$/)
  .describe("The name of the authorization");

const peeringNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()_]+$/)
  .describe("The name of the peering");

const devicePathSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[-\w.()_]+$/)
  .describe("The path of the device");

const subResourceSchema = z
  .object({ id: z.string().min(1).optional().describe("Resource ID") })
  .strict();

const circuitSchema = z
  .object({
    id: z.string().min(1).optional(),
    location: z.string().min(1).optional(),
    tags: z.record(z.string()).optional(),
    sku: z
      .object({
        name: z.string().min(1).optional(),
        tier: z.enum(["Standard", "Premium"]).optional(),
        family: z.enum(["UnlimitedData", "MeteredData"]).optional(),
      })
      .strict()
      .optional(),
    properties: z
      .object({
        allowClassicOperations: z.boolean().optional(),
        circuitProvisioningState: z.string().min(1).optional(),
        serviceProviderProvisioningState: z
          .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
          .optional(),
        serviceProviderNotes: z.string().optional(),
        serviceProviderProperties: z
          .object({
            serviceProviderName: z.string().min(1).optional(),
            peeringLocation: z.string().min(1).optional(),
            bandwidthInMbps: z.number().int().nonnegative().optional(),
          })
          .strict()
          .optional(),
        provisioningState: z.string().min(1).optional(),
        serviceKey: z.string().min(1).optional(),
        gatewayManagerEtag: z.string().min(1).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const authorizationSchema = z
  .object({
    id: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    properties: z
      .object({
        authorizationKey: z.string().min(1).optional(),
        authorizationUseStatus: z.enum(["Available", "InUse"]).optional(),
        provisioningState: z.string().min(1).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const peeringSchema = z
  .object({
    id: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    properties: z
      .object({
        peeringType: z.enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"]).optional(),
        state: z.enum(["Disabled", "Enabled"]).optional(),
        azureASN: z.number().int().optional(),
        peerASN: z.number().int().optional(),
        primaryPeerAddressPrefix: z.string().min(1).optional(),
        secondaryPeerAddressPrefix: z.string().min(1).optional(),
        primaryAzurePort: z.string().min(1).optional(),
        secondaryAzurePort: z.string().min(1).optional(),
        sharedKey: z.string().min(1).optional(),
        vlanId: z.number().int().optional(),
        microsoftPeeringConfig: z
          .object({
            advertisedPublicPrefixes: z.array(z.string()).optional(),
            advertisedPublicPrefixesState: z
              .enum(["NotConfigured", "Configuring", "Configured", "ValidationNeeded"])
              .optional(),
            customerASN: z.number().int().optional(),
            routingRegistryName: z.string().min(1).optional(),
          })
          .strict()
          .optional(),
        gatewayManagerEtag: z.string().min(1).optional(),
        lastModifiedBy: z.string().min(1).optional(),
      })
      .strict()
      .optional(),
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

const circuitKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const circuitBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    circuit: circuitSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const authorizationKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    authorizationName: authorizationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const authorizationBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    authorizationName: authorizationNameSchema,
    authorization: authorizationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    peeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    peeringName: peeringNameSchema,
    peering: peeringSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringDeviceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    peeringName: peeringNameSchema,
    devicePath: devicePathSchema,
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

function circuitParams(parsed: { resourceGroupName: string; circuitName: string }): {
  resourceGroupName: string;
  circuitName: string;
} {
  return { resourceGroupName: parsed.resourceGroupName, circuitName: parsed.circuitName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "express_route_circuits_list_all",
      description: "Gets all the express route circuits in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
      operationId: "ExpressRouteCircuits_ListAll",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitListResult> =>
            client.listAllCircuits({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_service_providers_list",
      description: "Gets all the available express route service providers.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
      operationId: "ExpressRouteServiceProviders_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<ExpressRouteServiceProviderListResult> =>
            client.listServiceProviders({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_circuits_list",
      description: "Gets all the express route circuits in a resource group.",
      method: "GET",
      path: `${NETWORK}/expressRouteCircuits`,
      operationId: "ExpressRouteCircuits_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(
          resourceGroupOnlySchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitListResult> =>
            client.listCircuits(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_circuits_delete",
      description: "Deletes the specified express route circuit (long running operation).",
      method: "DELETE",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_Delete",
      inputSchema: circuitKeySchema,
      handler: (input) =>
        run(circuitKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteCircuit(circuitParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "express_route_circuits_get",
      description: "Gets information about the specified express route circuit.",
      method: "GET",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_Get",
      inputSchema: circuitKeySchema,
      handler: (input) =>
        run(circuitKeySchema, input, async (parsed): Promise<ExpressRouteCircuit> =>
          client.getCircuit(circuitParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_circuits_create_or_update",
      description: "Creates or updates an express route circuit (long running operation).",
      method: "PUT",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_CreateOrUpdate",
      inputSchema: circuitBodySchema,
      handler: (input) =>
        run(circuitBodySchema, input, async (parsed): Promise<ExpressRouteCircuit> => {
          const body: ExpressRouteCircuit = parsed.circuit;
          return client.createOrUpdateCircuit(circuitParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "express_route_circuit_authorizations_list",
      description: "Gets all authorizations in an express route circuit.",
      method: "GET",
      path: `${CIRCUIT}/authorizations`,
      operationId: "ExpressRouteCircuitAuthorizations_List",
      inputSchema: circuitKeySchema,
      handler: (input) =>
        run(circuitKeySchema, input, async (parsed): Promise<AuthorizationListResult> =>
          client.listAuthorizations(circuitParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_circuit_authorizations_delete",
      description: "Deletes the specified authorization from the specified express route circuit (long running).",
      method: "DELETE",
      path: AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_Delete",
      inputSchema: authorizationKeySchema,
      handler: (input) =>
        run(authorizationKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteAuthorization(
            { ...circuitParams(parsed), authorizationName: parsed.authorizationName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "express_route_circuit_authorizations_get",
      description: "Gets the specified authorization from the specified express route circuit.",
      method: "GET",
      path: AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_Get",
      inputSchema: authorizationKeySchema,
      handler: (input) =>
        run(authorizationKeySchema, input, async (parsed): Promise<ExpressRouteCircuitAuthorization> =>
          client.getAuthorization(
            { ...circuitParams(parsed), authorizationName: parsed.authorizationName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuit_authorizations_create_or_update",
      description: "Creates or updates an authorization in the specified express route circuit (long running).",
      method: "PUT",
      path: AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      inputSchema: authorizationBodySchema,
      handler: (input) =>
        run(authorizationBodySchema, input, async (parsed): Promise<ExpressRouteCircuitAuthorization> => {
          const body: ExpressRouteCircuitAuthorization = parsed.authorization;
          return client.createOrUpdateAuthorization(
            { ...circuitParams(parsed), authorizationName: parsed.authorizationName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "express_route_circuit_peerings_list",
      description: "Gets all peerings in a specified express route circuit.",
      method: "GET",
      path: `${CIRCUIT}/peerings`,
      operationId: "ExpressRouteCircuitPeerings_List",
      inputSchema: circuitKeySchema,
      handler: (input) =>
        run(circuitKeySchema, input, async (parsed): Promise<ExpressRouteCircuitPeeringListResult> =>
          client.listPeerings(circuitParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_circuit_peerings_delete",
      description: "Deletes the specified peering from the specified express route circuit (long running).",
      method: "DELETE",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_Delete",
      inputSchema: peeringKeySchema,
      handler: (input) =>
        run(peeringKeySchema, input, async (parsed): Promise<null> => {
          await client.deletePeering(
            { ...circuitParams(parsed), peeringName: parsed.peeringName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "express_route_circuit_peerings_get",
      description: "Gets the specified peering from the specified express route circuit.",
      method: "GET",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_Get",
      inputSchema: peeringKeySchema,
      handler: (input) =>
        run(peeringKeySchema, input, async (parsed): Promise<ExpressRouteCircuitPeering> =>
          client.getPeering(
            { ...circuitParams(parsed), peeringName: parsed.peeringName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuit_peerings_create_or_update",
      description: "Creates or updates a peering in the specified express route circuit (long running).",
      method: "PUT",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
      inputSchema: peeringBodySchema,
      handler: (input) =>
        run(peeringBodySchema, input, async (parsed): Promise<ExpressRouteCircuitPeering> => {
          const body: ExpressRouteCircuitPeering = parsed.peering;
          return client.createOrUpdatePeering(
            { ...circuitParams(parsed), peeringName: parsed.peeringName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "express_route_circuits_list_arp_table",
      description: "Gets the currently advertised ARP table associated with the express route circuit (long running).",
      method: "POST",
      path: `${PEERING}/arpTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListArpTable",
      inputSchema: peeringDeviceSchema,
      handler: (input) =>
        run(peeringDeviceSchema, input, async (parsed): Promise<ExpressRouteCircuitsArpTableListResult> =>
          client.listArpTable(
            {
              ...circuitParams(parsed),
              peeringName: parsed.peeringName,
              devicePath: parsed.devicePath,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuits_list_routes_table",
      description: "Gets the currently advertised routes table associated with the express route circuit (long running).",
      method: "POST",
      path: `${PEERING}/routeTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTable",
      inputSchema: peeringDeviceSchema,
      handler: (input) =>
        run(peeringDeviceSchema, input, async (parsed): Promise<ExpressRouteCircuitsRoutesTableListResult> =>
          client.listRoutesTable(
            {
              ...circuitParams(parsed),
              peeringName: parsed.peeringName,
              devicePath: parsed.devicePath,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuits_list_routes_table_summary",
      description:
        "Gets the currently advertised routes table summary associated with the express route circuit (long running).",
      method: "POST",
      path: `${PEERING}/routeTablesSummary/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
      inputSchema: peeringDeviceSchema,
      handler: (input) =>
        run(
          peeringDeviceSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> =>
            client.listRoutesTableSummary(
              {
                ...circuitParams(parsed),
                peeringName: parsed.peeringName,
                devicePath: parsed.devicePath,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "express_route_circuits_get_peering_stats",
      description: "Gets all stats from an express route circuit peering in a resource group.",
      method: "GET",
      path: `${PEERING}/stats`,
      operationId: "ExpressRouteCircuits_GetPeeringStats",
      inputSchema: peeringKeySchema,
      handler: (input) =>
        run(peeringKeySchema, input, async (parsed): Promise<ExpressRouteCircuitStats> =>
          client.getPeeringStats(
            { ...circuitParams(parsed), peeringName: parsed.peeringName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuits_get_stats",
      description: "Gets all the stats from an express route circuit in a resource group.",
      method: "GET",
      path: `${CIRCUIT}/stats`,
      operationId: "ExpressRouteCircuits_GetStats",
      inputSchema: circuitKeySchema,
      handler: (input) =>
        run(circuitKeySchema, input, async (parsed): Promise<ExpressRouteCircuitStats> =>
          client.getCircuitStats(circuitParams(parsed), { apiVersion: parsed.apiVersion })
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
