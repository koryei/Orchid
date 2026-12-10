import { z } from "zod";
import {
  LoadBalancerClient,
  type BackendAddressPool,
  type ClientOptions,
  type FrontendIPConfiguration,
  type InboundNatPool,
  type InboundNatRule,
  type LoadBalancingRule,
  type OutboundNatRule,
  type Probe,
} from "./client.js";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const loadBalancerName = z.string().min(1).describe("The name of the load balancer.");
const name = z.string().min(1).describe("The name of the child resource.");
const expand = z.string().min(1).optional().describe("Expands referenced resources.");

const subResourceSchema = z.object({ id: z.string().optional() }).strict();

const tagsObjectSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict();

const loadBalancerSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    sku: z.object({ name: z.string().optional() }).strict().optional(),
    properties: z
      .object({
        backendAddressPools: z.array(z.custom<BackendAddressPool>()).optional(),
        frontendIPConfigurations: z.array(z.custom<FrontendIPConfiguration>()).optional(),
        inboundNatPools: z.array(z.custom<InboundNatPool>()).optional(),
        inboundNatRules: z.array(z.custom<InboundNatRule>()).optional(),
        loadBalancingRules: z.array(z.custom<LoadBalancingRule>()).optional(),
        outboundNatRules: z.array(z.custom<OutboundNatRule>()).optional(),
        probes: z.array(z.custom<Probe>()).optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const inboundNatRuleSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        backendIPConfiguration: subResourceSchema.optional(),
        backendPort: z.number().int().optional(),
        enableFloatingIP: z.boolean().optional(),
        frontendIPConfiguration: subResourceSchema.optional(),
        frontendPort: z.number().int().optional(),
        idleTimeoutInMinutes: z.number().int().optional(),
        protocol: z.string().optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const LoadBalancersListAllInput = z.object({ subscriptionId }).strict();
export const LoadBalancersListInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const LoadBalancersDeleteInput = z.object({ subscriptionId, resourceGroupName, loadBalancerName }).strict();
export const LoadBalancersGetInput = z
  .object({ subscriptionId, resourceGroupName, loadBalancerName, expand })
  .strict();
export const LoadBalancersUpdateTagsInput = z
  .object({ subscriptionId, resourceGroupName, loadBalancerName, body: tagsObjectSchema })
  .strict();
export const LoadBalancersCreateOrUpdateInput = z
  .object({ subscriptionId, resourceGroupName, loadBalancerName, body: loadBalancerSchema })
  .strict();
export const BackendAddressPoolsListInput = z.object({ subscriptionId, resourceGroupName, loadBalancerName }).strict();
export const BackendAddressPoolsGetInput = z
  .object({ subscriptionId, resourceGroupName, loadBalancerName, name })
  .strict();
export const FrontendIPConfigurationsListInput = z
  .object({ subscriptionId, resourceGroupName, loadBalancerName })
  .strict();
export const FrontendIPConfigurationsGetInput = z
  .object({ subscriptionId, resourceGroupName, loadBalancerName, name })
  .strict();
export const InboundNatRulesListInput = z.object({ subscriptionId, resourceGroupName, loadBalancerName }).strict();
export const InboundNatRulesDeleteInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    loadBalancerName,
    inboundNatRuleName: z.string().min(1).describe("The name of the inbound NAT rule."),
  })
  .strict();
export const InboundNatRulesGetInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    loadBalancerName,
    inboundNatRuleName: z.string().min(1).describe("The name of the inbound NAT rule."),
    expand,
  })
  .strict();
export const InboundNatRulesCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    loadBalancerName,
    inboundNatRuleName: z.string().min(1).describe("The name of the inbound NAT rule."),
    body: inboundNatRuleSchema,
  })
  .strict();
export const LoadBalancingRulesListInput = z.object({ subscriptionId, resourceGroupName, loadBalancerName }).strict();
export const LoadBalancingRulesGetInput = z
  .object({ subscriptionId, resourceGroupName, loadBalancerName, name })
  .strict();
