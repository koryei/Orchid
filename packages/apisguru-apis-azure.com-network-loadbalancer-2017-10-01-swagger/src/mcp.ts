import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackendAddressPool,
  type ClientOptions,
  type FrontendIPConfiguration,
  type InboundNatRule,
  type InboundNatRuleListResult,
  type LoadBalancer,
  type LoadBalancerBackendAddressPoolListResult,
  type LoadBalancerFrontendIPConfigurationListResult,
  type LoadBalancerListResult,
  type LoadBalancerLoadBalancingRuleListResult,
  type LoadBalancerProbeListResult,
  type LoadBalancingRule,
  type NetworkInterfaceListResult,
  type Probe,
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

/** Semantic MCP server exposing every operation of the load balancers API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2017-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers";
const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}";
const BACKEND_ADDRESS_POOLS_PATH = `${ITEM_PATH}/backendAddressPools`;
const BACKEND_ADDRESS_POOL_PATH = `${BACKEND_ADDRESS_POOLS_PATH}/{backendAddressPoolName}`;
const FRONTEND_IP_CONFIGURATIONS_PATH = `${ITEM_PATH}/frontendIPConfigurations`;
const FRONTEND_IP_CONFIGURATION_PATH = `${FRONTEND_IP_CONFIGURATIONS_PATH}/{frontendIPConfigurationName}`;
const INBOUND_NAT_RULES_PATH = `${ITEM_PATH}/inboundNatRules`;
const INBOUND_NAT_RULE_PATH = `${INBOUND_NAT_RULES_PATH}/{inboundNatRuleName}`;
const LOAD_BALANCING_RULES_PATH = `${ITEM_PATH}/loadBalancingRules`;
const LOAD_BALANCING_RULE_PATH = `${LOAD_BALANCING_RULES_PATH}/{loadBalancingRuleName}`;
const NETWORK_INTERFACES_PATH = `${ITEM_PATH}/networkInterfaces`;
const PROBES_PATH = `${ITEM_PATH}/probes`;
const PROBE_PATH = `${PROBES_PATH}/{probeName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API Version query parameter, e.g. 2017-10-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe(
    "The subscription credentials which uniquely identify the Microsoft Azure subscription. The subscription ID forms part of the URI for every service call."
  );

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group.");

const loadBalancerNameSchema = z.string().min(1).describe("The name of the load balancer.");

const expandSchema = z.string().optional().describe("Expands referenced resources.");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID.") })
  .describe("Reference to another subresource.");

const resourceSchema = z.object({
  id: z.string().optional().describe("Resource ID."),
  location: z.string().optional().describe("Resource location."),
  name: z.string().optional().describe("Resource name."),
  tags: z.record(z.string()).optional().describe("Resource tags."),
  type: z.string().optional().describe("Resource type."),
});

const backendAddressPoolSchema = z.object({
  etag: z.string().optional(),
  id: z.string().optional(),
  name: z.string().optional(),
  properties: z
    .object({
      backendIPConfigurations: z.array(subResourceSchema).optional(),
      loadBalancingRules: z.array(subResourceSchema).optional(),
      outboundNatRule: subResourceSchema.optional(),
      provisioningState: z.string().optional(),
    })
    .optional(),
});

const frontendIPConfigurationSchema = z.object({
  etag: z.string().optional(),
  id: z.string().optional(),
  name: z.string().optional(),
  properties: z
    .object({
      inboundNatPools: z.array(subResourceSchema).optional(),
      inboundNatRules: z.array(subResourceSchema).optional(),
      loadBalancingRules: z.array(subResourceSchema).optional(),
      outboundNatRules: z.array(subResourceSchema).optional(),
      privateIPAddress: z.string().optional(),
      privateIPAllocationMethod: z.string().optional(),
      provisioningState: z.string().optional(),
      publicIPAddress: z.record(z.unknown()).optional(),
      subnet: z.record(z.unknown()).optional(),
    })
    .optional(),
  zones: z.array(z.string()).optional(),
});

const inboundNatRuleSchema = z.object({
  etag: z.string().optional(),
  id: z.string().optional(),
  name: z.string().optional(),
  properties: z
    .object({
      backendIPConfiguration: z.record(z.unknown()).optional(),
      backendPort: z.number().int().optional(),
      enableFloatingIP: z.boolean().optional(),
      frontendIPConfiguration: subResourceSchema.optional(),
      frontendPort: z.number().int().optional(),
      idleTimeoutInMinutes: z.number().int().optional(),
      protocol: z.string().optional(),
      provisioningState: z.string().optional(),
    })
    .optional(),
});

const loadBalancingRuleSchema = z.object({
  etag: z.string().optional(),
  id: z.string().optional(),
  name: z.string().optional(),
  properties: z
    .object({
      backendAddressPool: subResourceSchema.optional(),
      backendPort: z.number().int().optional(),
      disableOutboundSnat: z.boolean().optional(),
      enableFloatingIP: z.boolean().optional(),
      frontendIPConfiguration: subResourceSchema.optional(),
      frontendPort: z.number().int().optional(),
      idleTimeoutInMinutes: z.number().int().optional(),
      loadDistribution: z.string().optional(),
      probe: subResourceSchema.optional(),
      protocol: z.string().optional(),
      provisioningState: z.string().optional(),
    })
    .optional(),
});

const probeSchema = z.object({
  etag: z.string().optional(),
  id: z.string().optional(),
  name: z.string().optional(),
  properties: z
    .object({
      intervalInSeconds: z.number().int().optional(),
      loadBalancingRules: z.array(subResourceSchema).optional(),
      numberOfProbes: z.number().int().optional(),
      port: z.number().int().optional(),
      protocol: z.string().optional(),
      provisioningState: z.string().optional(),
      requestPath: z.string().optional(),
    })
    .optional(),
});

const loadBalancerSchema = resourceSchema.extend({
  etag: z.string().optional(),
  properties: z
    .object({
      backendAddressPools: z.array(backendAddressPoolSchema).optional(),
      frontendIPConfigurations: z.array(frontendIPConfigurationSchema).optional(),
      inboundNatPools: z.array(z.record(z.unknown())).optional(),
      inboundNatRules: z.array(inboundNatRuleSchema).optional(),
      loadBalancingRules: z.array(loadBalancingRuleSchema).optional(),
      outboundNatRules: z.array(z.record(z.unknown())).optional(),
      probes: z.array(probeSchema).optional(),
      provisioningState: z.string().optional(),
      resourceGuid: z.string().optional(),
    })
    .optional(),
  sku: z.object({ name: z.string().optional() }).optional(),
});

const tagsObjectSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .describe("Tags object for patch operations.");

const subscriptionScopedSchema = z.object({
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
});

const resourceGroupScopedSchema = z.object({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  apiVersion: apiVersionSchema,
});

const loadBalancerScopedSchema = z.object({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  loadBalancerName: loadBalancerNameSchema,
  apiVersion: apiVersionSchema,
});

const backendAddressPoolScopedSchema = loadBalancerScopedSchema
  .extend({ backendAddressPoolName: z.string().min(1).describe("The name of the backend address pool.") })
  .strict();

const frontendIPConfigurationScopedSchema = loadBalancerScopedSchema
  .extend({
    frontendIPConfigurationName: z.string().min(1).describe("The name of the frontend IP configuration."),
  })
  .strict();

const inboundNatRuleScopedSchema = loadBalancerScopedSchema
  .extend({ inboundNatRuleName: z.string().min(1).describe("The name of the inbound nat rule.") })
  .strict();

const loadBalancingRuleScopedSchema = loadBalancerScopedSchema
  .extend({ loadBalancingRuleName: z.string().min(1).describe("The name of the load balancing rule.") })
  .strict();

const probeScopedSchema = loadBalancerScopedSchema
  .extend({ probeName: z.string().min(1).describe("The name of the probe.") })
  .strict();

const loadBalancersListAllSchema = subscriptionScopedSchema.strict();
const loadBalancersListSchema = resourceGroupScopedSchema.strict();
const loadBalancersDeleteSchema = loadBalancerScopedSchema.strict();
const loadBalancersGetSchema = loadBalancerScopedSchema.extend({ expand: expandSchema }).strict();
const loadBalancersUpdateTagsSchema = loadBalancerScopedSchema
  .extend({
    body: tagsObjectSchema.describe("Parameters supplied to update load balancer tags."),
  })
  .strict();
const loadBalancersCreateOrUpdateSchema = loadBalancerScopedSchema
  .extend({
    body: loadBalancerSchema.describe(
      "Parameters supplied to the create or update load balancer operation."
    ),
  })
  .strict();
const backendAddressPoolsListSchema = loadBalancerScopedSchema.strict();
const frontendIPConfigurationsListSchema = loadBalancerScopedSchema.strict();
const inboundNatRulesListSchema = loadBalancerScopedSchema.strict();
const inboundNatRulesDeleteSchema = inboundNatRuleScopedSchema;
const inboundNatRulesGetSchema = inboundNatRuleScopedSchema.extend({ expand: expandSchema });
const inboundNatRulesCreateOrUpdateSchema = inboundNatRuleScopedSchema.extend({
  body: inboundNatRuleSchema.describe(
    "Parameters supplied to the create or update inbound nat rule operation."
  ),
});
const loadBalancingRulesListSchema = loadBalancerScopedSchema.strict();
const networkInterfacesListSchema = loadBalancerScopedSchema.strict();
const probesListSchema = loadBalancerScopedSchema.strict();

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
      name: "load_balancers_list_all",
      description: `Gets all the load balancers in a subscription from GET ${LIST_ALL_PATH}.`,
      method: "GET",
      path: LIST_ALL_PATH,
      operationId: "LoadBalancers_ListAll",
      inputSchema: loadBalancersListAllSchema,
      handler: (input) =>
        run(loadBalancersListAllSchema, input, async (parsed): Promise<LoadBalancerListResult> =>
          client.loadBalancersListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancers_list",
      description: `Gets all the load balancers in a resource group from GET ${LIST_PATH}.`,
      method: "GET",
      path: LIST_PATH,
      operationId: "LoadBalancers_List",
      inputSchema: loadBalancersListSchema,
      handler: (input) =>
        run(loadBalancersListSchema, input, async (parsed): Promise<LoadBalancerListResult> =>
          client.loadBalancersList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancers_delete",
      description: `Deletes the specified load balancer via DELETE ${ITEM_PATH}.`,
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "LoadBalancers_Delete",
      inputSchema: loadBalancersDeleteSchema,
      handler: (input) =>
        run(loadBalancersDeleteSchema, input, async (parsed): Promise<null> => {
          await client.loadBalancersDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
    },
    {
      name: "load_balancers_get",
      description: `Gets the specified load balancer via GET ${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "LoadBalancers_Get",
      inputSchema: loadBalancersGetSchema,
      handler: (input) =>
        run(loadBalancersGetSchema, input, async (parsed): Promise<LoadBalancer> =>
          client.loadBalancersGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "load_balancers_update_tags",
      description: `Updates a load balancer tags via PATCH ${ITEM_PATH}.`,
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "LoadBalancers_UpdateTags",
      inputSchema: loadBalancersUpdateTagsSchema,
      handler: (input) =>
        run(loadBalancersUpdateTagsSchema, input, async (parsed): Promise<LoadBalancer> =>
          client.loadBalancersUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "load_balancers_create_or_update",
      description: `Creates or updates a load balancer via PUT ${ITEM_PATH}.`,
      method: "PUT",
      path: ITEM_PATH,
      operationId: "LoadBalancers_CreateOrUpdate",
      inputSchema: loadBalancersCreateOrUpdateSchema,
      handler: (input) =>
        run(loadBalancersCreateOrUpdateSchema, input, async (parsed): Promise<LoadBalancer> =>
          client.loadBalancersCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "load_balancer_backend_address_pools_list",
      description: `Gets all the load balancer backed address pools from GET ${BACKEND_ADDRESS_POOLS_PATH}.`,
      method: "GET",
      path: BACKEND_ADDRESS_POOLS_PATH,
      operationId: "LoadBalancerBackendAddressPools_List",
      inputSchema: backendAddressPoolsListSchema,
      handler: (input) =>
        run(
          backendAddressPoolsListSchema,
          input,
          async (parsed): Promise<LoadBalancerBackendAddressPoolListResult> =>
            client.loadBalancerBackendAddressPoolsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              loadBalancerName: parsed.loadBalancerName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "load_balancer_backend_address_pools_get",
      description: `Gets load balancer backend address pool from GET ${BACKEND_ADDRESS_POOL_PATH}.`,
      method: "GET",
      path: BACKEND_ADDRESS_POOL_PATH,
      operationId: "LoadBalancerBackendAddressPools_Get",
      inputSchema: backendAddressPoolScopedSchema,
      handler: (input) =>
        run(backendAddressPoolScopedSchema, input, async (parsed): Promise<BackendAddressPool> =>
          client.loadBalancerBackendAddressPoolsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            backendAddressPoolName: parsed.backendAddressPoolName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_list",
      description: `Gets all the load balancer frontend IP configurations from GET ${FRONTEND_IP_CONFIGURATIONS_PATH}.`,
      method: "GET",
      path: FRONTEND_IP_CONFIGURATIONS_PATH,
      operationId: "LoadBalancerFrontendIPConfigurations_List",
      inputSchema: frontendIPConfigurationsListSchema,
      handler: (input) =>
        run(
          frontendIPConfigurationsListSchema,
          input,
          async (parsed): Promise<LoadBalancerFrontendIPConfigurationListResult> =>
            client.loadBalancerFrontendIPConfigurationsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              loadBalancerName: parsed.loadBalancerName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_get",
      description: `Gets load balancer frontend IP configuration from GET ${FRONTEND_IP_CONFIGURATION_PATH}.`,
      method: "GET",
      path: FRONTEND_IP_CONFIGURATION_PATH,
      operationId: "LoadBalancerFrontendIPConfigurations_Get",
      inputSchema: frontendIPConfigurationScopedSchema,
      handler: (input) =>
        run(
          frontendIPConfigurationScopedSchema,
          input,
          async (parsed): Promise<FrontendIPConfiguration> =>
            client.loadBalancerFrontendIPConfigurationsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              loadBalancerName: parsed.loadBalancerName,
              frontendIPConfigurationName: parsed.frontendIPConfigurationName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "inbound_nat_rules_list",
      description: `Gets all the inbound nat rules in a load balancer from GET ${INBOUND_NAT_RULES_PATH}.`,
      method: "GET",
      path: INBOUND_NAT_RULES_PATH,
      operationId: "InboundNatRules_List",
      inputSchema: inboundNatRulesListSchema,
      handler: (input) =>
        run(inboundNatRulesListSchema, input, async (parsed): Promise<InboundNatRuleListResult> =>
          client.inboundNatRulesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "inbound_nat_rules_delete",
      description: `Deletes the specified load balancer inbound nat rule via DELETE ${INBOUND_NAT_RULE_PATH}.`,
      method: "DELETE",
      path: INBOUND_NAT_RULE_PATH,
      operationId: "InboundNatRules_Delete",
      inputSchema: inboundNatRulesDeleteSchema,
      handler: (input) =>
        run(inboundNatRulesDeleteSchema, input, async (parsed): Promise<null> => {
          await client.inboundNatRulesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            inboundNatRuleName: parsed.inboundNatRuleName,
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
    },
    {
      name: "inbound_nat_rules_get",
      description: `Gets the specified load balancer inbound nat rule via GET ${INBOUND_NAT_RULE_PATH}.`,
      method: "GET",
      path: INBOUND_NAT_RULE_PATH,
      operationId: "InboundNatRules_Get",
      inputSchema: inboundNatRulesGetSchema,
      handler: (input) =>
        run(inboundNatRulesGetSchema, input, async (parsed): Promise<InboundNatRule> =>
          client.inboundNatRulesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            inboundNatRuleName: parsed.inboundNatRuleName,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "inbound_nat_rules_create_or_update",
      description: `Creates or updates a load balancer inbound nat rule via PUT ${INBOUND_NAT_RULE_PATH}.`,
      method: "PUT",
      path: INBOUND_NAT_RULE_PATH,
      operationId: "InboundNatRules_CreateOrUpdate",
      inputSchema: inboundNatRulesCreateOrUpdateSchema,
      handler: (input) =>
        run(inboundNatRulesCreateOrUpdateSchema, input, async (parsed): Promise<InboundNatRule> =>
          client.inboundNatRulesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            inboundNatRuleName: parsed.inboundNatRuleName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_list",
      description: `Gets all the load balancing rules in a load balancer from GET ${LOAD_BALANCING_RULES_PATH}.`,
      method: "GET",
      path: LOAD_BALANCING_RULES_PATH,
      operationId: "LoadBalancerLoadBalancingRules_List",
      inputSchema: loadBalancingRulesListSchema,
      handler: (input) =>
        run(
          loadBalancingRulesListSchema,
          input,
          async (parsed): Promise<LoadBalancerLoadBalancingRuleListResult> =>
            client.loadBalancerLoadBalancingRulesList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              loadBalancerName: parsed.loadBalancerName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_get",
      description: `Gets the specified load balancer load balancing rule from GET ${LOAD_BALANCING_RULE_PATH}.`,
      method: "GET",
      path: LOAD_BALANCING_RULE_PATH,
      operationId: "LoadBalancerLoadBalancingRules_Get",
      inputSchema: loadBalancingRuleScopedSchema,
      handler: (input) =>
        run(loadBalancingRuleScopedSchema, input, async (parsed): Promise<LoadBalancingRule> =>
          client.loadBalancerLoadBalancingRulesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            loadBalancingRuleName: parsed.loadBalancingRuleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancer_network_interfaces_list",
      description: `Gets associated load balancer network interfaces from GET ${NETWORK_INTERFACES_PATH}.`,
      method: "GET",
      path: NETWORK_INTERFACES_PATH,
      operationId: "LoadBalancerNetworkInterfaces_List",
      inputSchema: networkInterfacesListSchema,
      handler: (input) =>
        run(
          networkInterfacesListSchema,
          input,
          async (parsed): Promise<NetworkInterfaceListResult> =>
            client.loadBalancerNetworkInterfacesList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              loadBalancerName: parsed.loadBalancerName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "load_balancer_probes_list",
      description: `Gets all the load balancer probes from GET ${PROBES_PATH}.`,
      method: "GET",
      path: PROBES_PATH,
      operationId: "LoadBalancerProbes_List",
      inputSchema: probesListSchema,
      handler: (input) =>
        run(probesListSchema, input, async (parsed): Promise<LoadBalancerProbeListResult> =>
          client.loadBalancerProbesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancer_probes_get",
      description: `Gets load balancer probe from GET ${PROBE_PATH}.`,
      method: "GET",
      path: PROBE_PATH,
      operationId: "LoadBalancerProbes_Get",
      inputSchema: probeScopedSchema,
      handler: (input) =>
        run(probeScopedSchema, input, async (parsed): Promise<Probe> =>
          client.loadBalancerProbesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            probeName: parsed.probeName,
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

const defaultClient = new OrchidClient();

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(defaultClient);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(defaultClient);

export type { ClientOptions };
