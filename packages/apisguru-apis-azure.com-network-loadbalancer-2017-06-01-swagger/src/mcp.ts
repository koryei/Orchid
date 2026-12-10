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

/** Semantic MCP server exposing every operation of the Load Balancer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2017-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const LB_ROOT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const LB_ONE = `${LB_ROOT}/{loadBalancerName}`;

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (falls back to the client default)");
const apiVersion = z.string().min(1).optional().describe("Azure API version, defaults to 2017-06-01");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const loadBalancerName = z.string().min(1).describe("The name of the load balancer");
const expand = z.string().min(1).optional().describe("Expands referenced resources");

const commonShape = { subscriptionId, apiVersion };

const listAllSchema = z.object({ ...commonShape }).strict();
const listSchema = z.object({ resourceGroupName, ...commonShape }).strict();
const getLbSchema = z.object({ resourceGroupName, loadBalancerName, $expand: expand, ...commonShape }).strict();
const putLbSchema = z
  .object({
    resourceGroupName,
    loadBalancerName,
    body: z.record(z.unknown()).describe("LoadBalancer resource payload"),
    ...commonShape,
  })
  .strict();
const deleteLbSchema = z.object({ resourceGroupName, loadBalancerName, ...commonShape }).strict();
const childListSchema = z.object({ resourceGroupName, loadBalancerName, ...commonShape }).strict();
const childGetSchema = z
  .object({ resourceGroupName, loadBalancerName, backendAddressPoolName: z.string().min(1), ...commonShape })
  .strict();
const frontendGetSchema = z
  .object({ resourceGroupName, loadBalancerName, frontendIPConfigurationName: z.string().min(1), ...commonShape })
  .strict();
const inboundGetSchema = z
  .object({ resourceGroupName, loadBalancerName, inboundNatRuleName: z.string().min(1), $expand: expand, ...commonShape })
  .strict();
const inboundPutSchema = z
  .object({
    resourceGroupName,
    loadBalancerName,
    inboundNatRuleName: z.string().min(1),
    body: z.record(z.unknown()).describe("InboundNatRule resource payload"),
    ...commonShape,
  })
  .strict();
const inboundDeleteSchema = z
  .object({ resourceGroupName, loadBalancerName, inboundNatRuleName: z.string().min(1), ...commonShape })
  .strict();
const balancingRuleGetSchema = z
  .object({ resourceGroupName, loadBalancerName, loadBalancingRuleName: z.string().min(1), ...commonShape })
  .strict();
const probeGetSchema = z
  .object({ resourceGroupName, loadBalancerName, probeName: z.string().min(1), ...commonShape })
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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

interface ToolDef<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly run: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(def: ToolDef<Schema>, client: OrchidClient): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input: unknown) => run(def.inputSchema, input, (parsed) => def.run(client, parsed)),
  };
}

function toolDefs(): readonly ToolDef<z.ZodTypeAny>[] {
  return [
    {
      name: "load_balancers_list_all",
      description: "Gets all the load balancers in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers",
      operationId: "LoadBalancers_ListAll",
      inputSchema: listAllSchema,
      run: (c, i) => c.listAllLoadBalancers(i),
    },
    {
      name: "load_balancers_list",
      description: "Gets all the load balancers in a resource group.",
      method: "GET",
      path: LB_ROOT,
      operationId: "LoadBalancers_List",
      inputSchema: listSchema,
      run: (c, i) => c.listLoadBalancers(i.resourceGroupName, i),
    },
    {
      name: "load_balancers_delete",
      description: "Deletes the specified load balancer.",
      method: "DELETE",
      path: LB_ONE,
      operationId: "LoadBalancers_Delete",
      inputSchema: deleteLbSchema,
      run: (c, i) => c.deleteLoadBalancer(i.resourceGroupName, i.loadBalancerName, i),
    },
    {
      name: "load_balancers_get",
      description: "Gets the specified load balancer.",
      method: "GET",
      path: LB_ONE,
      operationId: "LoadBalancers_Get",
      inputSchema: getLbSchema,
      run: (c, i) => c.getLoadBalancer(i.resourceGroupName, i.loadBalancerName, { ...i, expand: i.$expand }),
    },
    {
      name: "load_balancers_create_or_update",
      description: "Creates or updates a load balancer.",
      method: "PUT",
      path: LB_ONE,
      operationId: "LoadBalancers_CreateOrUpdate",
      inputSchema: putLbSchema,
      run: (c, i) =>
        c.createOrUpdateLoadBalancer(i.resourceGroupName, i.loadBalancerName, i.body as LoadBalancer, i),
    },
    {
      name: "load_balancer_backend_address_pools_list",
      description: "Gets all the load balancer backed address pools.",
      method: "GET",
      path: `${LB_ONE}/backendAddressPools`,
      operationId: "LoadBalancerBackendAddressPools_List",
      inputSchema: childListSchema,
      run: (c, i) => c.listBackendAddressPools(i.resourceGroupName, i.loadBalancerName, i),
    },
    {
      name: "load_balancer_backend_address_pools_get",
      description: "Gets load balancer backend address pool.",
      method: "GET",
      path: `${LB_ONE}/backendAddressPools/{backendAddressPoolName}`,
      operationId: "LoadBalancerBackendAddressPools_Get",
      inputSchema: childGetSchema,
      run: (c, i) =>
        c.getBackendAddressPool(i.resourceGroupName, i.loadBalancerName, i.backendAddressPoolName, i) as Promise<BackendAddressPool>,
    },
    {
      name: "load_balancer_frontend_ip_configurations_list",
      description: "Gets all the load balancer frontend IP configurations.",
      method: "GET",
      path: `${LB_ONE}/frontendIPConfigurations`,
      operationId: "LoadBalancerFrontendIPConfigurations_List",
      inputSchema: childListSchema,
      run: (c, i) => c.listFrontendIPConfigurations(i.resourceGroupName, i.loadBalancerName, i),
    },
    {
      name: "load_balancer_frontend_ip_configurations_get",
      description: "Gets load balancer frontend IP configuration.",
      method: "GET",
      path: `${LB_ONE}/frontendIPConfigurations/{frontendIPConfigurationName}`,
      operationId: "LoadBalancerFrontendIPConfigurations_Get",
      inputSchema: frontendGetSchema,
      run: (c, i) =>
        c.getFrontendIPConfiguration(
          i.resourceGroupName,
          i.loadBalancerName,
          i.frontendIPConfigurationName,
          i
        ) as Promise<FrontendIPConfiguration>,
    },
    {
      name: "inbound_nat_rules_list",
      description: "Gets all the inbound nat rules in a load balancer.",
      method: "GET",
      path: `${LB_ONE}/inboundNatRules`,
      operationId: "InboundNatRules_List",
      inputSchema: childListSchema,
      run: (c, i) => c.listInboundNatRules(i.resourceGroupName, i.loadBalancerName, i),
    },
    {
      name: "inbound_nat_rules_delete",
      description: "Deletes the specified load balancer inbound nat rule.",
      method: "DELETE",
      path: `${LB_ONE}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_Delete",
      inputSchema: inboundDeleteSchema,
      run: (c, i) => c.deleteInboundNatRule(i.resourceGroupName, i.loadBalancerName, i.inboundNatRuleName, i),
    },
    {
      name: "inbound_nat_rules_get",
      description: "Gets the specified load balancer inbound nat rule.",
      method: "GET",
      path: `${LB_ONE}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_Get",
      inputSchema: inboundGetSchema,
      run: (c, i) =>
        c.getInboundNatRule(i.resourceGroupName, i.loadBalancerName, i.inboundNatRuleName, {
          ...i,
          expand: i.$expand,
        }) as Promise<InboundNatRule>,
    },
    {
      name: "inbound_nat_rules_create_or_update",
      description: "Creates or updates a load balancer inbound nat rule.",
      method: "PUT",
      path: `${LB_ONE}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_CreateOrUpdate",
      inputSchema: inboundPutSchema,
      run: (c, i) =>
        c.createOrUpdateInboundNatRule(
          i.resourceGroupName,
          i.loadBalancerName,
          i.inboundNatRuleName,
          i.body as InboundNatRule,
          i
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_list",
      description: "Gets all the load balancing rules in a load balancer.",
      method: "GET",
      path: `${LB_ONE}/loadBalancingRules`,
      operationId: "LoadBalancerLoadBalancingRules_List",
      inputSchema: childListSchema,
      run: (c, i) => c.listLoadBalancingRules(i.resourceGroupName, i.loadBalancerName, i),
    },
    {
      name: "load_balancer_load_balancing_rules_get",
      description: "Gets the specified load balancer load balancing rule.",
      method: "GET",
      path: `${LB_ONE}/loadBalancingRules/{loadBalancingRuleName}`,
      operationId: "LoadBalancerLoadBalancingRules_Get",
      inputSchema: balancingRuleGetSchema,
      run: (c, i) =>
        c.getLoadBalancingRule(
          i.resourceGroupName,
          i.loadBalancerName,
          i.loadBalancingRuleName,
          i
        ) as Promise<LoadBalancingRule>,
    },
    {
      name: "load_balancer_network_interfaces_list",
      description: "Gets associated load balancer network interfaces.",
      method: "GET",
      path: `${LB_ONE}/networkInterfaces`,
      operationId: "LoadBalancerNetworkInterfaces_List",
      inputSchema: childListSchema,
      run: (c, i) => c.listLoadBalancerNetworkInterfaces(i.resourceGroupName, i.loadBalancerName, i),
    },
    {
      name: "load_balancer_probes_list",
      description: "Gets all the load balancer probes.",
      method: "GET",
      path: `${LB_ONE}/probes`,
      operationId: "LoadBalancerProbes_List",
      inputSchema: childListSchema,
      run: (c, i) => c.listProbes(i.resourceGroupName, i.loadBalancerName, i),
    },
    {
      name: "load_balancer_probes_get",
      description: "Gets load balancer probe.",
      method: "GET",
      path: `${LB_ONE}/probes/{probeName}`,
      operationId: "LoadBalancerProbes_Get",
      inputSchema: probeGetSchema,
      run: (c, i) => c.getProbe(i.resourceGroupName, i.loadBalancerName, i.probeName, i) as Promise<Probe>,
    },
  ];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return toolDefs().map((def) => makeTool(def, client));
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
