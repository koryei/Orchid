import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the Azure load balancer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const LB = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}";

const subscriptionId = z.string().min(1).describe("Azure subscription id");
const resourceGroupName = z.string().min(1).describe("Resource group name");
const loadBalancerName = z.string().min(1).describe("Load balancer name");
const expand = z.string().min(1).optional().describe("Expands referenced resources");
const tagsSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags") })
  .strict();
const jsonObject: z.ZodType<JsonObject> = z.record(z.unknown());
const loadBalancerBody = jsonObject.describe("LoadBalancer resource payload");
const inboundNatRuleBody = jsonObject.describe("InboundNatRule resource payload");

const subscriptionOnly = z.object({ subscriptionId }).strict();
const groupLevel = z.object({ subscriptionId, resourceGroupName }).strict();
const lbLevel = z.object({ subscriptionId, resourceGroupName, loadBalancerName }).strict();
const lbGet = z
  .object({ subscriptionId, resourceGroupName, loadBalancerName, expand })
  .strict();
const natRuleLevel = z
  .object({
    subscriptionId,
    resourceGroupName,
    loadBalancerName,
    inboundNatRuleName: z.string().min(1).describe("Inbound NAT rule name"),
  })
  .strict();
const natRuleGet = z
  .object({
    subscriptionId,
    resourceGroupName,
    loadBalancerName,
    inboundNatRuleName: z.string().min(1).describe("Inbound NAT rule name"),
    expand,
  })
  .strict();
const backendPoolLevel = z
  .object({
    subscriptionId,
    resourceGroupName,
    loadBalancerName,
    backendAddressPoolName: z.string().min(1).describe("Backend address pool name"),
  })
  .strict();
const frontendLevel = z
  .object({
    subscriptionId,
    resourceGroupName,
    loadBalancerName,
    frontendIPConfigurationName: z.string().min(1).describe("Frontend IP configuration name"),
  })
  .strict();
const lbRuleLevel = z
  .object({
    subscriptionId,
    resourceGroupName,
    loadBalancerName,
    loadBalancingRuleName: z.string().min(1).describe("Load balancing rule name"),
  })
  .strict();
