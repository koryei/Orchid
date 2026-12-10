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

/** Semantic MCP server exposing every operation of the load balancer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2018-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const LB_COLLECTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers";
const LB_GROUP_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const LB_ITEM = `${LB_GROUP_COLLECTION}/{loadBalancerName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const loadBalancerNameSchema = z.string().min(1).describe("The name of the load balancer");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-04-01");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Expands referenced resources");

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict()
  .describe("Tags object for patch operations");

const loadBalancerBodySchema = z
  .object({
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    sku: z
      .object({ name: z.enum(["Basic", "Standard"]).optional() })
      .strict()
      .optional()
      .describe("SKU of a load balancer"),
    properties: z.record(z.unknown()).optional().describe("Properties of the load balancer"),
  })
  .strict()
  .describe("LoadBalancer resource to create or update");

const inboundNatRuleBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Name of the resource that is unique within a resource group"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: z.record(z.unknown()).optional().describe("Properties of the inbound NAT rule"),
  })
  .strict()
  .describe("InboundNatRule resource to create or update");

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const loadBalancerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const loadBalancerGetSchema = loadBalancerSchema.extend({ expand: expandSchema }).strict();

const childSchema = loadBalancerSchema
  .extend({ resourceName: z.string().min(1).describe("The name of the child resource") })
  .strict();

const inboundNatRuleGetSchema = childSchema.extend({ expand: expandSchema }).strict();

const loadBalancerBodyParamsSchema = loadBalancerSchema
  .extend({ body: loadBalancerBodySchema })
  .strict();

const tagsBodyParamsSchema = loadBalancerSchema.extend({ body: tagsObjectSchema }).strict();

const inboundNatRuleBodyParamsSchema = childSchema
  .extend({ body: inboundNatRuleBodySchema })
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

function base(parsed: z.infer<typeof loadBalancerSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  loadBalancerName: string;
  apiVersion?: string;
} {
  const out: { subscriptionId: string; resourceGroupName: string; loadBalancerName: string; apiVersion?: string } = {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    loadBalancerName: parsed.loadBalancerName,
  };
  if (parsed.apiVersion !== undefined) {
    out.apiVersion = parsed.apiVersion;
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "load_balancers_list_all",
      description: `Gets all the load balancers in a subscription from GET ${LB_COLLECTION}.`,
      method: "GET",
      path: LB_COLLECTION,
      operationId: "LoadBalancers_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<LoadBalancerListResult> =>
          client.loadBalancersListAll({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "load_balancers_list",
      description: `Gets all the load balancers in a resource group from GET ${LB_GROUP_COLLECTION}.`,
      method: "GET",
      path: LB_GROUP_COLLECTION,
      operationId: "LoadBalancers_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<LoadBalancerListResult> =>
          client.loadBalancersList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancers_delete",
      description: `Deletes the specified load balancer from DELETE ${LB_ITEM}.`,
      method: "DELETE",
      path: LB_ITEM,
      operationId: "LoadBalancers_Delete",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<void> => client.loadBalancersDelete(base(parsed))),
    },
    {
      name: "load_balancers_get",
      description: `Gets the specified load balancer from GET ${LB_ITEM}.`,
      method: "GET",
      path: LB_ITEM,
      operationId: "LoadBalancers_Get",
      inputSchema: loadBalancerGetSchema,
      handler: (input) =>
        run(loadBalancerGetSchema, input, async (parsed): Promise<LoadBalancer> =>
          client.loadBalancersGet({ ...base(parsed), expand: parsed.expand })
        ),
    },
    {
      name: "load_balancers_update_tags",
      description: `Updates a load balancer tags from PATCH ${LB_ITEM}.`,
      method: "PATCH",
      path: LB_ITEM,
      operationId: "LoadBalancers_UpdateTags",
      inputSchema: tagsBodyParamsSchema,
      handler: (input) =>
        run(tagsBodyParamsSchema, input, async (parsed): Promise<LoadBalancer> =>
          client.loadBalancersUpdateTags(base(parsed), parsed.body)
        ),
    },
    {
      name: "load_balancers_create_or_update",
      description: `Creates or updates a load balancer from PUT ${LB_ITEM}.`,
      method: "PUT",
      path: LB_ITEM,
      operationId: "LoadBalancers_CreateOrUpdate",
      inputSchema: loadBalancerBodyParamsSchema,
      handler: (input) =>
        run(loadBalancerBodyParamsSchema, input, async (parsed): Promise<LoadBalancer> =>
          client.loadBalancersCreateOrUpdate(base(parsed), parsed.body)
        ),
    },
    {
      name: "load_balancer_backend_address_pools_list",
      description: `Gets all the load balancer backed address pools from GET ${LB_ITEM}/backendAddressPools.`,
      method: "GET",
      path: `${LB_ITEM}/backendAddressPools`,
      operationId: "LoadBalancerBackendAddressPools_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<LoadBalancerBackendAddressPoolListResult> =>
          client.loadBalancerBackendAddressPoolsList(base(parsed))
        ),
    },
    {
      name: "load_balancer_backend_address_pools_get",
      description: `Gets load balancer backend address pool from GET ${LB_ITEM}/backendAddressPools/{backendAddressPoolName}.`,
      method: "GET",
      path: `${LB_ITEM}/backendAddressPools/{backendAddressPoolName}`,
      operationId: "LoadBalancerBackendAddressPools_Get",
      inputSchema: childSchema,
      handler: (input) =>
        run(childSchema, input, async (parsed): Promise<BackendAddressPool> =>
          client.loadBalancerBackendAddressPoolsGet({ ...base(parsed), resourceName: parsed.resourceName })
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_list",
      description: `Gets all the load balancer frontend IP configurations from GET ${LB_ITEM}/frontendIPConfigurations.`,
      method: "GET",
      path: `${LB_ITEM}/frontendIPConfigurations`,
      operationId: "LoadBalancerFrontendIPConfigurations_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<LoadBalancerFrontendIPConfigurationListResult> =>
          client.loadBalancerFrontendIPConfigurationsList(base(parsed))
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_get",
      description: `Gets load balancer frontend IP configuration from GET ${LB_ITEM}/frontendIPConfigurations/{frontendIPConfigurationName}.`,
      method: "GET",
      path: `${LB_ITEM}/frontendIPConfigurations/{frontendIPConfigurationName}`,
      operationId: "LoadBalancerFrontendIPConfigurations_Get",
      inputSchema: childSchema,
      handler: (input) =>
        run(childSchema, input, async (parsed): Promise<FrontendIPConfiguration> =>
          client.loadBalancerFrontendIPConfigurationsGet({ ...base(parsed), resourceName: parsed.resourceName })
        ),
    },
    {
      name: "inbound_nat_rules_list",
      description: `Gets all the inbound nat rules in a load balancer from GET ${LB_ITEM}/inboundNatRules.`,
      method: "GET",
      path: `${LB_ITEM}/inboundNatRules`,
      operationId: "InboundNatRules_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<InboundNatRuleListResult> =>
          client.inboundNatRulesList(base(parsed))
        ),
    },
    {
      name: "inbound_nat_rules_delete",
      description: `Deletes the specified load balancer inbound nat rule from DELETE ${LB_ITEM}/inboundNatRules/{inboundNatRuleName}.`,
      method: "DELETE",
      path: `${LB_ITEM}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_Delete",
      inputSchema: childSchema,
      handler: (input) =>
        run(childSchema, input, async (parsed): Promise<void> =>
          client.inboundNatRulesDelete({ ...base(parsed), resourceName: parsed.resourceName })
        ),
    },
    {
      name: "inbound_nat_rules_get",
      description: `Gets the specified load balancer inbound nat rule from GET ${LB_ITEM}/inboundNatRules/{inboundNatRuleName}.`,
      method: "GET",
      path: `${LB_ITEM}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_Get",
      inputSchema: inboundNatRuleGetSchema,
      handler: (input) =>
        run(inboundNatRuleGetSchema, input, async (parsed): Promise<InboundNatRule> =>
          client.inboundNatRulesGet({ ...base(parsed), resourceName: parsed.resourceName, expand: parsed.expand })
        ),
    },
    {
      name: "inbound_nat_rules_create_or_update",
      description: `Creates or updates a load balancer inbound nat rule from PUT ${LB_ITEM}/inboundNatRules/{inboundNatRuleName}.`,
      method: "PUT",
      path: `${LB_ITEM}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_CreateOrUpdate",
      inputSchema: inboundNatRuleBodyParamsSchema,
      handler: (input) =>
        run(inboundNatRuleBodyParamsSchema, input, async (parsed): Promise<InboundNatRule> =>
          client.inboundNatRulesCreateOrUpdate({ ...base(parsed), resourceName: parsed.resourceName }, parsed.body)
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_list",
      description: `Gets all the load balancing rules in a load balancer from GET ${LB_ITEM}/loadBalancingRules.`,
      method: "GET",
      path: `${LB_ITEM}/loadBalancingRules`,
      operationId: "LoadBalancerLoadBalancingRules_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<LoadBalancerLoadBalancingRuleListResult> =>
          client.loadBalancerLoadBalancingRulesList(base(parsed))
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_get",
      description: `Gets the specified load balancer load balancing rule from GET ${LB_ITEM}/loadBalancingRules/{loadBalancingRuleName}.`,
      method: "GET",
      path: `${LB_ITEM}/loadBalancingRules/{loadBalancingRuleName}`,
      operationId: "LoadBalancerLoadBalancingRules_Get",
      inputSchema: childSchema,
      handler: (input) =>
        run(childSchema, input, async (parsed): Promise<LoadBalancingRule> =>
          client.loadBalancerLoadBalancingRulesGet({ ...base(parsed), resourceName: parsed.resourceName })
        ),
    },
    {
      name: "load_balancer_network_interfaces_list",
      description: `Gets associated load balancer network interfaces from GET ${LB_ITEM}/networkInterfaces.`,
      method: "GET",
      path: `${LB_ITEM}/networkInterfaces`,
      operationId: "LoadBalancerNetworkInterfaces_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<NetworkInterfaceListResult> =>
          client.loadBalancerNetworkInterfacesList(base(parsed))
        ),
    },
    {
      name: "load_balancer_probes_list",
      description: `Gets all the load balancer probes from GET ${LB_ITEM}/probes.`,
      method: "GET",
      path: `${LB_ITEM}/probes`,
      operationId: "LoadBalancerProbes_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<LoadBalancerProbeListResult> =>
          client.loadBalancerProbesList(base(parsed))
        ),
    },
    {
      name: "load_balancer_probes_get",
      description: `Gets load balancer probe from GET ${LB_ITEM}/probes/{probeName}.`,
      method: "GET",
      path: `${LB_ITEM}/probes/{probeName}`,
      operationId: "LoadBalancerProbes_Get",
      inputSchema: childSchema,
      handler: (input) =>
        run(childSchema, input, async (parsed): Promise<Probe> =>
          client.loadBalancerProbesGet({ ...base(parsed), resourceName: parsed.resourceName })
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
