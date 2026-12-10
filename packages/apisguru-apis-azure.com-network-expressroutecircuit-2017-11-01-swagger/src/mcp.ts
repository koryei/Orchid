import { z } from "zod";
import {
  ExpressRouteCircuitClient,
  type ClientOptions,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitAuthorization,
  type ExpressRouteCircuitPeering,
} from "./client.js";

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const NETWORK_PATH = "/providers/Microsoft.Network";
const CIRCUIT_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}${NETWORK_PATH}/expressRouteCircuits/{circuitName}`;

export const SubscriptionInput = z
  .object({
    subscriptionId: z.string().min(1).describe("The Microsoft Azure subscription identifier."),
  })
  .strict();

export const ResourceGroupInput = SubscriptionInput.extend({
  resourceGroupName: z.string().min(1).describe("The name of the resource group."),
}).strict();

export const CircuitInput = ResourceGroupInput.extend({
  circuitName: z.string().min(1).describe("The name of the express route circuit."),
}).strict();

export const AuthorizationInput = CircuitInput.extend({
  authorizationName: z.string().min(1).describe("The name of the authorization."),
}).strict();

export const PeeringInput = CircuitInput.extend({
  peeringName: z.string().min(1).describe("The name of the peering."),
}).strict();

export const DevicePathInput = PeeringInput.extend({
  devicePath: z.string().min(1).describe("The path of the device."),
}).strict();

export const TagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const CircuitSkuSchema = z
  .object({
    name: z.string().optional(),
    tier: z.string().optional(),
    family: z.string().optional(),
  })
  .strict();

const CircuitPropertiesSchema = z
  .object({
    allowClassicOperations: z.boolean().optional(),
    circuitProvisioningState: z.string().optional(),
    serviceProviderProvisioningState: z.string().optional(),
    serviceProviderNotes: z.string().optional(),
    serviceKey: z.string().optional(),
    gatewayManagerEtag: z.string().optional(),
    serviceProviderProperties: z
      .object({
        serviceProviderName: z.string().optional(),
        peeringLocation: z.string().optional(),
        bandwidthInMbps: z.number().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const ExpressRouteCircuitBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    sku: CircuitSkuSchema.optional(),
    properties: CircuitPropertiesSchema.optional(),
  })
  .strict();

export const AuthorizationBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        authorizationKey: z.string().optional(),
        authorizationUseStatus: z.string().optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const PeeringBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        peeringType: z.string().optional(),
        state: z.string().optional(),
        azureASN: z.number().optional(),
        peerASN: z.number().optional(),
        primaryPeerAddressPrefix: z.string().optional(),
        secondaryPeerAddressPrefix: z.string().optional(),
        primaryAzurePort: z.string().optional(),
        secondaryAzurePort: z.string().optional(),
        sharedKey: z.string().optional(),
        vlanId: z.number().optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const CircuitTagsInput = CircuitInput.extend({ body: TagsObjectSchema }).strict();

export const CircuitBodyInput = CircuitInput.extend({
  body: ExpressRouteCircuitBodySchema,
}).strict();

export const AuthorizationBodyInput = AuthorizationInput.extend({
  body: AuthorizationBodySchema,
}).strict();

export const PeeringBodyInput = PeeringInput.extend({ body: PeeringBodySchema }).strict();

function defineTool<S extends z.ZodTypeAny>(config: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: S;
  options: ClientOptions;
  run: (client: ExpressRouteCircuitClient, input: z.infer<S>) => Promise<unknown>;
}): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: unknown): Promise<unknown> => {
      const parsed = config.inputSchema.parse(input) as z.infer<S>;
      const client = new ExpressRouteCircuitClient(config.options);
      return config.run(client, parsed);
    },
  };
}

export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  return [
    defineTool({
      name: "express_route_circuits_list_all",
      description: "Gets all the express route circuits in a subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_PATH}${NETWORK_PATH}/expressRouteCircuits`,
      operationId: "ExpressRouteCircuits_ListAll",
      inputSchema: SubscriptionInput,
      options,
      run: (client, input) => client.listAllCircuits(input),
    }),
    defineTool({
      name: "express_route_service_providers_list",
      description: "Gets all the available express route service providers.",
      method: "GET",
      path: `${SUBSCRIPTION_PATH}${NETWORK_PATH}/expressRouteServiceProviders`,
      operationId: "ExpressRouteServiceProviders_List",
      inputSchema: SubscriptionInput,
      options,
      run: (client, input) => client.listServiceProviders(input),
    }),
    defineTool({
      name: "express_route_circuits_list",
      description: "Gets all the express route circuits in a resource group.",
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}${NETWORK_PATH}/expressRouteCircuits`,
      operationId: "ExpressRouteCircuits_List",
      inputSchema: ResourceGroupInput,
      options,
      run: (client, input) => client.listCircuits(input),
    }),
    defineTool({
      name: "express_route_circuits_delete",
      description: "Deletes the specified express route circuit.",
      method: "DELETE",
      path: CIRCUIT_PATH,
      operationId: "ExpressRouteCircuits_Delete",
      inputSchema: CircuitInput,
      options,
      run: (client, input) => client.deleteCircuit(input),
    }),
    defineTool({
      name: "express_route_circuits_get",
      description: "Gets information about the specified express route circuit.",
      method: "GET",
      path: CIRCUIT_PATH,
      operationId: "ExpressRouteCircuits_Get",
      inputSchema: CircuitInput,
      options,
      run: (client, input) => client.getCircuit(input),
    }),
    defineTool({
      name: "express_route_circuits_update_tags",
      description: "Updates an express route circuit tags.",
      method: "PATCH",
      path: CIRCUIT_PATH,
      operationId: "ExpressRouteCircuits_UpdateTags",
      inputSchema: CircuitTagsInput,
      options,
      run: (client, input) =>
        client.updateCircuitTags(input, input.body) as Promise<ExpressRouteCircuit>,
    }),
    defineTool({
      name: "express_route_circuits_create_or_update",
      description: "Creates or updates an express route circuit.",
      method: "PUT",
      path: CIRCUIT_PATH,
      operationId: "ExpressRouteCircuits_CreateOrUpdate",
      inputSchema: CircuitBodyInput,
      options,
      run: (client, input) =>
        client.createOrUpdateCircuit(input, input.body) as Promise<ExpressRouteCircuit>,
    }),
    defineTool({
      name: "express_route_circuit_authorizations_list",
      description: "Gets all authorizations in an express route circuit.",
      method: "GET",
      path: `${CIRCUIT_PATH}/authorizations`,
      operationId: "ExpressRouteCircuitAuthorizations_List",
      inputSchema: CircuitInput,
      options,
      run: (client, input) => client.listAuthorizations(input),
    }),
    defineTool({
      name: "express_route_circuit_authorizations_delete",
      description: "Deletes the specified authorization from the specified express route circuit.",
      method: "DELETE",
      path: `${CIRCUIT_PATH}/authorizations/{authorizationName}`,
      operationId: "ExpressRouteCircuitAuthorizations_Delete",
      inputSchema: AuthorizationInput,
      options,
      run: (client, input) => client.deleteAuthorization(input),
    }),
    defineTool({
      name: "express_route_circuit_authorizations_get",
      description: "Gets the specified authorization from the specified express route circuit.",
      method: "GET",
      path: `${CIRCUIT_PATH}/authorizations/{authorizationName}`,
      operationId: "ExpressRouteCircuitAuthorizations_Get",
      inputSchema: AuthorizationInput,
      options,
      run: (client, input) => client.getAuthorization(input),
    }),
    defineTool({
      name: "express_route_circuit_authorizations_create_or_update",
      description: "Creates or updates an authorization in the specified express route circuit.",
      method: "PUT",
      path: `${CIRCUIT_PATH}/authorizations/{authorizationName}`,
      operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      inputSchema: AuthorizationBodyInput,
      options,
      run: (client, input) =>
        client.createOrUpdateAuthorization(
          input,
          input.body
        ) as Promise<ExpressRouteCircuitAuthorization>,
    }),
    defineTool({
      name: "express_route_circuit_peerings_list",
      description: "Gets all peerings in a specified express route circuit.",
      method: "GET",
      path: `${CIRCUIT_PATH}/peerings`,
      operationId: "ExpressRouteCircuitPeerings_List",
      inputSchema: CircuitInput,
      options,
      run: (client, input) => client.listPeerings(input),
    }),
    defineTool({
      name: "express_route_circuit_peerings_delete",
      description: "Deletes the specified peering from the specified express route circuit.",
      method: "DELETE",
      path: `${CIRCUIT_PATH}/peerings/{peeringName}`,
      operationId: "ExpressRouteCircuitPeerings_Delete",
      inputSchema: PeeringInput,
      options,
      run: (client, input) => client.deletePeering(input),
    }),
    defineTool({
      name: "express_route_circuit_peerings_get",
      description: "Gets the specified peering from the specified express route circuit.",
      method: "GET",
      path: `${CIRCUIT_PATH}/peerings/{peeringName}`,
      operationId: "ExpressRouteCircuitPeerings_Get",
      inputSchema: PeeringInput,
      options,
      run: (client, input) => client.getPeering(input),
    }),
    defineTool({
      name: "express_route_circuit_peerings_create_or_update",
      description: "Creates or updates a peering in the specified express route circuits.",
      method: "PUT",
      path: `${CIRCUIT_PATH}/peerings/{peeringName}`,
      operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
      inputSchema: PeeringBodyInput,
      options,
      run: (client, input) =>
        client.createOrUpdatePeering(input, input.body) as Promise<ExpressRouteCircuitPeering>,
    }),
    defineTool({
      name: "express_route_circuits_list_arp_table",
      description:
        "Gets the currently advertised ARP table associated with the express route circuit in a resource group.",
      method: "POST",
      path: `${CIRCUIT_PATH}/peerings/{peeringName}/arpTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListArpTable",
      inputSchema: DevicePathInput,
      options,
      run: (client, input) => client.listArpTable(input),
    }),
    defineTool({
      name: "express_route_circuits_list_routes_table",
      description:
        "Gets the currently advertised routes table associated with the express route circuit in a resource group.",
      method: "POST",
      path: `${CIRCUIT_PATH}/peerings/{peeringName}/routeTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTable",
      inputSchema: DevicePathInput,
      options,
      run: (client, input) => client.listRoutesTable(input),
    }),
    defineTool({
      name: "express_route_circuits_list_routes_table_summary",
      description:
        "Gets the currently advertised routes table summary associated with the express route circuit in a resource group.",
      method: "POST",
      path: `${CIRCUIT_PATH}/peerings/{peeringName}/routeTablesSummary/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
      inputSchema: DevicePathInput,
      options,
      run: (client, input) => client.listRoutesTableSummary(input),
    }),
    defineTool({
      name: "express_route_circuits_get_peering_stats",
      description: "Gets all stats from an express route circuit in a resource group.",
      method: "GET",
      path: `${CIRCUIT_PATH}/peerings/{peeringName}/stats`,
      operationId: "ExpressRouteCircuits_GetPeeringStats",
      inputSchema: PeeringInput,
      options,
      run: (client, input) => client.getPeeringStats(input),
    }),
    defineTool({
      name: "express_route_circuits_get_stats",
      description: "Gets all the stats from an express route circuit in a resource group.",
      method: "GET",
      path: `${CIRCUIT_PATH}/stats`,
      operationId: "ExpressRouteCircuits_GetStats",
      inputSchema: CircuitInput,
      options,
      run: (client, input) => client.getCircuitStats(input),
    }),
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
