import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackendAddressPool,
  type BackendAddressPoolListResult,
  type ClientOptions,
  type FrontendIPConfiguration,
  type FrontendIPConfigurationListResult,
  type InboundNatRule,
  type InboundNatRuleListResult,
  type JsonObject,
  type JsonValue,
  type LoadBalancer,
  type LoadBalancerListResult,
  type LoadBalancingRule,
  type LoadBalancingRuleListResult,
  type NetworkInterfaceListResult,
  type Probe,
  type ProbeListResult,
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

/** Semantic MCP server exposing every operation of the load balancer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PREFIX = "/subscriptions/{subscriptionId}";
const GROUP_PREFIX = `${SUBSCRIPTION_PREFIX}/resourceGroups/{resourceGroupName}`;
const LB_PREFIX = `${GROUP_PREFIX}/providers/Microsoft.Network/loadBalancers`;
const LB_ITEM = `${LB_PREFIX}/{loadBalancerName}`;

const LIST_ALL_PATH = `${SUBSCRIPTION_PREFIX}/providers/Microsoft.Network/loadBalancers`;
const BACKEND_POOLS_PATH = `${LB_ITEM}/backendAddressPools`;
const BACKEND_POOL_PATH = `${BACKEND_POOLS_PATH}/{backendAddressPoolName}`;
const FRONTEND_CONFIGS_PATH = `${LB_ITEM}/frontendIPConfigurations`;
const FRONTEND_CONFIG_PATH = `${FRONTEND_CONFIGS_PATH}/{frontendIPConfigurationName}`;
const INBOUND_NAT_RULES_PATH = `${LB_ITEM}/inboundNatRules`;
const INBOUND_NAT_RULE_PATH = `${INBOUND_NAT_RULES_PATH}/{inboundNatRuleName}`;
const LOAD_BALANCING_RULES_PATH = `${LB_ITEM}/loadBalancingRules`;
const LOAD_BALANCING_RULE_PATH = `${LOAD_BALANCING_RULES_PATH}/{loadBalancingRuleName}`;
const NETWORK_INTERFACES_PATH = `${LB_ITEM}/networkInterfaces`;
const PROBES_PATH = `${LB_ITEM}/probes`;
const PROBE_PATH = `${PROBES_PATH}/{probeName}`;

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema),
  ])
);

const jsonObjectSchema: z.ZodType<JsonObject> = z.record(jsonValueSchema);

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-01-01");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");

const loadBalancerNameSchema = z.string().min(1).describe("The name of the load balancer.");

const commonShape = {
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
};

const groupShape = {
  ...commonShape,
  resourceGroupName: resourceGroupNameSchema,
};

const loadBalancerShape = {
  ...groupShape,
  loadBalancerName: loadBalancerNameSchema,
};

const resourceBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    etag: z.string().optional(),
    tags: z.record(z.string()).optional(),
    sku: jsonObjectSchema.optional(),
    zones: z.array(z.string()).optional(),
    properties: jsonObjectSchema.optional(),
  })
  .strict();

const tagsBodySchema = z
  .object({
    tags: z.record(z.string()).describe("Resource tags to apply to the load balancer."),
  })
  .strict();

const listAllSchema = z.object(commonShape).strict();
const listSchema = z.object(groupShape).strict();
const deleteSchema = z.object(loadBalancerShape).strict();
const getSchema = z
  .object({
    ...loadBalancerShape,
    expand: z.string().optional().describe("Expands referenced resources."),
  })
  .strict();
const updateTagsSchema = z
  .object({
    ...loadBalancerShape,
    tags: z.record(z.string()).describe("Resource tags to apply to the load balancer."),
  })
  .strict();
const createOrUpdateSchema = z
  .object({
    ...loadBalancerShape,
    body: resourceBodySchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();
const subResourceListSchema = z.object(loadBalancerShape).strict();
const subResourceGetSchema = z
  .object({
    ...loadBalancerShape,
    name: z.string().min(1).describe("The name of the sub-resource."),
  })
  .strict();
const inboundNatRuleGetSchema = z
  .object({
    ...loadBalancerShape,
    name: z.string().min(1).describe("The name of the inbound NAT rule."),
    expand: z.string().optional().describe("Expands referenced resources."),
  })
  .strict();
const inboundNatRuleCreateSchema = z
  .object({
    ...loadBalancerShape,
    name: z.string().min(1).describe("The name of the inbound NAT rule."),
    body: resourceBodySchema.describe("Parameters supplied to the create or update operation."),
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
      name: "load_balancers_list_all",
      description: `Gets all the load balancers in a subscription from GET ${LIST_ALL_PATH}.`,
      method: "GET",
      path: LIST_ALL_PATH,
      operationId: "LoadBalancers_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<LoadBalancerListResult> =>
          client.loadBalancersListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancers_list",
      description: `Gets all the load balancers in a resource group from GET ${LB_PREFIX}.`,
      method: "GET",
      path: LB_PREFIX,
      operationId: "LoadBalancers_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<LoadBalancerListResult> =>
          client.loadBalancersList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancers_delete",
      description: `Deletes the specified load balancer via DELETE ${LB_ITEM}.`,
      method: "DELETE",
      path: LB_ITEM,
      operationId: "LoadBalancers_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> =>
          client.loadBalancersDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancers_get",
      description: `Gets the specified load balancer via GET ${LB_ITEM}.`,
      method: "GET",
      path: LB_ITEM,
      operationId: "LoadBalancers_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<LoadBalancer> =>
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
      description: `Updates load balancer tags via PATCH ${LB_ITEM}.`,
      method: "PATCH",
      path: LB_ITEM,
      operationId: "LoadBalancers_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<LoadBalancer> =>
          client.loadBalancersUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
            tags: parsed.tags,
          })
        ),
    },
    {
      name: "load_balancers_create_or_update",
      description: `Creates or updates a load balancer via PUT ${LB_ITEM}.`,
      method: "PUT",
      path: LB_ITEM,
      operationId: "LoadBalancers_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<LoadBalancer> =>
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
      description: `Gets all the load balancer backend address pools from GET ${BACKEND_POOLS_PATH}.`,
      method: "GET",
      path: BACKEND_POOLS_PATH,
      operationId: "LoadBalancerBackendAddressPools_List",
      inputSchema: subResourceListSchema,
      handler: (input) =>
        run(subResourceListSchema, input, async (parsed): Promise<BackendAddressPoolListResult> =>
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
      description: `Gets one load balancer backend address pool from GET ${BACKEND_POOL_PATH}.`,
      method: "GET",
      path: BACKEND_POOL_PATH,
      operationId: "LoadBalancerBackendAddressPools_Get",
      inputSchema: subResourceGetSchema,
      handler: (input) =>
        run(subResourceGetSchema, input, async (parsed): Promise<BackendAddressPool> =>
          client.loadBalancerBackendAddressPoolsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
            name: parsed.name,
          })
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_list",
      description: `Gets all frontend IP configurations from GET ${FRONTEND_CONFIGS_PATH}.`,
      method: "GET",
      path: FRONTEND_CONFIGS_PATH,
      operationId: "LoadBalancerFrontendIPConfigurations_List",
      inputSchema: subResourceListSchema,
      handler: (input) =>
        run(subResourceListSchema, input, async (parsed): Promise<FrontendIPConfigurationListResult> =>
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
      description: `Gets one frontend IP configuration from GET ${FRONTEND_CONFIG_PATH}.`,
      method: "GET",
      path: FRONTEND_CONFIG_PATH,
      operationId: "LoadBalancerFrontendIPConfigurations_Get",
      inputSchema: subResourceGetSchema,
      handler: (input) =>
        run(subResourceGetSchema, input, async (parsed): Promise<FrontendIPConfiguration> =>
          client.loadBalancerFrontendIPConfigurationsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
            name: parsed.name,
          })
        ),
    },
    {
      name: "inbound_nat_rules_list",
      description: `Gets all inbound NAT rules in a load balancer from GET ${INBOUND_NAT_RULES_PATH}.`,
      method: "GET",
      path: INBOUND_NAT_RULES_PATH,
      operationId: "InboundNatRules_List",
      inputSchema: subResourceListSchema,
      handler: (input) =>
        run(subResourceListSchema, input, async (parsed): Promise<InboundNatRuleListResult> =>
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
      description: `Deletes an inbound NAT rule via DELETE ${INBOUND_NAT_RULE_PATH}.`,
      method: "DELETE",
      path: INBOUND_NAT_RULE_PATH,
      operationId: "InboundNatRules_Delete",
      inputSchema: subResourceGetSchema,
      handler: (input) =>
        run(subResourceGetSchema, input, async (parsed): Promise<void> =>
          client.inboundNatRulesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
            name: parsed.name,
          })
        ),
    },
    {
      name: "inbound_nat_rules_get",
      description: `Gets an inbound NAT rule via GET ${INBOUND_NAT_RULE_PATH}.`,
      method: "GET",
      path: INBOUND_NAT_RULE_PATH,
      operationId: "InboundNatRules_Get",
      inputSchema: inboundNatRuleGetSchema,
      handler: (input) =>
        run(inboundNatRuleGetSchema, input, async (parsed): Promise<InboundNatRule> =>
          client.inboundNatRulesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
            name: parsed.name,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "inbound_nat_rules_create_or_update",
      description: `Creates or updates an inbound NAT rule via PUT ${INBOUND_NAT_RULE_PATH}.`,
      method: "PUT",
      path: INBOUND_NAT_RULE_PATH,
      operationId: "InboundNatRules_CreateOrUpdate",
      inputSchema: inboundNatRuleCreateSchema,
      handler: (input) =>
        run(inboundNatRuleCreateSchema, input, async (parsed): Promise<InboundNatRule> =>
          client.inboundNatRulesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
            name: parsed.name,
            body: parsed.body,
          })
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_list",
      description: `Gets all load balancing rules from GET ${LOAD_BALANCING_RULES_PATH}.`,
      method: "GET",
      path: LOAD_BALANCING_RULES_PATH,
      operationId: "LoadBalancerLoadBalancingRules_List",
      inputSchema: subResourceListSchema,
      handler: (input) =>
        run(subResourceListSchema, input, async (parsed): Promise<LoadBalancingRuleListResult> =>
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
      description: `Gets one load balancing rule from GET ${LOAD_BALANCING_RULE_PATH}.`,
      method: "GET",
      path: LOAD_BALANCING_RULE_PATH,
      operationId: "LoadBalancerLoadBalancingRules_Get",
      inputSchema: subResourceGetSchema,
      handler: (input) =>
        run(subResourceGetSchema, input, async (parsed): Promise<LoadBalancingRule> =>
          client.loadBalancerLoadBalancingRulesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
            name: parsed.name,
          })
        ),
    },
    {
      name: "load_balancer_network_interfaces_list",
      description: `Gets associated load balancer network interfaces from GET ${NETWORK_INTERFACES_PATH}.`,
      method: "GET",
      path: NETWORK_INTERFACES_PATH,
      operationId: "LoadBalancerNetworkInterfaces_List",
      inputSchema: subResourceListSchema,
      handler: (input) =>
        run(subResourceListSchema, input, async (parsed): Promise<NetworkInterfaceListResult> =>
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
      description: `Gets all load balancer probes from GET ${PROBES_PATH}.`,
      method: "GET",
      path: PROBES_PATH,
      operationId: "LoadBalancerProbes_List",
      inputSchema: subResourceListSchema,
      handler: (input) =>
        run(subResourceListSchema, input, async (parsed): Promise<ProbeListResult> =>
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
      description: `Gets one load balancer probe from GET ${PROBE_PATH}.`,
      method: "GET",
      path: PROBE_PATH,
      operationId: "LoadBalancerProbes_Get",
      inputSchema: subResourceGetSchema,
      handler: (input) =>
        run(subResourceGetSchema, input, async (parsed): Promise<Probe> =>
          client.loadBalancerProbesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
            name: parsed.name,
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
