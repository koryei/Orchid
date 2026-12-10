import { z } from "zod";
import {
  ApiError,
  ExpressRouteCircuitClient,
  type AuthorizationListResult,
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

/** Semantic MCP server exposing every operation of the ExpressRoute API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const NETWORK = "/providers/Microsoft.Network";
const RG = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const CIRCUITS = `${RG}${NETWORK}/expressRouteCircuits`;
const CIRCUIT = `${CIRCUITS}/{circuitName}`;
const AUTHORIZATIONS = `${CIRCUIT}/authorizations`;
const AUTHORIZATION = `${AUTHORIZATIONS}/{authorizationName}`;
const PEERINGS = `${CIRCUIT}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-01-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const circuitNameSchema = z.string().min(1).describe("The name of the ExpressRoute circuit");

const authorizationNameSchema = z
  .string()
  .min(1)
  .describe("The name of the ExpressRoute circuit authorization");

const peeringNameSchema = z.string().min(1).describe("The name of the ExpressRoute circuit peering");

const devicePathSchema = z
  .string()
  .min(1)
  .describe("The path of the device");

const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Resource tags to merge onto the circuit");

const circuitBodySchema = z
  .object({
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    sku: z
      .object({
        name: z.string().optional().describe("The SKU name"),
        tier: z.enum(["Standard", "Premium"]).optional().describe("The SKU tier"),
        family: z.enum(["UnlimitedData", "MeteredData"]).optional().describe("The SKU family"),
      })
      .strict()
      .optional()
      .describe("Contains SKU in an ExpressRouteCircuit"),
    properties: z
      .object({
        allowClassicOperations: z.boolean().optional().describe("Allow classic operations"),
        circuitProvisioningState: z.string().optional().describe("The circuit provisioning state"),
        serviceKey: z.string().optional().describe("The service key"),
        serviceProviderNotes: z.string().optional().describe("The service provider notes"),
        serviceProviderProperties: z
          .object({
            serviceProviderName: z.string().optional().describe("The service provider name"),
            peeringLocation: z.string().optional().describe("The peering location"),
            bandwidthInMbps: z.number().int().optional().describe("Bandwidth in Mbps"),
          })
          .strict()
          .optional()
          .describe("Service provider properties"),
      })
      .strict()
      .optional()
      .describe("Properties of the ExpressRoute circuit"),
  })
  .strict();

const authorizationBodySchema = z
  .object({
    name: z.string().optional().describe("Name of the authorization"),
    properties: z
      .object({
        authorizationKey: z.string().optional().describe("The authorization key"),
        authorizationUseStatus: z
          .enum(["Available", "InUse"])
          .optional()
          .describe("Authorization use status"),
      })
      .strict()
      .optional()
      .describe("Properties of the authorization"),
  })
  .strict();

const peeringBodySchema = z
  .object({
    name: z.string().optional().describe("Name of the peering"),
    properties: z
      .object({
        peeringType: z
          .enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"])
          .optional()
          .describe("The peering type"),
        state: z.enum(["Disabled", "Enabled"]).optional().describe("The state of peering"),
        vlanId: z.number().int().optional().describe("The VLAN ID"),
        peerASN: z.number().int().min(1).optional().describe("The peer ASN"),
        primaryPeerAddressPrefix: z.string().optional().describe("The primary address prefix"),
        secondaryPeerAddressPrefix: z.string().optional().describe("The secondary address prefix"),
        sharedKey: z.string().optional().describe("The shared key"),
        primaryAzurePort: z.string().optional().describe("The primary port"),
        secondaryAzurePort: z.string().optional().describe("The secondary port"),
        microsoftPeeringConfig: z
          .object({
            advertisedPublicPrefixes: z.array(z.string()).optional().describe("Advertised public prefixes"),
            advertisedCommunities: z.array(z.string()).optional().describe("Advertised communities"),
            customerASN: z.number().int().optional().describe("The customer ASN"),
            routingRegistryName: z.string().optional().describe("The routing registry name"),
          })
          .strict()
          .optional()
          .describe("Specifies the peering configuration"),
      })
      .strict()
      .optional()
      .describe("Properties of the peering"),
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const circuitSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const authorizationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    authorizationName: authorizationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    peeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringTableSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    peeringName: peeringNameSchema,
    devicePath: devicePathSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const circuitTagsSchema = circuitSchema.extend({ tags: tagsSchema }).strict();
const circuitCreateSchema = circuitSchema.extend({ body: circuitBodySchema }).strict();
const authorizationCreateSchema = authorizationSchema.extend({ body: authorizationBodySchema }).strict();
const peeringCreateSchema = peeringSchema.extend({ body: peeringBodySchema }).strict();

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

type CallOptionsOf<P extends { apiVersion?: string }> = { apiVersion?: string };

function callOptions<P extends { apiVersion?: string }>(parsed: P): CallOptionsOf<P> {
  return parsed.apiVersion === undefined ? {} : { apiVersion: parsed.apiVersion };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ExpressRouteCircuitClient): readonly McpTool[] {
  return [
    {
      name: "express_route_circuits_list_all",
      description: "Gets all the express route circuits in a subscription.",
      method: "GET",
      path: `${SUBSCRIPTION}${NETWORK}/expressRouteCircuits`,
      operationId: "ExpressRouteCircuits_ListAll",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ExpressRouteCircuitListResult> =>
          client.expressRouteCircuitsListAll(parsed.subscriptionId, callOptions(parsed))
        ),
    },
    {
      name: "express_route_service_providers_list",
      description: "Gets all the available express route service providers.",
      method: "GET",
      path: `${SUBSCRIPTION}${NETWORK}/expressRouteServiceProviders`,
      operationId: "ExpressRouteServiceProviders_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<ExpressRouteServiceProviderListResult> =>
            client.expressRouteServiceProvidersList(parsed.subscriptionId, callOptions(parsed))
        ),
    },
    {
      name: "express_route_circuits_list",
      description: "Gets all the express route circuits in a resource group.",
      method: "GET",
      path: CIRCUITS,
      operationId: "ExpressRouteCircuits_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ExpressRouteCircuitListResult> =>
          client.expressRouteCircuitsList(parsed.subscriptionId, parsed.resourceGroupName, callOptions(parsed))
        ),
    },
    {
      name: "express_route_circuits_delete",
      description: "Deletes the specified express route circuit.",
      method: "DELETE",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_Delete",
      inputSchema: circuitSchema,
      handler: (input) =>
        run(circuitSchema, input, async (parsed): Promise<void> =>
          client.expressRouteCircuitsDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuits_get",
      description: "Gets information about the specified express route circuit.",
      method: "GET",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_Get",
      inputSchema: circuitSchema,
      handler: (input) =>
        run(circuitSchema, input, async (parsed): Promise<ExpressRouteCircuit> =>
          client.expressRouteCircuitsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuits_update_tags",
      description: "Updates an express route circuit tags.",
      method: "PATCH",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_UpdateTags",
      inputSchema: circuitTagsSchema,
      handler: (input) =>
        run(circuitTagsSchema, input, async (parsed): Promise<ExpressRouteCircuit> =>
          client.expressRouteCircuitsUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
            },
            parsed.tags === undefined ? {} : { tags: parsed.tags },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuits_create_or_update",
      description: "Creates or updates an express route circuit.",
      method: "PUT",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_CreateOrUpdate",
      inputSchema: circuitCreateSchema,
      handler: (input) =>
        run(circuitCreateSchema, input, async (parsed): Promise<ExpressRouteCircuit> =>
          client.expressRouteCircuitsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
            },
            parsed.body,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuit_authorizations_list",
      description: "Gets all authorizations in an express route circuit.",
      method: "GET",
      path: AUTHORIZATIONS,
      operationId: "ExpressRouteCircuitAuthorizations_List",
      inputSchema: circuitSchema,
      handler: (input) =>
        run(circuitSchema, input, async (parsed): Promise<AuthorizationListResult> =>
          client.expressRouteCircuitAuthorizationsList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuit_authorizations_delete",
      description: "Deletes the specified authorization from the specified express route circuit.",
      method: "DELETE",
      path: AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_Delete",
      inputSchema: authorizationSchema,
      handler: (input) =>
        run(authorizationSchema, input, async (parsed): Promise<void> =>
          client.expressRouteCircuitAuthorizationsDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              authorizationName: parsed.authorizationName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuit_authorizations_get",
      description: "Gets the specified authorization from the specified express route circuit.",
      method: "GET",
      path: AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_Get",
      inputSchema: authorizationSchema,
      handler: (input) =>
        run(authorizationSchema, input, async (parsed): Promise<ExpressRouteCircuitAuthorization> =>
          client.expressRouteCircuitAuthorizationsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              authorizationName: parsed.authorizationName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuit_authorizations_create_or_update",
      description: "Creates or updates an authorization in the specified express route circuit.",
      method: "PUT",
      path: AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      inputSchema: authorizationCreateSchema,
      handler: (input) =>
        run(
          authorizationCreateSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitAuthorization> =>
            client.expressRouteCircuitAuthorizationsCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                circuitName: parsed.circuitName,
                authorizationName: parsed.authorizationName,
              },
              parsed.body,
              callOptions(parsed)
            )
        ),
    },
    {
      name: "express_route_circuit_peerings_list",
      description: "Gets all peerings in a specified express route circuit.",
      method: "GET",
      path: PEERINGS,
      operationId: "ExpressRouteCircuitPeerings_List",
      inputSchema: circuitSchema,
      handler: (input) =>
        run(circuitSchema, input, async (parsed): Promise<ExpressRouteCircuitPeeringListResult> =>
          client.expressRouteCircuitPeeringsList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuit_peerings_delete",
      description: "Deletes the specified peering from the specified express route circuit.",
      method: "DELETE",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_Delete",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed): Promise<void> =>
          client.expressRouteCircuitPeeringsDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuit_peerings_get",
      description: "Gets the specified peering from the specified express route circuit.",
      method: "GET",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_Get",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed): Promise<ExpressRouteCircuitPeering> =>
          client.expressRouteCircuitPeeringsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuit_peerings_create_or_update",
      description: "Creates or updates a peering in the specified express route circuits.",
      method: "PUT",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
      inputSchema: peeringCreateSchema,
      handler: (input) =>
        run(peeringCreateSchema, input, async (parsed): Promise<ExpressRouteCircuitPeering> =>
          client.expressRouteCircuitPeeringsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
            },
            parsed.body,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuits_list_arp_table",
      description: "Gets the currently advertised ARP table associated with the express route circuit in a resource group.",
      method: "POST",
      path: `${PEERING}/arpTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListArpTable",
      inputSchema: peeringTableSchema,
      handler: (input) =>
        run(
          peeringTableSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitsArpTableListResult> =>
            client.expressRouteCircuitsListArpTable(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                circuitName: parsed.circuitName,
                peeringName: parsed.peeringName,
                devicePath: parsed.devicePath,
              },
              callOptions(parsed)
            )
        ),
    },
    {
      name: "express_route_circuits_list_routes_table",
      description: "Gets the currently advertised routes table associated with the express route circuit in a resource group.",
      method: "POST",
      path: `${PEERING}/routeTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTable",
      inputSchema: peeringTableSchema,
      handler: (input) =>
        run(
          peeringTableSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitsRoutesTableListResult> =>
            client.expressRouteCircuitsListRoutesTable(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                circuitName: parsed.circuitName,
                peeringName: parsed.peeringName,
                devicePath: parsed.devicePath,
              },
              callOptions(parsed)
            )
        ),
    },
    {
      name: "express_route_circuits_list_routes_table_summary",
      description: "Gets the currently advertised routes table summary associated with the express route circuit in a resource group.",
      method: "POST",
      path: `${PEERING}/routeTablesSummary/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
      inputSchema: peeringTableSchema,
      handler: (input) =>
        run(
          peeringTableSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> =>
            client.expressRouteCircuitsListRoutesTableSummary(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                circuitName: parsed.circuitName,
                peeringName: parsed.peeringName,
                devicePath: parsed.devicePath,
              },
              callOptions(parsed)
            )
        ),
    },
    {
      name: "express_route_circuits_get_peering_stats",
      description: "Gets all stats from an express route circuit in a resource group.",
      method: "GET",
      path: `${PEERING}/stats`,
      operationId: "ExpressRouteCircuits_GetPeeringStats",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed): Promise<ExpressRouteCircuitStats> =>
          client.expressRouteCircuitsGetPeeringStats(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuits_get_stats",
      description: "Gets all the stats from an express route circuit in a resource group.",
      method: "GET",
      path: `${CIRCUIT}/stats`,
      operationId: "ExpressRouteCircuits_GetStats",
      inputSchema: circuitSchema,
      handler: (input) =>
        run(circuitSchema, input, async (parsed): Promise<ExpressRouteCircuitStats> =>
          client.expressRouteCircuitsGetStats(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
            },
            callOptions(parsed)
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ExpressRouteCircuitClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ExpressRouteCircuitClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ExpressRouteCircuitClient());
