import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonResource } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2019-08-01-swagger";
const SERVER_VERSION = "2019-08-01";

const sub = z.string().min(1).describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");
const rg = z.string().min(1).describe("The name of the resource group");
const lb = z.string().min(1).describe("The name of the load balancer");
const apiVersion = z.string().min(1).optional().describe("Client API version, defaults to 2019-08-01");
const expand = z.string().min(1).optional().describe("Expands referenced resources");

const tagsBody = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .describe("Tags object for patch operations");

const resourceBody = z
  .record(z.unknown())
  .describe("Azure resource payload (LoadBalancer or InboundNatRule representation)");

const listAllSchema = z.object({ subscriptionId: sub, apiVersion }).strict();
const listSchema = z.object({ subscriptionId: sub, resourceGroupName: rg, apiVersion }).strict();
const deleteSchema = z.object({ subscriptionId: sub, resourceGroupName: rg, loadBalancerName: lb, apiVersion }).strict();
const getSchema = z
  .object({ subscriptionId: sub, resourceGroupName: rg, loadBalancerName: lb, apiVersion, expand })
  .strict();
const patchSchema = z
  .object({ subscriptionId: sub, resourceGroupName: rg, loadBalancerName: lb, apiVersion, body: tagsBody })
  .strict();
const putSchema = z
  .object({ subscriptionId: sub, resourceGroupName: rg, loadBalancerName: lb, apiVersion, body: resourceBody })
  .strict();
const childListSchema = z
  .object({ subscriptionId: sub, resourceGroupName: rg, loadBalancerName: lb, apiVersion })
  .strict();
const childGetSchema = z
  .object({
    subscriptionId: sub,
    resourceGroupName: rg,
    loadBalancerName: lb,
    name: z.string().min(1).describe("The name of the child resource"),
    apiVersion,
  })
  .strict();
const natGetSchema = z
  .object({
    subscriptionId: sub,
    resourceGroupName: rg,
    loadBalancerName: lb,
    inboundNatRuleName: z.string().min(1).describe("The name of the inbound nat rule"),
    apiVersion,
    expand,
  })
  .strict();
const natDeleteSchema = z
  .object({
    subscriptionId: sub,
    resourceGroupName: rg,
    loadBalancerName: lb,
    inboundNatRuleName: z.string().min(1).describe("The name of the inbound nat rule"),
    apiVersion,
  })
  .strict();
