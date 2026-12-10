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
  type LoadBalancerOutboundRuleListResult,
  type LoadBalancerProbeListResult,
  type LoadBalancingRule,
  type NetworkInterfaceListResult,
  type OutboundRule,
  type Probe,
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

/** Semantic MCP server exposing every operation of the Azure Network Load Balancer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const LB = `${RG}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const loadBalancerNameSchema = z.string().min(1).describe("The name of the load balancer");

const nameSchema = (label: string): z.ZodString =>
  z.string().min(1).describe(`The name of the ${label}`);

const jsonRecordSchema = z.record(z.string(), z.unknown());

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags"),
  })
  .describe("Tags object for patch operations");

const loadBalancerBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags"),
    sku: z
      .object({ name: z.enum(["Basic", "Standard"]).optional() })
      .optional()
      .describe("SKU of the load balancer"),
    properties: jsonRecordSchema.optional().describe("Properties of the load balancer"),
  })
  .describe("LoadBalancer resource");

const inboundNatRuleBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    properties: jsonRecordSchema.optional().describe("Properties of the inbound NAT rule"),
  })
  .describe("Inbound NAT rule of the load balancer");

const subscriptionParams = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupParams = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const loadBalancerParams = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const loadBalancerGetParams = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    apiVersion: apiVersionSchema,
    expand: z.string().optional().describe("Expands referenced resources"),
  })
  .strict();

const loadBalancerBodyParams = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    apiVersion: apiVersionSchema,
    body: loadBalancerBodySchema,
  })
  .strict();

const loadBalancerTagsParams = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    apiVersion: apiVersionSchema,
    body: tagsObjectSchema,
  })
  .strict();

const childParams = (label: string): z.ZodObject<{
  subscriptionId: typeof subscriptionIdSchema;
  resourceGroupName: typeof resourceGroupNameSchema;
  loadBalancerName: typeof loadBalancerNameSchema;
  apiVersion: typeof apiVersionSchema;
  name: z.ZodString;
}> =>
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      loadBalancerName: loadBalancerNameSchema,
      apiVersion: apiVersionSchema,
      name: nameSchema(label),
    })
    .strict();

const backendAddressPoolParams = childParams("backend address pool");
const frontendIPConfigurationParams = childParams("frontend IP configuration");
const inboundNatRuleParams = childParams("inbound NAT rule");
const loadBalancingRuleParams = childParams("load balancing rule");
const outboundRuleParams = childParams("outbound rule");
const probeParams = childParams("probe");

const inboundNatRuleBodyParams = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    apiVersion: apiVersionSchema,
    name: nameSchema("inbound NAT rule"),
    body: inboundNatRuleBodySchema,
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
      description: `Gets all the load balancers in a subscription from GET ${SUB}/providers/Microsoft.Network/loadBalancers.`,
      method: "GET",
      path: `${SUB}/providers/Microsoft.Network/loadBalancers`,
      operationId: "LoadBalancers_ListAll",
      inputSchema: subscriptionParams,
      handler: (input) =>
        run(subscriptionParams, input, async (parsed): Promise<LoadBalancerListResult> =>
          client.loadBalancersListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancers_list",
      description: `Gets all the load balancers in a resource group from GET ${RG}/providers/Microsoft.Network/loadBalancers.`,
      method: "GET",
      path: `${RG}/providers/Microsoft.Network/loadBalancers`,
      operationId: "LoadBalancers_List",
      inputSchema: resourceGroupParams,
      handler: (input) =>
        run(resourceGroupParams, input, async (parsed): Promise<LoadBalancerListResult> =>
          client.loadBalancersList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancers_delete",
      description: `Deletes the specified load balancer from DELETE ${LB}.`,
      method: "DELETE",
      path: LB,
      operationId: "LoadBalancers_Delete",
      inputSchema: loadBalancerParams,
      handler: (input) =>
        run(loadBalancerParams, input, async (parsed): Promise<void> =>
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
      description: `Gets the specified load balancer from GET ${LB}.`,
      method: "GET",
      path: LB,
      operationId: "LoadBalancers_Get",
      inputSchema: loadBalancerGetParams,
      handler: (input) =>
        run(loadBalancerGetParams, input, async (parsed): Promise<LoadBalancer> =>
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
      description: `Updates a load balancer tags from PATCH ${LB}.`,
      method: "PATCH",
      path: LB,
      operationId: "LoadBalancers_UpdateTags",
      inputSchema: loadBalancerTagsParams,
      handler: (input) =>
        run(loadBalancerTagsParams, input, async (parsed): Promise<LoadBalancer> =>
          client.loadBalancersUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              loadBalancerName: parsed.loadBalancerName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as TagsObject
          )
        ),
    },
    {
      name: "load_balancers_create_or_update",
      description: `Creates or updates a load balancer from PUT ${LB}.`,
      method: "PUT",
      path: LB,
      operationId: "LoadBalancers_CreateOrUpdate",
      inputSchema: loadBalancerBodyParams,
      handler: (input) =>
        run(loadBalancerBodyParams, input, async (parsed): Promise<LoadBalancer> =>
          client.loadBalancersCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              loadBalancerName: parsed.loadBalancerName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as LoadBalancer
          )
        ),
    },
    {
      name: "load_balancer_backend_address_pools_list",
      description: `Gets all the load balancer backed address pools from GET ${LB}/backendAddressPools.`,
      method: "GET",
      path: `${LB}/backendAddressPools`,
      operationId: "LoadBalancerBackendAddressPools_List",
      inputSchema: loadBalancerParams,
      handler: (input) =>
        run(
          loadBalancerParams,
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
      description: `Gets load balancer backend address pool from GET ${LB}/backendAddressPools/{backendAddressPoolName}.`,
      method: "GET",
      path: `${LB}/backendAddressPools/{backendAddressPoolName}`,
      operationId: "LoadBalancerBackendAddressPools_Get",
      inputSchema: backendAddressPoolParams,
      handler: (input) =>
        run(backendAddressPoolParams, input, async (parsed): Promise<BackendAddressPool> =>
          client.loadBalancerBackendAddressPoolsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_list",
      description: `Gets all the load balancer frontend IP configurations from GET ${LB}/frontendIPConfigurations.`,
      method: "GET",
      path: `${LB}/frontendIPConfigurations`,
      operationId: "LoadBalancerFrontendIPConfigurations_List",
      inputSchema: loadBalancerParams,
      handler: (input) =>
        run(
          loadBalancerParams,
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
      description: `Gets load balancer frontend IP configuration from GET ${LB}/frontendIPConfigurations/{frontendIPConfigurationName}.`,
      method: "GET",
      path: `${LB}/frontendIPConfigurations/{frontendIPConfigurationName}`,
      operationId: "LoadBalancerFrontendIPConfigurations_Get",
      inputSchema: frontendIPConfigurationParams,
      handler: (input) =>
        run(frontendIPConfigurationParams, input, async (parsed): Promise<FrontendIPConfiguration> =>
          client.loadBalancerFrontendIPConfigurationsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "inbound_nat_rules_list",
      description: `Gets all the inbound nat rules in a load balancer from GET ${LB}/inboundNatRules.`,
      method: "GET",
      path: `${LB}/inboundNatRules`,
      operationId: "InboundNatRules_List",
      inputSchema: loadBalancerParams,
      handler: (input) =>
        run(loadBalancerParams, input, async (parsed): Promise<InboundNatRuleListResult> =>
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
      description: `Deletes the specified load balancer inbound nat rule from DELETE ${LB}/inboundNatRules/{inboundNatRuleName}.`,
      method: "DELETE",
      path: `${LB}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_Delete",
      inputSchema: inboundNatRuleParams,
      handler: (input) =>
        run(inboundNatRuleParams, input, async (parsed): Promise<void> =>
          client.inboundNatRulesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "inbound_nat_rules_get",
      description: `Gets the specified load balancer inbound nat rule from GET ${LB}/inboundNatRules/{inboundNatRuleName}.`,
      method: "GET",
      path: `${LB}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_Get",
      inputSchema: inboundNatRuleParams,
      handler: (input) =>
        run(inboundNatRuleParams, input, async (parsed): Promise<InboundNatRule> =>
          client.inboundNatRulesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "inbound_nat_rules_create_or_update",
      description: `Creates or updates a load balancer inbound nat rule from PUT ${LB}/inboundNatRules/{inboundNatRuleName}.`,
      method: "PUT",
      path: `${LB}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_CreateOrUpdate",
      inputSchema: inboundNatRuleBodyParams,
      handler: (input) =>
        run(inboundNatRuleBodyParams, input, async (parsed): Promise<InboundNatRule> =>
          client.inboundNatRulesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              loadBalancerName: parsed.loadBalancerName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as InboundNatRule
          )
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_list",
      description: `Gets all the load balancing rules in a load balancer from GET ${LB}/loadBalancingRules.`,
      method: "GET",
      path: `${LB}/loadBalancingRules`,
      operationId: "LoadBalancerLoadBalancingRules_List",
      inputSchema: loadBalancerParams,
      handler: (input) =>
        run(
          loadBalancerParams,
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
      description: `Gets the specified load balancer load balancing rule from GET ${LB}/loadBalancingRules/{loadBalancingRuleName}.`,
      method: "GET",
      path: `${LB}/loadBalancingRules/{loadBalancingRuleName}`,
      operationId: "LoadBalancerLoadBalancingRules_Get",
      inputSchema: loadBalancingRuleParams,
      handler: (input) =>
        run(loadBalancingRuleParams, input, async (parsed): Promise<LoadBalancingRule> =>
          client.loadBalancerLoadBalancingRulesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancer_network_interfaces_list",
      description: `Gets associated load balancer network interfaces from GET ${LB}/networkInterfaces.`,
      method: "GET",
      path: `${LB}/networkInterfaces`,
      operationId: "LoadBalancerNetworkInterfaces_List",
      inputSchema: loadBalancerParams,
      handler: (input) =>
        run(loadBalancerParams, input, async (parsed): Promise<NetworkInterfaceListResult> =>
          client.loadBalancerNetworkInterfacesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancer_outbound_rules_list",
      description: `Gets all the outbound rules in a load balancer from GET ${LB}/outboundRules.`,
      method: "GET",
      path: `${LB}/outboundRules`,
      operationId: "LoadBalancerOutboundRules_List",
      inputSchema: loadBalancerParams,
      handler: (input) =>
        run(
          loadBalancerParams,
          input,
          async (parsed): Promise<LoadBalancerOutboundRuleListResult> =>
            client.loadBalancerOutboundRulesList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              loadBalancerName: parsed.loadBalancerName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "load_balancer_outbound_rules_get",
      description: `Gets the specified load balancer outbound rule from GET ${LB}/outboundRules/{outboundRuleName}.`,
      method: "GET",
      path: `${LB}/outboundRules/{outboundRuleName}`,
      operationId: "LoadBalancerOutboundRules_Get",
      inputSchema: outboundRuleParams,
      handler: (input) =>
        run(outboundRuleParams, input, async (parsed): Promise<OutboundRule> =>
          client.loadBalancerOutboundRulesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancer_probes_list",
      description: `Gets all the load balancer probes from GET ${LB}/probes.`,
      method: "GET",
      path: `${LB}/probes`,
      operationId: "LoadBalancerProbes_List",
      inputSchema: loadBalancerParams,
      handler: (input) =>
        run(loadBalancerParams, input, async (parsed): Promise<LoadBalancerProbeListResult> =>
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
      description: `Gets load balancer probe from GET ${LB}/probes/{probeName}.`,
      method: "GET",
      path: `${LB}/probes/{probeName}`,
      operationId: "LoadBalancerProbes_Get",
      inputSchema: probeParams,
      handler: (input) =>
        run(probeParams, input, async (parsed): Promise<Probe> =>
          client.loadBalancerProbesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            name: parsed.name,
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
