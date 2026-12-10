import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackendAddressPool,
  type ClientOptions,
  type FrontendIPConfiguration,
  type InboundNatRule,
  type ListResult,
  type LoadBalancer,
  type LoadBalancingRule,
  type NetworkInterface,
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

/** Semantic MCP server exposing every operation of the load balancers API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";
const LB = "Microsoft.Network/loadBalancers";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const loadBalancerNameSchema = z.string().min(1).describe("The name of the load balancer.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-10-01");
const expandSchema = z.string().optional().describe("Expands referenced resources ($expand).");

const baseFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  loadBalancerName: loadBalancerNameSchema,
  apiVersion: apiVersionSchema,
};

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();
const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema, apiVersion: apiVersionSchema })
  .strict();
const loadBalancerSchema = z.object(baseFields).strict();
const loadBalancerGetSchema = z.object({ ...baseFields, expand: expandSchema }).strict();
const subResourceSchema = z.object({ id: z.string().optional() }).passthrough();
const tagsBodySchema = z
  .object({ body: z.object({ tags: z.record(z.string()).optional() }).strict().describe("Tags object for patch operations.") })
  .strict();
const loadBalancerBodySchema = z
  .object({
    body: z
      .object({
        id: z.string().optional(),
        location: z.string().optional(),
        name: z.string().optional(),
        tags: z.record(z.string()).optional(),
        type: z.string().optional(),
        etag: z.string().optional(),
        sku: z.object({ name: z.enum(["Basic", "Standard"]).optional() }).strict().optional(),
        properties: z
          .object({
            backendAddressPools: z.array(subResourceSchema).optional(),
            frontendIPConfigurations: z.array(subResourceSchema).optional(),
            inboundNatPools: z.array(subResourceSchema).optional(),
            inboundNatRules: z.array(subResourceSchema).optional(),
            loadBalancingRules: z.array(subResourceSchema).optional(),
            outboundRules: z.array(subResourceSchema).optional(),
            probes: z.array(subResourceSchema).optional(),
            provisioningState: z.string().optional(),
            resourceGuid: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("LoadBalancer resource payload."),
  })
  .strict();
const backendAddressPoolSchema = z
  .object({ ...baseFields, backendAddressPoolName: z.string().min(1).describe("The name of the backend address pool.") })
  .strict();
const frontendIPConfigurationSchema = z
  .object({
    ...baseFields,
    frontendIPConfigurationName: z.string().min(1).describe("The name of the frontend IP configuration."),
  })
  .strict();
const inboundNatRuleSchema = z
  .object({ ...baseFields, inboundNatRuleName: z.string().min(1).describe("The name of the inbound NAT rule.") })
  .strict();
const inboundNatRuleGetSchema = z
  .object({ ...baseFields, inboundNatRuleName: z.string().min(1), expand: expandSchema })
  .strict();
const inboundNatRuleBodySchema = z
  .object({
    ...baseFields,
    inboundNatRuleName: z.string().min(1),
    body: z
      .object({
        id: z.string().optional(),
        name: z.string().optional(),
        etag: z.string().optional(),
        properties: z
          .object({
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
      .describe("InboundNatRule resource payload."),
  })
  .strict();
const loadBalancingRuleSchema = z
  .object({ ...baseFields, loadBalancingRuleName: z.string().min(1).describe("The name of the load balancing rule.") })
  .strict();
const outboundRuleSchema = z
  .object({ ...baseFields, outboundRuleName: z.string().min(1).describe("The name of the outbound rule.") })
  .strict();
const probeSchema = z
  .object({ ...baseFields, probeName: z.string().min(1).describe("The name of the probe.") })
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

function tool<Schema extends z.ZodTypeAny, Out>(
  meta: { name: string; description: string; method: string; path: string; operationId: string },
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): McpTool<Schema> {
  return {
    ...meta,
    inputSchema,
    handler: (input: unknown) => run(inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const lbPath = (suffix: string): string =>
    `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}${suffix}`;
  return [
    tool(
      {
        name: "load_balancers_list_all",
        description: `Gets all the load balancers in a subscription via GET /subscriptions/{subscriptionId}/providers/${LB}.`,
        method: "GET",
        path: `/subscriptions/{subscriptionId}/providers/${LB}`,
        operationId: "LoadBalancers_ListAll",
      },
      subscriptionSchema,
      (p): Promise<ListResult<LoadBalancer>> => client.loadBalancersListAll(p)
    ),
    tool(
      {
        name: "load_balancers_list",
        description: `Gets all the load balancers in a resource group via GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}.`,
        method: "GET",
        path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}`,
        operationId: "LoadBalancers_List",
      },
      resourceGroupSchema,
      (p): Promise<ListResult<LoadBalancer>> => client.loadBalancersList(p)
    ),
    tool(
      {
        name: "load_balancers_delete",
        description: "Deletes the specified load balancer.",
        method: "DELETE",
        path: lbPath(""),
        operationId: "LoadBalancers_Delete",
      },
      loadBalancerSchema,
      (p): Promise<void> => client.loadBalancersDelete(p)
    ),
    tool(
      {
        name: "load_balancers_get",
        description: "Gets the specified load balancer.",
        method: "GET",
        path: lbPath(""),
        operationId: "LoadBalancers_Get",
      },
      loadBalancerGetSchema,
      (p): Promise<LoadBalancer> => client.loadBalancersGet(p)
    ),
    tool(
      {
        name: "load_balancers_update_tags",
        description: "Updates a load balancer tags.",
        method: "PATCH",
        path: lbPath(""),
        operationId: "LoadBalancers_UpdateTags",
      },
      z.object({ ...baseFields, ...tagsBodySchema.shape }).strict(),
      (p): Promise<LoadBalancer> =>
        client.loadBalancersUpdateTags({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          loadBalancerName: p.loadBalancerName,
          apiVersion: p.apiVersion,
          body: p.body,
        })
    ),
    tool(
      {
        name: "load_balancers_create_or_update",
        description: "Creates or updates a load balancer.",
        method: "PUT",
        path: lbPath(""),
        operationId: "LoadBalancers_CreateOrUpdate",
      },
      z.object({ ...baseFields, ...loadBalancerBodySchema.shape }).strict(),
      (p): Promise<LoadBalancer> =>
        client.loadBalancersCreateOrUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          loadBalancerName: p.loadBalancerName,
          apiVersion: p.apiVersion,
          body: p.body,
        })
    ),
    tool(
      {
        name: "load_balancer_backend_address_pools_list",
        description: "Gets all the load balancer backed address pools.",
        method: "GET",
        path: lbPath("/backendAddressPools"),
        operationId: "LoadBalancerBackendAddressPools_List",
      },
      loadBalancerSchema,
      (p): Promise<ListResult<BackendAddressPool>> => client.backendAddressPoolsList(p)
    ),
    tool(
      {
        name: "load_balancer_backend_address_pools_get",
        description: "Gets load balancer backend address pool.",
        method: "GET",
        path: lbPath("/backendAddressPools/{backendAddressPoolName}"),
        operationId: "LoadBalancerBackendAddressPools_Get",
      },
      backendAddressPoolSchema,
      (p): Promise<BackendAddressPool> => client.backendAddressPoolsGet(p)
    ),
    tool(
      {
        name: "load_balancer_frontend_ip_configurations_list",
        description: "Gets all the load balancer frontend IP configurations.",
        method: "GET",
        path: lbPath("/frontendIPConfigurations"),
        operationId: "LoadBalancerFrontendIPConfigurations_List",
      },
      loadBalancerSchema,
      (p): Promise<ListResult<FrontendIPConfiguration>> => client.frontendIPConfigurationsList(p)
    ),
    tool(
      {
        name: "load_balancer_frontend_ip_configurations_get",
        description: "Gets load balancer frontend IP configuration.",
        method: "GET",
        path: lbPath("/frontendIPConfigurations/{frontendIPConfigurationName}"),
        operationId: "LoadBalancerFrontendIPConfigurations_Get",
      },
      frontendIPConfigurationSchema,
      (p): Promise<FrontendIPConfiguration> => client.frontendIPConfigurationsGet(p)
    ),
    tool(
      {
        name: "inbound_nat_rules_list",
        description: "Gets all the inbound nat rules in a load balancer.",
        method: "GET",
        path: lbPath("/inboundNatRules"),
        operationId: "InboundNatRules_List",
      },
      loadBalancerSchema,
      (p): Promise<ListResult<InboundNatRule>> => client.inboundNatRulesList(p)
    ),
    tool(
      {
        name: "inbound_nat_rules_delete",
        description: "Deletes the specified load balancer inbound nat rule.",
        method: "DELETE",
        path: lbPath("/inboundNatRules/{inboundNatRuleName}"),
        operationId: "InboundNatRules_Delete",
      },
      inboundNatRuleSchema,
      (p): Promise<void> => client.inboundNatRulesDelete(p)
    ),
    tool(
      {
        name: "inbound_nat_rules_get",
        description: "Gets the specified load balancer inbound nat rule.",
        method: "GET",
        path: lbPath("/inboundNatRules/{inboundNatRuleName}"),
        operationId: "InboundNatRules_Get",
      },
      inboundNatRuleGetSchema,
      (p): Promise<InboundNatRule> => client.inboundNatRulesGet(p)
    ),
    tool(
      {
        name: "inbound_nat_rules_create_or_update",
        description: "Creates or updates a load balancer inbound nat rule.",
        method: "PUT",
        path: lbPath("/inboundNatRules/{inboundNatRuleName}"),
        operationId: "InboundNatRules_CreateOrUpdate",
      },
      inboundNatRuleBodySchema,
      (p): Promise<InboundNatRule> =>
        client.inboundNatRulesCreateOrUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          loadBalancerName: p.loadBalancerName,
          inboundNatRuleName: p.inboundNatRuleName,
          apiVersion: p.apiVersion,
          body: p.body,
        })
    ),
    tool(
      {
        name: "load_balancer_load_balancing_rules_list",
        description: "Gets all the load balancing rules in a load balancer.",
        method: "GET",
        path: lbPath("/loadBalancingRules"),
        operationId: "LoadBalancerLoadBalancingRules_List",
      },
      loadBalancerSchema,
      (p): Promise<ListResult<LoadBalancingRule>> => client.loadBalancingRulesList(p)
    ),
    tool(
      {
        name: "load_balancer_load_balancing_rules_get",
        description: "Gets the specified load balancer load balancing rule.",
        method: "GET",
        path: lbPath("/loadBalancingRules/{loadBalancingRuleName}"),
        operationId: "LoadBalancerLoadBalancingRules_Get",
      },
      loadBalancingRuleSchema,
      (p): Promise<LoadBalancingRule> => client.loadBalancingRulesGet(p)
    ),
    tool(
      {
        name: "load_balancer_network_interfaces_list",
        description: "Gets associated load balancer network interfaces.",
        method: "GET",
        path: lbPath("/networkInterfaces"),
        operationId: "LoadBalancerNetworkInterfaces_List",
      },
      loadBalancerSchema,
      (p): Promise<ListResult<NetworkInterface>> => client.networkInterfacesList(p)
    ),
    tool(
      {
        name: "load_balancer_outbound_rules_list",
        description: "Gets all the outbound rules in a load balancer.",
        method: "GET",
        path: lbPath("/outboundRules"),
        operationId: "LoadBalancerOutboundRules_List",
      },
      loadBalancerSchema,
      (p): Promise<ListResult<OutboundRule>> => client.outboundRulesList(p)
    ),
    tool(
      {
        name: "load_balancer_outbound_rules_get",
        description: "Gets the specified load balancer outbound rule.",
        method: "GET",
        path: lbPath("/outboundRules/{outboundRuleName}"),
        operationId: "LoadBalancerOutboundRules_Get",
      },
      outboundRuleSchema,
      (p): Promise<OutboundRule> => client.outboundRulesGet(p)
    ),
    tool(
      {
        name: "load_balancer_probes_list",
        description: "Gets all the load balancer probes.",
        method: "GET",
        path: lbPath("/probes"),
        operationId: "LoadBalancerProbes_List",
      },
      loadBalancerSchema,
      (p): Promise<ListResult<Probe>> => client.probesList(p)
    ),
    tool(
      {
        name: "load_balancer_probes_get",
        description: "Gets load balancer probe.",
        method: "GET",
        path: lbPath("/probes/{probeName}"),
        operationId: "LoadBalancerProbes_Get",
      },
      probeSchema,
      (p): Promise<Probe> => client.probesGet(p)
    ),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