const probeLevel = z
  .object({
    subscriptionId,
    resourceGroupName,
    loadBalancerName,
    probeName: z.string().min(1).describe("Probe name"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ")));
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
      description: "Gets all the load balancers in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers",
      operationId: "LoadBalancers_ListAll",
      inputSchema: subscriptionOnly,
      handler: (input) =>
        run(subscriptionOnly, input, (p) => client.loadBalancersListAll(p.subscriptionId)),
    },
    {
      name: "load_balancers_list",
      description: "Gets all the load balancers in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers",
      operationId: "LoadBalancers_List",
      inputSchema: groupLevel,
      handler: (input) =>
        run(groupLevel, input, (p) => client.loadBalancersList(p.subscriptionId, p.resourceGroupName)),
    },
    {
      name: "load_balancers_delete",
      description: "Deletes the specified load balancer.",
      method: "DELETE",
      path: LB,
      operationId: "LoadBalancers_Delete",
      inputSchema: lbLevel,
      handler: (input) =>
        run(lbLevel, input, (p) => client.loadBalancersDelete(p.subscriptionId, p.resourceGroupName, p.loadBalancerName)),
    },
    {
      name: "load_balancers_get",
      description: "Gets the specified load balancer.",
      method: "GET",
      path: LB,
      operationId: "LoadBalancers_Get",
      inputSchema: lbGet,
      handler: (input) =>
        run(lbGet, input, (p) =>
          client.loadBalancersGet(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, { expand: p.expand })
        ),
    },
    {
      name: "load_balancers_update_tags",
      description: "Updates a load balancer tags.",
      method: "PATCH",
      path: LB,
      operationId: "LoadBalancers_UpdateTags",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          loadBalancerName,
          parameters: tagsSchema.describe("Parameters supplied to update load balancer tags"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              loadBalancerName,
              parameters: tagsSchema,
            })
            .strict(),
          input,
          (p) =>
            client.loadBalancersUpdateTags(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, p.parameters)
        ),
    },
    {
      name: "load_balancers_create_or_update",
      description: "Creates or updates a load balancer.",
      method: "PUT",
      path: LB,
      operationId: "LoadBalancers_CreateOrUpdate",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, loadBalancerName, parameters: loadBalancerBody })
        .strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, loadBalancerName, parameters: loadBalancerBody }).strict(),
          input,
          (p) =>
            client.loadBalancersCreateOrUpdate(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, p.parameters)
        ),
    },
    {
      name: "load_balancer_backend_address_pools_list",
      description: "Gets all the load balancer backed address pools.",
      method: "GET",
      path: `${LB}/backendAddressPools`,
      operationId: "LoadBalancerBackendAddressPools_List",
      inputSchema: lbLevel,
      handler: (input) =>
        run(lbLevel, input, (p) =>
          client.loadBalancerBackendAddressPoolsList(p.subscriptionId, p.resourceGroupName, p.loadBalancerName)
        ),
    },
    {
      name: "load_balancer_backend_address_pools_get",
      description: "Gets load balancer backend address pool.",
      method: "GET",
      path: `${LB}/backendAddressPools/{backendAddressPoolName}`,
      operationId: "LoadBalancerBackendAddressPools_Get",
      inputSchema: backendPoolLevel,
      handler: (input) =>
        run(backendPoolLevel, input, (p) =>
          client.loadBalancerBackendAddressPoolsGet(
            p.subscriptionId,
            p.resourceGroupName,
            p.loadBalancerName,
            p.backendAddressPoolName
          )
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_list",
      description: "Gets all the load balancer frontend IP configurations.",
      method: "GET",
      path: `${LB}/frontendIPConfigurations`,
      operationId: "LoadBalancerFrontendIPConfigurations_List",
      inputSchema: lbLevel,
      handler: (input) =>
        run(lbLevel, input, (p) =>
          client.loadBalancerFrontendIPConfigurationsList(p.subscriptionId, p.resourceGroupName, p.loadBalancerName)
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_get",
      description: "Gets load balancer frontend IP configuration.",
      method: "GET",
      path: `${LB}/frontendIPConfigurations/{frontendIPConfigurationName}`,
      operationId: "LoadBalancerFrontendIPConfigurations_Get",
      inputSchema: frontendLevel,
      handler: (input) =>
        run(frontendLevel, input, (p) =>
          client.loadBalancerFrontendIPConfigurationsGet(
            p.subscriptionId,
            p.resourceGroupName,
            p.loadBalancerName,
            p.frontendIPConfigurationName
          )
        ),
    },
    {
      name: "inbound_nat_rules_list",
      description: "Gets all the inbound nat rules in a load balancer.",
      method: "GET",
      path: `${LB}/inboundNatRules`,
      operationId: "InboundNatRules_List",
      inputSchema: lbLevel,
      handler: (input) =>
        run(lbLevel, input, (p) => client.inboundNatRulesList(p.subscriptionId, p.resourceGroupName, p.loadBalancerName)),
    },
    {
      name: "inbound_nat_rules_delete",
      description: "Deletes the specified load balancer inbound nat rule.",
      method: "DELETE",
      path: `${LB}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_Delete",
      inputSchema: natRuleLevel,
      handler: (input) =>
        run(natRuleLevel, input, (p) =>
          client.inboundNatRulesDelete(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, p.inboundNatRuleName)
        ),
    },
    {
      name: "inbound_nat_rules_get",
      description: "Gets the specified load balancer inbound nat rule.",
      method: "GET",
      path: `${LB}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_Get",
      inputSchema: natRuleGet,
      handler: (input) =>
        run(natRuleGet, input, (p) =>
          client.inboundNatRulesGet(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, p.inboundNatRuleName, {
            expand: p.expand,
          })
        ),
    },
    {
      name: "inbound_nat_rules_create_or_update",
      description: "Creates or updates a load balancer inbound nat rule.",
      method: "PUT",
      path: `${LB}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          loadBalancerName,
          inboundNatRuleName: z.string().min(1).describe("Inbound NAT rule name"),
          parameters: inboundNatRuleBody,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              loadBalancerName,
              inboundNatRuleName: z.string().min(1),
              parameters: inboundNatRuleBody,
            })
            .strict(),
          input,
          (p) =>
            client.inboundNatRulesCreateOrUpdate(
              p.subscriptionId,
              p.resourceGroupName,
              p.loadBalancerName,
              p.inboundNatRuleName,
              p.parameters
            )
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_list",
      description: "Gets all the load balancing rules in a load balancer.",
      method: "GET",
      path: `${LB}/loadBalancingRules`,
      operationId: "LoadBalancerLoadBalancingRules_List",
      inputSchema: lbLevel,
      handler: (input) =>
        run(lbLevel, input, (p) =>
          client.loadBalancerLoadBalancingRulesList(p.subscriptionId, p.resourceGroupName, p.loadBalancerName)
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_get",
      description: "Gets the specified load balancer load balancing rule.",
      method: "GET",
      path: `${LB}/loadBalancingRules/{loadBalancingRuleName}`,
      operationId: "LoadBalancerLoadBalancingRules_Get",
      inputSchema: lbRuleLevel,
      handler: (input) =>
        run(lbRuleLevel, input, (p) =>
          client.loadBalancerLoadBalancingRulesGet(
            p.subscriptionId,
            p.resourceGroupName,
            p.loadBalancerName,
            p.loadBalancingRuleName
          )
        ),
    },
    {
      name: "load_balancer_network_interfaces_list",
      description: "Gets associated load balancer network interfaces.",
      method: "GET",
      path: `${LB}/networkInterfaces`,
      operationId: "LoadBalancerNetworkInterfaces_List",
      inputSchema: lbLevel,
      handler: (input) =>
        run(lbLevel, input, (p) =>
          client.loadBalancerNetworkInterfacesList(p.subscriptionId, p.resourceGroupName, p.loadBalancerName)
        ),
    },
    {
      name: "load_balancer_probes_list",
      description: "Gets all the load balancer probes.",
      method: "GET",
      path: `${LB}/probes`,
      operationId: "LoadBalancerProbes_List",
      inputSchema: lbLevel,
      handler: (input) =>
        run(lbLevel, input, (p) => client.loadBalancerProbesList(p.subscriptionId, p.resourceGroupName, p.loadBalancerName)),
    },
    {
      name: "load_balancer_probes_get",
      description: "Gets load balancer probe.",
      method: "GET",
      path: `${LB}/probes/{probeName}`,
      operationId: "LoadBalancerProbes_Get",
      inputSchema: probeLevel,
      handler: (input) =>
        run(probeLevel, input, (p) =>
          client.loadBalancerProbesGet(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, p.probeName)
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