export const NetworkInterfacesListInput = z.object({ subscriptionId, resourceGroupName, loadBalancerName }).strict();
export const ProbesListInput = z.object({ subscriptionId, resourceGroupName, loadBalancerName }).strict();
export const ProbesGetInput = z.object({ subscriptionId, resourceGroupName, loadBalancerName, name }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const LB_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new LoadBalancerClient(options);

  const listAll: McpTool<unknown, unknown> = {
    name: "load_balancers_list_all",
    description: "Gets all the load balancers in a subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers",
    operationId: "LoadBalancers_ListAll",
    inputSchema: LoadBalancersListAllInput,
    handler: async (input) => {
      const parsed = LoadBalancersListAllInput.parse(input);
      return client.listAll(parsed);
    },
  };

  const list: McpTool<unknown, unknown> = {
    name: "load_balancers_list",
    description: "Gets all the load balancers in a resource group.",
    method: "GET",
    path: LB_BASE,
    operationId: "LoadBalancers_List",
    inputSchema: LoadBalancersListInput,
    handler: async (input) => {
      const parsed = LoadBalancersListInput.parse(input);
      return client.list(parsed);
    },
  };

  const remove: McpTool<unknown, unknown> = {
    name: "load_balancers_delete",
    description: "Deletes the specified load balancer.",
    method: "DELETE",
    path: `${LB_BASE}/{loadBalancerName}`,
    operationId: "LoadBalancers_Delete",
    inputSchema: LoadBalancersDeleteInput,
    handler: async (input) => {
      const parsed = LoadBalancersDeleteInput.parse(input);
      await client.delete(parsed);
      return { deleted: true };
    },
  };

  const get: McpTool<unknown, unknown> = {
    name: "load_balancers_get",
    description: "Gets the specified load balancer.",
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}`,
    operationId: "LoadBalancers_Get",
    inputSchema: LoadBalancersGetInput,
    handler: async (input) => {
      const parsed = LoadBalancersGetInput.parse(input);
      return client.get(parsed);
    },
  };

  const updateTags: McpTool<unknown, unknown> = {
    name: "load_balancers_update_tags",
    description: "Updates a load balancer tags.",
    method: "PATCH",
    path: `${LB_BASE}/{loadBalancerName}`,
    operationId: "LoadBalancers_UpdateTags",
    inputSchema: LoadBalancersUpdateTagsInput,
    handler: async (input) => {
      const parsed = LoadBalancersUpdateTagsInput.parse(input);
      return client.updateTags(parsed);
    },
  };

  const createOrUpdate: McpTool<unknown, unknown> = {
    name: "load_balancers_create_or_update",
    description: "Creates or updates a load balancer.",
    method: "PUT",
    path: `${LB_BASE}/{loadBalancerName}`,
    operationId: "LoadBalancers_CreateOrUpdate",
    inputSchema: LoadBalancersCreateOrUpdateInput,
    handler: async (input) => {
      const parsed = LoadBalancersCreateOrUpdateInput.parse(input);
      return client.createOrUpdate(parsed);
    },
  };

  const backendPoolsList: McpTool<unknown, unknown> = {
    name: "backend_address_pools_list",
    description: "Gets all the load balancer backed address pools.",
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/backendAddressPools`,
    operationId: "LoadBalancerBackendAddressPools_List",
    inputSchema: BackendAddressPoolsListInput,
    handler: async (input) => {
      const parsed = BackendAddressPoolsListInput.parse(input);
      return client.listBackendAddressPools(parsed);
    },
  };

  const backendPoolsGet: McpTool<unknown, unknown> = {
    name: "backend_address_pools_get",
    description: "Gets load balancer backend address pool.",
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}`,
    operationId: "LoadBalancerBackendAddressPools_Get",
    inputSchema: BackendAddressPoolsGetInput,
    handler: async (input) => {
      const parsed = BackendAddressPoolsGetInput.parse(input);
      return client.getBackendAddressPool(parsed);
    },
  };

  const frontendList: McpTool<unknown, unknown> = {
    name: "frontend_ip_configurations_list",
    description: "Gets all the load balancer frontend IP configurations.",
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/frontendIPConfigurations`,
    operationId: "LoadBalancerFrontendIPConfigurations_List",
    inputSchema: FrontendIPConfigurationsListInput,
    handler: async (input) => {
      const parsed = FrontendIPConfigurationsListInput.parse(input);
      return client.listFrontendIPConfigurations(parsed);
    },
  };

  const frontendGet: McpTool<unknown, unknown> = {
    name: "frontend_ip_configurations_get",
    description: "Gets load balancer frontend IP configuration.",
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}`,
    operationId: "LoadBalancerFrontendIPConfigurations_Get",
    inputSchema: FrontendIPConfigurationsGetInput,
    handler: async (input) => {
      const parsed = FrontendIPConfigurationsGetInput.parse(input);
      return client.getFrontendIPConfiguration(parsed);
    },
  };

  const inboundList: McpTool<unknown, unknown> = {
    name: "inbound_nat_rules_list",
    description: "Gets all the inbound nat rules in a load balancer.",
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/inboundNatRules`,
    operationId: "InboundNatRules_List",
    inputSchema: InboundNatRulesListInput,
    handler: async (input) => {
      const parsed = InboundNatRulesListInput.parse(input);
      return client.listInboundNatRules(parsed);
    },
  };

  const inboundDelete: McpTool<unknown, unknown> = {
    name: "inbound_nat_rules_delete",
    description: "Deletes the specified load balancer inbound nat rule.",
    method: "DELETE",
    path: `${LB_BASE}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`,
    operationId: "InboundNatRules_Delete",
    inputSchema: InboundNatRulesDeleteInput,
    handler: async (input) => {
      const parsed = InboundNatRulesDeleteInput.parse(input);
      await client.deleteInboundNatRule(parsed);
      return { deleted: true };
    },
  };

  const inboundGet: McpTool<unknown, unknown> = {
    name: "inbound_nat_rules_get",
    description: "Gets the specified load balancer inbound nat rule.",
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`,
    operationId: "InboundNatRules_Get",
    inputSchema: InboundNatRulesGetInput,
    handler: async (input) => {
      const parsed = InboundNatRulesGetInput.parse(input);
      return client.getInboundNatRule(parsed);
    },
  };

  const inboundCreate: McpTool<unknown, unknown> = {
    name: "inbound_nat_rules_create_or_update",
    description: "Creates or updates a load balancer inbound nat rule.",
    method: "PUT",
    path: `${LB_BASE}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`,
    operationId: "InboundNatRules_CreateOrUpdate",
    inputSchema: InboundNatRulesCreateOrUpdateInput,
    handler: async (input) => {
      const parsed = InboundNatRulesCreateOrUpdateInput.parse(input);
      return client.createOrUpdateInboundNatRule(parsed);
    },
  };

  const rulesList: McpTool<unknown, unknown> = {
    name: "load_balancing_rules_list",
    description: "Gets all the load balancing rules in a load balancer.",
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/loadBalancingRules`,
    operationId: "LoadBalancerLoadBalancingRules_List",
    inputSchema: LoadBalancingRulesListInput,
    handler: async (input) => {
      const parsed = LoadBalancingRulesListInput.parse(input);
      return client.listLoadBalancingRules(parsed);
    },
  };

  const rulesGet: McpTool<unknown, unknown> = {
    name: "load_balancing_rules_get",
    description: "Gets the specified load balancer load balancing rule.",
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}`,
    operationId: "LoadBalancerLoadBalancingRules_Get",
    inputSchema: LoadBalancingRulesGetInput,
    handler: async (input) => {
      const parsed = LoadBalancingRulesGetInput.parse(input);
      return client.getLoadBalancingRule(parsed);
    },
  };

  const nicList: McpTool<unknown, unknown> = {
    name: "load_balancer_network_interfaces_list",
    description: "Gets associated load balancer network interfaces.",
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/networkInterfaces`,
    operationId: "LoadBalancerNetworkInterfaces_List",
    inputSchema: NetworkInterfacesListInput,
    handler: async (input) => {
      const parsed = NetworkInterfacesListInput.parse(input);
      return client.listNetworkInterfaces(parsed);
    },
  };

  const probesList: McpTool<unknown, unknown> = {
    name: "load_balancer_probes_list",
    description: "Gets all the load balancer probes.",
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/probes`,
    operationId: "LoadBalancerProbes_List",
    inputSchema: ProbesListInput,
    handler: async (input) => {
      const parsed = ProbesListInput.parse(input);
      return client.listProbes(parsed);
    },
  };

  const probesGet: McpTool<unknown, unknown> = {
    name: "load_balancer_probes_get",
    description: "Gets load balancer probe.",
    method: "GET",
    path: `${LB_BASE}/{loadBalancerName}/probes/{probeName}`,
    operationId: "LoadBalancerProbes_Get",
    inputSchema: ProbesGetInput,
    handler: async (input) => {
      const parsed = ProbesGetInput.parse(input);
      return client.getProbe(parsed);
    },
  };

  return [
    listAll,
    list,
    remove,
    get,
    updateTags,
    createOrUpdate,
    backendPoolsList,
    backendPoolsGet,
    frontendList,
    frontendGet,
    inboundList,
    inboundDelete,
    inboundGet,
    inboundCreate,
    rulesList,
    rulesGet,
    nicList,
    probesList,
    probesGet,
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(nameToFind: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === nameToFind);
}
