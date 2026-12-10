import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackendAddressPool,
  type ClientOptions,
  type FrontendIPConfiguration,
  type InboundNatRule,
  type LoadBalancer,
  type LoadBalancingRule,
  type OutboundRule,
  type PagedList,
  type Probe,
  type ResourceBase,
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

/** Semantic MCP server exposing every operation of the Azure Load Balancer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers";
const LB_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const LB_NAME_PATH = `${LB_PATH}/{loadBalancerName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-04-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const loadBalancerNameSchema = z.string().min(1).describe("The name of the load balancer");

const expandSchema = z.string().min(1).optional().describe("Expands referenced resources");

const tagsSchema = z.record(z.string()).optional().describe("Resource tags");

const loadBalancerBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: tagsSchema,
    type: z.string().optional(),
    etag: z.string().optional(),
    sku: z.object({ name: z.enum(["Basic", "Standard"]).optional() }).passthrough().optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .passthrough()
  .describe("LoadBalancer resource payload");

const inboundNatRuleBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .passthrough()
  .describe("InboundNatRule resource payload");

const tagsBodySchema = z
  .object({ tags: z.record(z.string()).optional() })
  .describe("Tags object for patch operations");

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

const loadBalancerGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    apiVersion: apiVersionSchema,
    expand: expandSchema,
  })
  .strict();

const loadBalancerBodyToolSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    apiVersion: apiVersionSchema,
    body: loadBalancerBodySchema,
  })
  .strict();

const tagsToolSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    apiVersion: apiVersionSchema,
    body: tagsBodySchema,
  })
  .strict();

function childItemSchema(description: string) {
  return z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      loadBalancerName: loadBalancerNameSchema,
      apiVersion: apiVersionSchema,
      name: z.string().min(1).describe(description),
    })
    .strict();
}

const backendAddressPoolItemSchema = childItemSchema("The name of the backend address pool");
const frontendIPConfigurationItemSchema = childItemSchema("The name of the frontend IP configuration");
const inboundNatRuleItemSchema = childItemSchema("The name of the inbound nat rule");
const loadBalancingRuleItemSchema = childItemSchema("The name of the load balancing rule");
const outboundRuleItemSchema = childItemSchema("The name of the outbound rule");
const probeItemSchema = childItemSchema("The name of the probe");

const inboundNatRuleGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    apiVersion: apiVersionSchema,
    name: z.string().min(1).describe("The name of the inbound nat rule"),
    expand: expandSchema,
  })
  .strict();

const inboundNatRuleBodyToolSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    apiVersion: apiVersionSchema,
    name: z.string().min(1).describe("The name of the inbound nat rule"),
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

interface Scope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly loadBalancerName: string;
  readonly apiVersion: string | undefined;
}

function scope(input: {
  subscriptionId: string;
  resourceGroupName: string;
  loadBalancerName: string;
  apiVersion?: string | undefined;
}): Scope {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    loadBalancerName: input.loadBalancerName,
    apiVersion: input.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "load_balancers_list_all",
      description: `Gets all the load balancers in a subscription from GET ${SUB_PATH}.`,
      method: "GET",
      path: SUB_PATH,
      operationId: "LoadBalancers_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<PagedList<LoadBalancer>> =>
          client.loadBalancersListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancers_list",
      description: `Gets all the load balancers in a resource group from GET ${LB_PATH}.`,
      method: "GET",
      path: LB_PATH,
      operationId: "LoadBalancers_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<PagedList<LoadBalancer>> =>
          client.loadBalancersList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancers_get",
      description: `Gets the specified load balancer from GET ${LB_NAME_PATH}.`,
      method: "GET",
      path: LB_NAME_PATH,
      operationId: "LoadBalancers_Get",
      inputSchema: loadBalancerGetSchema,
      handler: (input) =>
        run(loadBalancerGetSchema, input, async (parsed): Promise<LoadBalancer> =>
          client.loadBalancersGet({ ...scope(parsed), expand: parsed.expand })
        ),
    },
    {
      name: "load_balancers_create_or_update",
      description: `Creates or updates a load balancer from PUT ${LB_NAME_PATH}.`,
      method: "PUT",
      path: LB_NAME_PATH,
      operationId: "LoadBalancers_CreateOrUpdate",
      inputSchema: loadBalancerBodyToolSchema,
      handler: (input) =>
        run(loadBalancerBodyToolSchema, input, async (parsed): Promise<LoadBalancer> =>
          client.loadBalancersCreateOrUpdate(scope(parsed), parsed.body)
        ),
    },
    {
      name: "load_balancers_update_tags",
      description: `Updates load balancer tags from PATCH ${LB_NAME_PATH}.`,
      method: "PATCH",
      path: LB_NAME_PATH,
      operationId: "LoadBalancers_UpdateTags",
      inputSchema: tagsToolSchema,
      handler: (input) =>
        run(tagsToolSchema, input, async (parsed): Promise<LoadBalancer> =>
          client.loadBalancersUpdateTags(scope(parsed), { tags: parsed.body.tags })
        ),
    },
    {
      name: "load_balancers_delete",
      description: `Deletes the specified load balancer from DELETE ${LB_NAME_PATH}.`,
      method: "DELETE",
      path: LB_NAME_PATH,
      operationId: "LoadBalancers_Delete",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<undefined> =>
          client.loadBalancersDelete(scope(parsed))
        ),
    },
    {
      name: "load_balancer_backend_address_pools_list",
      description: `Gets all the load balancer backend address pools from GET ${LB_NAME_PATH}/backendAddressPools.`,
      method: "GET",
      path: `${LB_NAME_PATH}/backendAddressPools`,
      operationId: "LoadBalancerBackendAddressPools_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<PagedList<BackendAddressPool>> =>
          client.loadBalancerBackendAddressPoolsList(scope(parsed))
        ),
    },
    {
      name: "load_balancer_backend_address_pools_get",
      description: `Gets a load balancer backend address pool from GET ${LB_NAME_PATH}/backendAddressPools/{backendAddressPoolName}.`,
      method: "GET",
      path: `${LB_NAME_PATH}/backendAddressPools/{backendAddressPoolName}`,
      operationId: "LoadBalancerBackendAddressPools_Get",
      inputSchema: backendAddressPoolItemSchema,
      handler: (input) =>
        run(backendAddressPoolItemSchema, input, async (parsed): Promise<BackendAddressPool> =>
          client.loadBalancerBackendAddressPoolsGet({
            ...scope(parsed),
            backendAddressPoolName: parsed.name,
          })
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_list",
      description: `Gets all the load balancer frontend IP configurations from GET ${LB_NAME_PATH}/frontendIPConfigurations.`,
      method: "GET",
      path: `${LB_NAME_PATH}/frontendIPConfigurations`,
      operationId: "LoadBalancerFrontendIPConfigurations_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(
          loadBalancerSchema,
          input,
          async (parsed): Promise<PagedList<FrontendIPConfiguration>> =>
            client.loadBalancerFrontendIPConfigurationsList(scope(parsed))
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_get",
      description: `Gets a load balancer frontend IP configuration from GET ${LB_NAME_PATH}/frontendIPConfigurations/{frontendIPConfigurationName}.`,
      method: "GET",
      path: `${LB_NAME_PATH}/frontendIPConfigurations/{frontendIPConfigurationName}`,
      operationId: "LoadBalancerFrontendIPConfigurations_Get",
      inputSchema: frontendIPConfigurationItemSchema,
      handler: (input) =>
        run(
          frontendIPConfigurationItemSchema,
          input,
          async (parsed): Promise<FrontendIPConfiguration> =>
            client.loadBalancerFrontendIPConfigurationsGet({
              ...scope(parsed),
              frontendIPConfigurationName: parsed.name,
            })
        ),
    },
    {
      name: "inbound_nat_rules_list",
      description: `Gets all the inbound nat rules in a load balancer from GET ${LB_NAME_PATH}/inboundNatRules.`,
      method: "GET",
      path: `${LB_NAME_PATH}/inboundNatRules`,
      operationId: "InboundNatRules_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<PagedList<InboundNatRule>> =>
          client.inboundNatRulesList(scope(parsed))
        ),
    },
    {
      name: "inbound_nat_rules_get",
      description: `Gets the specified load balancer inbound nat rule from GET ${LB_NAME_PATH}/inboundNatRules/{inboundNatRuleName}.`,
      method: "GET",
      path: `${LB_NAME_PATH}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_Get",
      inputSchema: inboundNatRuleGetSchema,
      handler: (input) =>
        run(inboundNatRuleGetSchema, input, async (parsed): Promise<InboundNatRule> =>
          client.inboundNatRulesGet({
            ...scope(parsed),
            inboundNatRuleName: parsed.name,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "inbound_nat_rules_create_or_update",
      description: `Creates or updates a load balancer inbound nat rule from PUT ${LB_NAME_PATH}/inboundNatRules/{inboundNatRuleName}.`,
      method: "PUT",
      path: `${LB_NAME_PATH}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_CreateOrUpdate",
      inputSchema: inboundNatRuleBodyToolSchema,
      handler: (input) =>
        run(inboundNatRuleBodyToolSchema, input, async (parsed): Promise<InboundNatRule> =>
          client.inboundNatRulesCreateOrUpdate(
            { ...scope(parsed), inboundNatRuleName: parsed.name },
            parsed.body
          )
        ),
    },
    {
      name: "inbound_nat_rules_delete",
      description: `Deletes the specified load balancer inbound nat rule from DELETE ${LB_NAME_PATH}/inboundNatRules/{inboundNatRuleName}.`,
      method: "DELETE",
      path: `${LB_NAME_PATH}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_Delete",
      inputSchema: inboundNatRuleItemSchema,
      handler: (input) =>
        run(inboundNatRuleItemSchema, input, async (parsed): Promise<undefined> =>
          client.inboundNatRulesDelete({ ...scope(parsed), inboundNatRuleName: parsed.name })
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_list",
      description: `Gets all the load balancing rules in a load balancer from GET ${LB_NAME_PATH}/loadBalancingRules.`,
      method: "GET",
      path: `${LB_NAME_PATH}/loadBalancingRules`,
      operationId: "LoadBalancerLoadBalancingRules_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<PagedList<LoadBalancingRule>> =>
          client.loadBalancerLoadBalancingRulesList(scope(parsed))
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_get",
      description: `Gets the specified load balancer load balancing rule from GET ${LB_NAME_PATH}/loadBalancingRules/{loadBalancingRuleName}.`,
      method: "GET",
      path: `${LB_NAME_PATH}/loadBalancingRules/{loadBalancingRuleName}`,
      operationId: "LoadBalancerLoadBalancingRules_Get",
      inputSchema: loadBalancingRuleItemSchema,
      handler: (input) =>
        run(loadBalancingRuleItemSchema, input, async (parsed): Promise<LoadBalancingRule> =>
          client.loadBalancerLoadBalancingRulesGet({
            ...scope(parsed),
            loadBalancingRuleName: parsed.name,
          })
        ),
    },
    {
      name: "load_balancer_network_interfaces_list",
      description: `Gets associated load balancer network interfaces from GET ${LB_NAME_PATH}/networkInterfaces.`,
      method: "GET",
      path: `${LB_NAME_PATH}/networkInterfaces`,
      operationId: "LoadBalancerNetworkInterfaces_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<PagedList<ResourceBase>> =>
          client.loadBalancerNetworkInterfacesList(scope(parsed))
        ),
    },
    {
      name: "load_balancer_outbound_rules_list",
      description: `Gets all the outbound rules in a load balancer from GET ${LB_NAME_PATH}/outboundRules.`,
      method: "GET",
      path: `${LB_NAME_PATH}/outboundRules`,
      operationId: "LoadBalancerOutboundRules_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<PagedList<OutboundRule>> =>
          client.loadBalancerOutboundRulesList(scope(parsed))
        ),
    },
    {
      name: "load_balancer_outbound_rules_get",
      description: `Gets the specified load balancer outbound rule from GET ${LB_NAME_PATH}/outboundRules/{outboundRuleName}.`,
      method: "GET",
      path: `${LB_NAME_PATH}/outboundRules/{outboundRuleName}`,
      operationId: "LoadBalancerOutboundRules_Get",
      inputSchema: outboundRuleItemSchema,
      handler: (input) =>
        run(outboundRuleItemSchema, input, async (parsed): Promise<OutboundRule> =>
          client.loadBalancerOutboundRulesGet({ ...scope(parsed), outboundRuleName: parsed.name })
        ),
    },
    {
      name: "load_balancer_probes_list",
      description: `Gets all the load balancer probes from GET ${LB_NAME_PATH}/probes.`,
      method: "GET",
      path: `${LB_NAME_PATH}/probes`,
      operationId: "LoadBalancerProbes_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<PagedList<Probe>> =>
          client.loadBalancerProbesList(scope(parsed))
        ),
    },
    {
      name: "load_balancer_probes_get",
      description: `Gets a load balancer probe from GET ${LB_NAME_PATH}/probes/{probeName}.`,
      method: "GET",
      path: `${LB_NAME_PATH}/probes/{probeName}`,
      operationId: "LoadBalancerProbes_Get",
      inputSchema: probeItemSchema,
      handler: (input) =>
        run(probeItemSchema, input, async (parsed): Promise<Probe> =>
          client.loadBalancerProbesGet({ ...scope(parsed), probeName: parsed.name })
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
