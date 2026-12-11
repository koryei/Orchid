import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type InboundNatRule,
  type LoadBalancer,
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

/** Semantic MCP server exposing every operation of the Azure Network LoadBalancer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2017-08-01-swagger";
const SERVER_VERSION = "2017-08-01";

/** Upper bounds keep every schema linear-time and memory-bounded under hostile input. */
const MAX_NAME = 256;
const MAX_ID = 2_048;
const MAX_TEXT = 4_096;
const MAX_ITEMS = 256;
const MAX_TAGS = 64;

/** Bounded identifier string (linear validation, no backtracking regex). */
const boundedName = z.string().min(1).max(MAX_NAME);
/** Optional bounded text field. */
const optionalText = z.string().max(MAX_TEXT).optional();
/** Optional bounded identifier field. */
const optionalId = z.string().max(MAX_ID).optional();

const subscriptionId = z
  .string()
  .min(1)
  .max(MAX_NAME)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription");
const apiVersion = z
  .string()
  .min(1)
  .max(MAX_NAME)
  .optional()
  .describe("Client API version; defaults to 2017-08-01");
const resourceGroupName = boundedName.describe("The name of the resource group");
const loadBalancerName = boundedName.describe("The name of the load balancer");
const expand = z
  .string()
  .min(1)
  .max(MAX_TEXT)
  .optional()
  .describe("Expands referenced resources");

const base = { subscriptionId, apiVersion };
const resourceGroup = { ...base, resourceGroupName };
const loadBalancer = { ...resourceGroup, loadBalancerName };

const subResourceSchema = z.object({ id: optionalId }).strict();

const loadBalancerSkuSchema = z
  .object({ name: z.enum(["Basic", "Standard"]).optional() })
  .strict();

