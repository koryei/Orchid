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

/** Semantic MCP server exposing every operation of the Azure LoadBalancer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2018-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers";
const LB_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const LB_PATH = `${LB_COLLECTION_PATH}/{loadBalancerName}`;
const NAT_RULE_PATH = `${LB_PATH}/inboundNatRules/{inboundNatRuleName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-08-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const loadBalancerNameSchema = z.string().min(1).describe("The name of the load balancer");

const expandSchema = z.string().min(1).optional().describe("Expands referenced resources");

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = subscriptionSchema
  .extend({ resourceGroupName: resourceGroupNameSchema })
  .strict();

const loadBalancerSchema = resourceGroupSchema.extend({ loadBalancerName: loadBalancerNameSchema }).strict();

const loadBalancerExpandSchema = loadBalancerSchema.extend({ expand: expandSchema }).strict();

const backendAddressPoolSchema = loadBalancerSchema
  .extend({ backendAddressPoolName: z.string().min(1).describe("The name of the backend address pool") })
  .strict();

const frontendIPConfigurationSchema = loadBalancerSchema
  .extend({
    frontendIPConfigurationName: z.string().min(1).describe("The name of the frontend IP configuration"),
  })
  .strict();

const inboundNatRuleSchema = loadBalancerSchema
  .extend({ inboundNatRuleName: z.string().min(1).describe("The name of the inbound nat rule") })
  .strict();

const inboundNatRuleExpandSchema = inboundNatRuleSchema.extend({ expand: expandSchema }).strict();

const loadBalancingRuleSchema = loadBalancerSchema
  .extend({ loadBalancingRuleName: z.string().min(1).describe("The name of the load balancing rule") })
  .strict();

const outboundRuleSchema = loadBalancerSchema
  .extend({ outboundRuleName: z.string().min(1).describe("The name of the outbound rule") })
  .strict();

const probeSchema = loadBalancerSchema
  .extend({ probeName: z.string().min(1).describe("The name of the probe") })
  .strict();

const subResourceSchema = z.object({ id: z.string().optional() }).strict();

const tagsObjectSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags") })
  .strict()
  .describe("Tags object for patch operations");

const loadBalancerBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    sku: z.object({ name: z.enum(["Basic", "Standard"]).optional() }).strict().optional(),
    properties: z
      .object({
        backendAddressPools: z.array(z.record(z.unknown())).optional(),
        frontendIPConfigurations: z.array(z.record(z.unknown())).optional(),
        inboundNatPools: z.array(z.record(z.unknown())).optional(),
        inboundNatRules: z.array(z.record(z.unknown())).optional(),
        loadBalancingRules: z.array(z.record(z.unknown())).optional(),
        outboundRules: z.array(z.record(z.unknown())).optional(),
        probes: z.array(z.record(z.unknown())).optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to the create or update load balancer operation");

const inboundNatRuleBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        backendIPConfiguration: subResourceSchema.optional(),
        backendPort: z.number().int().optional(),
        enableFloatingIP: z.boolean().optional(),
        enableTcpReset: z.boolean().optional(),
        frontendIPConfiguration: subResourceSchema.optional(),
        frontendPort: z.number().int().optional(),
        idleTimeoutInMinutes: z.number().int().optional(),
        protocol: z.enum(["Udp", "Tcp", "All"]).optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to the create or update inbound nat rule operation");

const updateTagsSchema = loadBalancerSchema.extend({ body: tagsObjectSchema }).strict();
const createOrUpdateSchema = loadBalancerSchema.extend({ body: loadBalancerBodySchema }).strict();
const natRuleCreateOrUpdateSchema = inboundNatRuleSchema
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "load_balancers_list_all",
      description: "Gets all the load balancers in a subscription from GET " + SUBSCRIPTION_PATH + ".",
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "LoadBalancers_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<LoadBalancerListResult> =>
          client.loadBalancersListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancers_list",
      description: "Gets all the load balancers in a resource group from GET " + LB_COLLECTION_PATH + ".",
      method: "GET",
      path: LB_COLLECTION_PATH,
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
      description: "Deletes the specified load balancer from DELETE " + LB_PATH + ".",
      method: "DELETE",
      path: LB_PATH,
      operationId: "LoadBalancers_Delete",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<null> => {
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
      description: "Gets the specified load balancer from GET " + LB_PATH + ".",
      method: "GET",
      path: LB_PATH,
      operationId: "LoadBalancers_Get",
      inputSchema: loadBalancerExpandSchema,
      handler: (input) =>
        run(loadBalancerExpandSchema, input, async (parsed): Promise<LoadBalancer> =>
          client.loadBalancersGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancers_update_tags",
      description: "Updates a load balancer tags from PATCH " + LB_PATH + ".",
      method: "PATCH",
      path: LB_PATH,
      operationId: "LoadBalancers_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<LoadBalancer> =>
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
      description: "Creates or updates a load balancer from PUT " + LB_PATH + ".",
      method: "PUT",
      path: LB_PATH,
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
      description: "Gets all the load balancer backend address pools from GET " + LB_PATH + "/backendAddressPools.",
      method: "GET",
      path: `${LB_PATH}/backendAddressPools`,
      operationId: "LoadBalancerBackendAddressPools_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<LoadBalancerBackendAddressPoolListResult> =>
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
      description:
        "Gets load balancer backend address pool from GET " + LB_PATH + "/backendAddressPools/{backendAddressPoolName}.",
      method: "GET",
      path: `${LB_PATH}/backendAddressPools/{backendAddressPoolName}`,
      operationId: "LoadBalancerBackendAddressPools_Get",
      inputSchema: backendAddressPoolSchema,
      handler: (input) =>
        run(backendAddressPoolSchema, input, async (parsed): Promise<BackendAddressPool> =>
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
      description:
        "Gets all the load balancer frontend IP configurations from GET " + LB_PATH + "/frontendIPConfigurations.",
      method: "GET",
      path: `${LB_PATH}/frontendIPConfigurations`,
      operationId: "LoadBalancerFrontendIPConfigurations_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<LoadBalancerFrontendIPConfigurationListResult> =>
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
      description:
        "Gets load balancer frontend IP configuration from GET " +
        LB_PATH +
        "/frontendIPConfigurations/{frontendIPConfigurationName}.",
      method: "GET",
      path: `${LB_PATH}/frontendIPConfigurations/{frontendIPConfigurationName}`,
      operationId: "LoadBalancerFrontendIPConfigurations_Get",
      inputSchema: frontendIPConfigurationSchema,
      handler: (input) =>
        run(frontendIPConfigurationSchema, input, async (parsed): Promise<FrontendIPConfiguration> =>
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
      description: "Gets all the inbound nat rules in a load balancer from GET " + LB_PATH + "/inboundNatRules.",
      method: "GET",
      path: `${LB_PATH}/inboundNatRules`,
      operationId: "InboundNatRules_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<InboundNatRuleListResult> =>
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
      description: "Deletes the specified load balancer inbound nat rule from DELETE " + NAT_RULE_PATH + ".",
      method: "DELETE",
      path: NAT_RULE_PATH,
      operationId: "InboundNatRules_Delete",
      inputSchema: inboundNatRuleSchema,
      handler: (input) =>
        run(inboundNatRuleSchema, input, async (parsed): Promise<null> => {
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
      description: "Gets the specified load balancer inbound nat rule from GET " + NAT_RULE_PATH + ".",
      method: "GET",
      path: NAT_RULE_PATH,
      operationId: "InboundNatRules_Get",
      inputSchema: inboundNatRuleExpandSchema,
      handler: (input) =>
        run(inboundNatRuleExpandSchema, input, async (parsed): Promise<InboundNatRule> =>
          client.inboundNatRulesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            inboundNatRuleName: parsed.inboundNatRuleName,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "inbound_nat_rules_create_or_update",
      description: "Creates or updates a load balancer inbound nat rule from PUT " + NAT_RULE_PATH + ".",
      method: "PUT",
      path: NAT_RULE_PATH,
      operationId: "InboundNatRules_CreateOrUpdate",
      inputSchema: natRuleCreateOrUpdateSchema,
      handler: (input) =>
        run(natRuleCreateOrUpdateSchema, input, async (parsed): Promise<InboundNatRule> =>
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
      description: "Gets all the load balancing rules in a load balancer from GET " + LB_PATH + "/loadBalancingRules.",
      method: "GET",
      path: `${LB_PATH}/loadBalancingRules`,
      operationId: "LoadBalancerLoadBalancingRules_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<LoadBalancerLoadBalancingRuleListResult> =>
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
      description:
        "Gets the specified load balancer load balancing rule from GET " +
        LB_PATH +
        "/loadBalancingRules/{loadBalancingRuleName}.",
      method: "GET",
      path: `${LB_PATH}/loadBalancingRules/{loadBalancingRuleName}`,
      operationId: "LoadBalancerLoadBalancingRules_Get",
      inputSchema: loadBalancingRuleSchema,
      handler: (input) =>
        run(loadBalancingRuleSchema, input, async (parsed): Promise<LoadBalancingRule> =>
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
      description: "Gets associated load balancer network interfaces from GET " + LB_PATH + "/networkInterfaces.",
      method: "GET",
      path: `${LB_PATH}/networkInterfaces`,
      operationId: "LoadBalancerNetworkInterfaces_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<NetworkInterfaceListResult> =>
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
      description: "Gets all the outbound rules in a load balancer from GET " + LB_PATH + "/outboundRules.",
      method: "GET",
      path: `${LB_PATH}/outboundRules`,
      operationId: "LoadBalancerOutboundRules_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<LoadBalancerOutboundRuleListResult> =>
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
      description:
        "Gets the specified load balancer outbound rule from GET " +
        LB_PATH +
        "/outboundRules/{outboundRuleName}.",
      method: "GET",
      path: `${LB_PATH}/outboundRules/{outboundRuleName}`,
      operationId: "LoadBalancerOutboundRules_Get",
      inputSchema: outboundRuleSchema,
      handler: (input) =>
        run(outboundRuleSchema, input, async (parsed): Promise<OutboundRule> =>
          client.loadBalancerOutboundRulesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            outboundRuleName: parsed.outboundRuleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancer_probes_list",
      description: "Gets all the load balancer probes from GET " + LB_PATH + "/probes.",
      method: "GET",
      path: `${LB_PATH}/probes`,
      operationId: "LoadBalancerProbes_List",
      inputSchema: loadBalancerSchema,
      handler: (input) =>
        run(loadBalancerSchema, input, async (parsed): Promise<LoadBalancerProbeListResult> =>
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
      description: "Gets load balancer probe from GET " + LB_PATH + "/probes/{probeName}.",
      method: "GET",
      path: `${LB_PATH}/probes/{probeName}`,
      operationId: "LoadBalancerProbes_Get",
      inputSchema: probeSchema,
      handler: (input) =>
        run(probeSchema, input, async (parsed): Promise<Probe> =>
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

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