const natPutSchema = z
  .object({
    subscriptionId: sub,
    resourceGroupName: rg,
    loadBalancerName: lb,
    inboundNatRuleName: z.string().min(1).describe("The name of the inbound nat rule"),
    apiVersion,
    body: resourceBody,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "{}" : JSON.stringify(data);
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

function defineTool<Schema extends z.ZodTypeAny, Out>(
  meta: { name: string; description: string; method: string; path: string; operationId: string },
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): McpTool<Schema> {
  return {
    ...meta,
    inputSchema,
    handler: (input) => run(inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(
      {
        name: "load_balancers_list_all",
        description: "Gets all the load balancers in a subscription.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers",
        operationId: "LoadBalancers_ListAll",
      },
      listAllSchema,
      async (p) => client.listAllLoadBalancers(p.subscriptionId, { apiVersion: p.apiVersion })
    ),
    defineTool(
      {
        name: "load_balancers_list",
        description: "Gets all the load balancers in a resource group.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers",
        operationId: "LoadBalancers_List",
      },
      listSchema,
      async (p) =>
        client.listLoadBalancers(p.subscriptionId, p.resourceGroupName, { apiVersion: p.apiVersion })
    ),
    defineTool(
      {
        name: "load_balancers_delete",
        description: "Deletes the specified load balancer.",
        method: "DELETE",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
        operationId: "LoadBalancers_Delete",
      },
      deleteSchema,
      async (p) => {
        await client.deleteLoadBalancer(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, {
          apiVersion: p.apiVersion,
        });
        return { deleted: true };
      }
    ),
    defineTool(
      {
        name: "load_balancers_get",
        description: "Gets the specified load balancer.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
        operationId: "LoadBalancers_Get",
      },
      getSchema,
      async (p) =>
        client.getLoadBalancer(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, {
          apiVersion: p.apiVersion,
          expand: p.expand,
        })
    ),
    defineTool(
      {
        name: "load_balancers_update_tags",
        description: "Updates a load balancer tags.",
        method: "PATCH",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
        operationId: "LoadBalancers_UpdateTags",
      },
      patchSchema,
      async (p) =>
        client.updateLoadBalancerTags(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, p.body, {
          apiVersion: p.apiVersion,
        })
    ),
    defineTool(
      {
        name: "load_balancers_create_or_update",
        description: "Creates or updates a load balancer.",
        method: "PUT",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
        operationId: "LoadBalancers_CreateOrUpdate",
      },
      putSchema,
      async (p) =>
        client.createOrUpdateLoadBalancer(
          p.subscriptionId,
          p.resourceGroupName,
          p.loadBalancerName,
          p.body as JsonResource,
          { apiVersion: p.apiVersion }
        )
    ),
    defineTool(
      {
        name: "load_balancer_backend_address_pools_list",
        description: "Gets all the load balancer backed address pools.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools",
        operationId: "LoadBalancerBackendAddressPools_List",
      },
      childListSchema,
      async (p) =>
        client.listBackendAddressPools(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, {
          apiVersion: p.apiVersion,
        })
    ),
    defineTool(
      {
        name: "load_balancer_backend_address_pools_get",
        description: "Gets load balancer backend address pool.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}",
        operationId: "LoadBalancerBackendAddressPools_Get",
      },
      childGetSchema,
      async (p) =>
        client.getBackendAddressPool(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, p.name, {
          apiVersion: p.apiVersion,
        })
    ),
    defineTool(
      {
        name: "load_balancer_frontend_ip_configurations_list",
        description: "Gets all the load balancer frontend IP configurations.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations",
        operationId: "LoadBalancerFrontendIPConfigurations_List",
      },
      childListSchema,
      async (p) =>
        client.listFrontendIPConfigurations(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, {
          apiVersion: p.apiVersion,
        })
    ),
    defineTool(
      {
        name: "load_balancer_frontend_ip_configurations_get",
        description: "Gets load balancer frontend IP configuration.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}",
        operationId: "LoadBalancerFrontendIPConfigurations_Get",
      },
      childGetSchema,
      async (p) =>
        client.getFrontendIPConfiguration(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, p.name, {
          apiVersion: p.apiVersion,
        })
    ),
    defineTool(
      {
        name: "inbound_nat_rules_list",
        description: "Gets all the inbound nat rules in a load balancer.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules",
        operationId: "InboundNatRules_List",
      },
      childListSchema,
      async (p) =>
        client.listInboundNatRules(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, {
          apiVersion: p.apiVersion,
        })
    ),
    defineTool(
      {
        name: "inbound_nat_rules_delete",
        description: "Deletes the specified load balancer inbound nat rule.",
        method: "DELETE",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
        operationId: "InboundNatRules_Delete",
      },
      natDeleteSchema,
      async (p) => {
        await client.deleteInboundNatRule(
          p.subscriptionId,
          p.resourceGroupName,
          p.loadBalancerName,
          p.inboundNatRuleName,
          { apiVersion: p.apiVersion }
        );
        return { deleted: true };
      }
    ),
    defineTool(
      {
        name: "inbound_nat_rules_get",
        description: "Gets the specified load balancer inbound nat rule.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
        operationId: "InboundNatRules_Get",
      },
      natGetSchema,
      async (p) =>
        client.getInboundNatRule(
          p.subscriptionId,
          p.resourceGroupName,
          p.loadBalancerName,
          p.inboundNatRuleName,
          { apiVersion: p.apiVersion, expand: p.expand }
        )
    ),
    defineTool(
      {
        name: "inbound_nat_rules_create_or_update",
        description: "Creates or updates a load balancer inbound nat rule.",
        method: "PUT",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
        operationId: "InboundNatRules_CreateOrUpdate",
      },
      natPutSchema,
      async (p) =>
        client.createOrUpdateInboundNatRule(
          p.subscriptionId,
          p.resourceGroupName,
          p.loadBalancerName,
          p.inboundNatRuleName,
          p.body as JsonResource,
          { apiVersion: p.apiVersion }
        )
    ),
    defineTool(
      {
        name: "load_balancer_load_balancing_rules_list",
        description: "Gets all the load balancing rules in a load balancer.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules",
        operationId: "LoadBalancerLoadBalancingRules_List",
      },
      childListSchema,
      async (p) =>
        client.listLoadBalancingRules(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, {
          apiVersion: p.apiVersion,
        })
    ),
    defineTool(
      {
        name: "load_balancer_load_balancing_rules_get",
        description: "Gets the specified load balancer load balancing rule.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}",
        operationId: "LoadBalancerLoadBalancingRules_Get",
      },
      childGetSchema,
      async (p) =>
        client.getLoadBalancingRule(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, p.name, {
          apiVersion: p.apiVersion,
        })
    ),
    defineTool(
      {
        name: "load_balancer_network_interfaces_list",
        description: "Gets associated load balancer network interfaces.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/networkInterfaces",
        operationId: "LoadBalancerNetworkInterfaces_List",
      },
      childListSchema,
      async (p) =>
        client.listNetworkInterfaces(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, {
          apiVersion: p.apiVersion,
        })
    ),
    defineTool(
      {
        name: "load_balancer_outbound_rules_list",
        description: "Gets all the outbound rules in a load balancer.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/outboundRules",
        operationId: "LoadBalancerOutboundRules_List",
      },
      childListSchema,
      async (p) =>
        client.listOutboundRules(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, {
          apiVersion: p.apiVersion,
        })
    ),
    defineTool(
      {
        name: "load_balancer_outbound_rules_get",
        description: "Gets the specified load balancer outbound rule.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/outboundRules/{outboundRuleName}",
        operationId: "LoadBalancerOutboundRules_Get",
      },
      childGetSchema,
      async (p) =>
        client.getOutboundRule(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, p.name, {
          apiVersion: p.apiVersion,
        })
    ),
    defineTool(
      {
        name: "load_balancer_probes_list",
        description: "Gets all the load balancer probes.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes",
        operationId: "LoadBalancerProbes_List",
      },
      childListSchema,
      async (p) =>
        client.listProbes(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, {
          apiVersion: p.apiVersion,
        })
    ),
    defineTool(
      {
        name: "load_balancer_probes_get",
        description: "Gets load balancer probe.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}",
        operationId: "LoadBalancerProbes_Get",
      },
      childGetSchema,
      async (p) =>
        client.getProbe(p.subscriptionId, p.resourceGroupName, p.loadBalancerName, p.name, {
          apiVersion: p.apiVersion,
        })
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