const frontendIPConfigurationSchema = z
  .object({
    id: optionalId,
    name: optionalText,
    etag: optionalText,
    zones: z.array(z.string().max(MAX_NAME)).max(MAX_ITEMS).optional(),
    properties: z
      .object({
        privateIPAddress: optionalText,
        privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
        provisioningState: optionalText,
        subnet: subResourceSchema.optional(),
        publicIPAddress: subResourceSchema.optional(),
        inboundNatPools: z.array(subResourceSchema).max(MAX_ITEMS).optional(),
        inboundNatRules: z.array(subResourceSchema).max(MAX_ITEMS).optional(),
        loadBalancingRules: z.array(subResourceSchema).max(MAX_ITEMS).optional(),
        outboundNatRules: z.array(subResourceSchema).max(MAX_ITEMS).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const backendAddressPoolSchema = z
  .object({
    id: optionalId,
    name: optionalText,
    etag: optionalText,
    properties: z
      .object({
        backendIPConfigurations: z.array(subResourceSchema).max(MAX_ITEMS).optional(),
        loadBalancingRules: z.array(subResourceSchema).max(MAX_ITEMS).optional(),
        outboundNatRule: subResourceSchema.optional(),
        provisioningState: optionalText,
      })
      .strict()
      .optional(),
  })
  .strict();

const inboundNatRuleSchema = z
  .object({
    id: optionalId,
    name: optionalText,
    etag: optionalText,
    properties: z
      .object({
        frontendIPConfiguration: subResourceSchema.optional(),
        backendIPConfiguration: subResourceSchema.optional(),
        protocol: z.enum(["Udp", "Tcp"]).optional(),
        frontendPort: z.number().int().min(1).max(65534).optional(),
        backendPort: z.number().int().min(1).max(65535).optional(),
        idleTimeoutInMinutes: z.number().int().min(4).max(30).optional(),
        enableFloatingIP: z.boolean().optional(),
        provisioningState: optionalText,
      })
      .strict()
      .optional(),
  })
  .strict();

const inboundNatPoolSchema = z
  .object({
    id: optionalId,
    name: optionalText,
    etag: optionalText,
    properties: z
      .object({
        protocol: z.enum(["Udp", "Tcp"]).optional(),
        frontendPortRangeStart: z.number().int().min(1).max(65534).optional(),
        frontendPortRangeEnd: z.number().int().min(1).max(65535).optional(),
        backendPort: z.number().int().min(1).max(65535).optional(),
        frontendIPConfiguration: subResourceSchema.optional(),
        provisioningState: optionalText,
      })
      .strict()
      .optional(),
  })
  .strict();

const loadBalancingRuleSchema = z
  .object({
    id: optionalId,
    name: optionalText,
    etag: optionalText,
    properties: z
      .object({
        frontendIPConfiguration: subResourceSchema.optional(),
        backendAddressPool: subResourceSchema.optional(),
        probe: subResourceSchema.optional(),
        protocol: z.enum(["Udp", "Tcp"]).optional(),
        loadDistribution: z.enum(["Default", "SourceIP", "SourceIPProtocol"]).optional(),
        frontendPort: z.number().int().min(1).max(65534).optional(),
        backendPort: z.number().int().min(1).max(65535).optional(),
        idleTimeoutInMinutes: z.number().int().min(4).max(30).optional(),
        enableFloatingIP: z.boolean().optional(),
        disableOutboundSnat: z.boolean().optional(),
        provisioningState: optionalText,
      })
      .strict()
      .optional(),
  })
  .strict();

const outboundNatRuleSchema = z
  .object({
    id: optionalId,
    name: optionalText,
    etag: optionalText,
    properties: z
      .object({
        allocatedOutboundPorts: z.number().int().min(0).max(65535).optional(),
        frontendIPConfigurations: z.array(subResourceSchema).max(MAX_ITEMS).optional(),
        backendAddressPool: subResourceSchema.optional(),
        provisioningState: optionalText,
      })
      .strict()
      .optional(),
  })
  .strict();

const probeSchema = z
  .object({
    id: optionalId,
    name: optionalText,
    etag: optionalText,
    properties: z
      .object({
        protocol: z.enum(["Http", "Tcp"]).optional(),
        port: z.number().int().min(1).max(65535).optional(),
        intervalInSeconds: z.number().int().min(0).max(86_400).optional(),
        numberOfProbes: z.number().int().min(0).max(1_000).optional(),
        requestPath: optionalText,
        loadBalancingRules: z.array(subResourceSchema).max(MAX_ITEMS).optional(),
        provisioningState: optionalText,
      })
      .strict()
      .optional(),
  })
  .strict();

const tagsSchema = z
  .record(z.string().max(MAX_TEXT))
  .refine((tags) => Object.keys(tags).length <= MAX_TAGS, {
    message: `tags must contain at most ${MAX_TAGS} entries`,
  });

const loadBalancerSchema = z
  .object({
    id: optionalId,
    name: optionalText,
    type: optionalText,
    location: optionalText,
    tags: tagsSchema.optional(),
    etag: optionalText,
    sku: loadBalancerSkuSchema.optional(),
    properties: z
      .object({
        frontendIPConfigurations: z.array(frontendIPConfigurationSchema).max(MAX_ITEMS).optional(),
        backendAddressPools: z.array(backendAddressPoolSchema).max(MAX_ITEMS).optional(),
        loadBalancingRules: z.array(loadBalancingRuleSchema).max(MAX_ITEMS).optional(),
        probes: z.array(probeSchema).max(MAX_ITEMS).optional(),
        inboundNatRules: z.array(inboundNatRuleSchema).max(MAX_ITEMS).optional(),
        inboundNatPools: z.array(inboundNatPoolSchema).max(MAX_ITEMS).optional(),
        outboundNatRules: z.array(outboundNatRuleSchema).max(MAX_ITEMS).optional(),
        resourceGuid: optionalText,
        provisioningState: optionalText,
      })
      .strict()
      .optional(),
  })
  .strict();

const listAllSchema = z.object({ ...base }).strict();
const listSchema = z.object({ ...resourceGroup }).strict();
const getLoadBalancerSchema = z.object({ ...loadBalancer, expand }).strict();
const deleteLoadBalancerSchema = z.object({ ...loadBalancer }).strict();
const createLoadBalancerBodySchema = z
  .object({ ...loadBalancer, body: loadBalancerSchema })
  .strict();
const backendPoolListSchema = z.object({ ...loadBalancer }).strict();
const backendPoolGetSchema = z
  .object({ ...loadBalancer, backendAddressPoolName: boundedName })
  .strict();
const frontendListSchema = z.object({ ...loadBalancer }).strict();
const frontendGetSchema = z
  .object({ ...loadBalancer, frontendIPConfigurationName: boundedName })
  .strict();
const inboundNatRuleListSchema = z.object({ ...loadBalancer }).strict();
const inboundNatRuleGetSchema = z
  .object({ ...loadBalancer, inboundNatRuleName: boundedName, expand })
  .strict();
const inboundNatRuleDeleteSchema = z
  .object({ ...loadBalancer, inboundNatRuleName: boundedName })
  .strict();
const inboundNatRuleCreateSchema = z
  .object({ ...loadBalancer, inboundNatRuleName: boundedName, body: inboundNatRuleSchema })
  .strict();
const loadBalancingRuleListSchema = z.object({ ...loadBalancer }).strict();
const loadBalancingRuleGetSchema = z
  .object({ ...loadBalancer, loadBalancingRuleName: boundedName })
  .strict();
const networkInterfaceListSchema = z.object({ ...loadBalancer }).strict();
const probeListSchema = z.object({ ...loadBalancer }).strict();
const probeGetSchema = z.object({ ...loadBalancer, probeName: boundedName }).strict();

function textResult(data: unknown): McpToolResult {
  const text =
    typeof data === "string" ? data : data === undefined ? "ok" : JSON.stringify(data);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "load_balancers_list_all",
      description: "Gets all the load balancers in a subscription (LoadBalancers_ListAll).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers",
      operationId: "LoadBalancers_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed) =>
          client.listAllLoadBalancers({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancers_list",
      description: "Gets all the load balancers in a resource group (LoadBalancers_List).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers",
      operationId: "LoadBalancers_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listLoadBalancers({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
          })
        ),
    },
    {
      name: "load_balancers_delete",
      description: "Deletes the specified load balancer (LoadBalancers_Delete).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
      operationId: "LoadBalancers_Delete",
      inputSchema: deleteLoadBalancerSchema,
      handler: (input) =>
        run(deleteLoadBalancerSchema, input, async (parsed) => {
          await client.deleteLoadBalancer({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
          });
          return { deleted: parsed.loadBalancerName };
        }),
    },
    {
      name: "load_balancers_get",
      description: "Gets the specified load balancer (LoadBalancers_Get).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
      operationId: "LoadBalancers_Get",
      inputSchema: getLoadBalancerSchema,
      handler: (input) =>
        run(getLoadBalancerSchema, input, async (parsed) =>
          client.getLoadBalancer({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "load_balancers_create_or_update",
      description: "Creates or updates a load balancer (LoadBalancers_CreateOrUpdate).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
      operationId: "LoadBalancers_CreateOrUpdate",
      inputSchema: createLoadBalancerBodySchema,
      handler: (input) =>
        run(createLoadBalancerBodySchema, input, async (parsed) =>
          client.createOrUpdateLoadBalancer({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            body: parsed.body as LoadBalancer,
          })
        ),
    },
    {
      name: "load_balancer_backend_address_pools_list",
      description: "Gets all the load balancer backend address pools (LoadBalancerBackendAddressPools_List).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools",
      operationId: "LoadBalancerBackendAddressPools_List",
      inputSchema: backendPoolListSchema,
      handler: (input) =>
        run(backendPoolListSchema, input, async (parsed) =>
          client.listBackendAddressPools({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
          })
        ),
    },
    {
      name: "load_balancer_backend_address_pools_get",
      description: "Gets a load balancer backend address pool (LoadBalancerBackendAddressPools_Get).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}",
      operationId: "LoadBalancerBackendAddressPools_Get",
      inputSchema: backendPoolGetSchema,
      handler: (input) =>
        run(backendPoolGetSchema, input, async (parsed) =>
          client.getBackendAddressPool({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            childResourceName: parsed.backendAddressPoolName,
          })
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_list",
      description: "Gets all the load balancer frontend IP configurations (LoadBalancerFrontendIPConfigurations_List).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations",
      operationId: "LoadBalancerFrontendIPConfigurations_List",
      inputSchema: frontendListSchema,
      handler: (input) =>
        run(frontendListSchema, input, async (parsed) =>
          client.listFrontendIPConfigurations({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
          })
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_get",
      description: "Gets a load balancer frontend IP configuration (LoadBalancerFrontendIPConfigurations_Get).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}",
      operationId: "LoadBalancerFrontendIPConfigurations_Get",
      inputSchema: frontendGetSchema,
      handler: (input) =>
        run(frontendGetSchema, input, async (parsed) =>
          client.getFrontendIPConfiguration({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            childResourceName: parsed.frontendIPConfigurationName,
          })
        ),
    },
    {
      name: "inbound_nat_rules_list",
      description: "Gets all the inbound NAT rules in a load balancer (InboundNatRules_List).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules",
      operationId: "InboundNatRules_List",
      inputSchema: inboundNatRuleListSchema,
      handler: (input) =>
        run(inboundNatRuleListSchema, input, async (parsed) =>
          client.listInboundNatRules({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
          })
        ),
    },
    {
      name: "inbound_nat_rules_delete",
      description: "Deletes the specified load balancer inbound NAT rule (InboundNatRules_Delete).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
      operationId: "InboundNatRules_Delete",
      inputSchema: inboundNatRuleDeleteSchema,
      handler: (input) =>
        run(inboundNatRuleDeleteSchema, input, async (parsed) => {
          await client.deleteInboundNatRule({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            childResourceName: parsed.inboundNatRuleName,
          });
          return { deleted: parsed.inboundNatRuleName };
        }),
    },
    {
      name: "inbound_nat_rules_get",
      description: "Gets the specified load balancer inbound NAT rule (InboundNatRules_Get).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
      operationId: "InboundNatRules_Get",
      inputSchema: inboundNatRuleGetSchema,
      handler: (input) =>
        run(inboundNatRuleGetSchema, input, async (parsed) =>
          client.getInboundNatRule({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            childResourceName: parsed.inboundNatRuleName,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "inbound_nat_rules_create_or_update",
      description: "Creates or updates a load balancer inbound NAT rule (InboundNatRules_CreateOrUpdate).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
      operationId: "InboundNatRules_CreateOrUpdate",
      inputSchema: inboundNatRuleCreateSchema,
      handler: (input) =>
        run(inboundNatRuleCreateSchema, input, async (parsed) =>
          client.createOrUpdateInboundNatRule({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            childResourceName: parsed.inboundNatRuleName,
            body: parsed.body as InboundNatRule,
          })
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_list",
      description: "Gets all the load balancing rules in a load balancer (LoadBalancerLoadBalancingRules_List).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules",
      operationId: "LoadBalancerLoadBalancingRules_List",
      inputSchema: loadBalancingRuleListSchema,
      handler: (input) =>
        run(loadBalancingRuleListSchema, input, async (parsed) =>
          client.listLoadBalancingRules({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
          })
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_get",
      description: "Gets the specified load balancer load balancing rule (LoadBalancerLoadBalancingRules_Get).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}",
      operationId: "LoadBalancerLoadBalancingRules_Get",
      inputSchema: loadBalancingRuleGetSchema,
      handler: (input) =>
        run(loadBalancingRuleGetSchema, input, async (parsed) =>
          client.getLoadBalancingRule({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            childResourceName: parsed.loadBalancingRuleName,
          })
        ),
    },
    {
      name: "load_balancer_network_interfaces_list",
      description: "Gets associated load balancer network interfaces (LoadBalancerNetworkInterfaces_List).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/networkInterfaces",
      operationId: "LoadBalancerNetworkInterfaces_List",
      inputSchema: networkInterfaceListSchema,
      handler: (input) =>
        run(networkInterfaceListSchema, input, async (parsed) =>
          client.listLoadBalancerNetworkInterfaces({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
          })
        ),
    },
    {
      name: "load_balancer_probes_list",
      description: "Gets all the load balancer probes (LoadBalancerProbes_List).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes",
      operationId: "LoadBalancerProbes_List",
      inputSchema: probeListSchema,
      handler: (input) =>
        run(probeListSchema, input, async (parsed) =>
          client.listLoadBalancerProbes({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
          })
        ),
    },
    {
      name: "load_balancer_probes_get",
      description: "Gets a load balancer probe (LoadBalancerProbes_Get).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}",
      operationId: "LoadBalancerProbes_Get",
      inputSchema: probeGetSchema,
      handler: (input) =>
        run(probeGetSchema, input, async (parsed) =>
          client.getLoadBalancerProbe({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            childResourceName: parsed.probeName,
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
