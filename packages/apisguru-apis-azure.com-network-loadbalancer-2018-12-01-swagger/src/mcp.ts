import { z } from "zod";
import { ApiError, OrchidClient, type AzureResource, type LoadBalancer, type TagsObject } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2018-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const P_SUB = "/subscriptions/{subscriptionId}";
const P_RG = `${P_SUB}/resourceGroups/{resourceGroupName}`;
const P_LB_ALL = `${P_SUB}/providers/Microsoft.Network/loadBalancers`;
const P_LB = `${P_RG}/providers/Microsoft.Network/loadBalancers`;
const P_ONE_LB = `${P_LB}/{loadBalancerName}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const loadBalancerName = z.string().min(1).describe("The name of the load balancer.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, defaults to 2018-12-01.");
const expand = z.string().optional().describe("Expands referenced resources ($expand).");

const tagsObject = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .describe("Tags object for patch operations.");

const azureResource = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    etag: z.string().optional(),
    tags: z.record(z.string()).optional(),
    sku: z.record(z.unknown()).optional(),
    zones: z.array(z.string()).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .describe("Azure resource payload.");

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

const sub = z.object({ subscriptionId, apiVersion }).strict();
const rg = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const lb = z.object({ subscriptionId, resourceGroupName, loadBalancerName, apiVersion }).strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "load_balancers_list_all",
      description: "Gets all the load balancers in a subscription.",
      method: "GET",
      path: P_LB_ALL,
      operationId: "LoadBalancers_ListAll",
      inputSchema: sub,
      handler: (input) =>
        run(sub, input, (p) =>
          client.loadBalancersListAll({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion })
        ),
    },
    {
      name: "load_balancers_list",
      description: "Gets all the load balancers in a resource group.",
      method: "GET",
      path: P_LB,
      operationId: "LoadBalancers_List",
      inputSchema: rg,
      handler: (input) =>
        run(rg, input, (p) =>
          client.loadBalancersList({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "load_balancers_delete",
      description: "Deletes the specified load balancer.",
      method: "DELETE",
      path: P_ONE_LB,
      operationId: "LoadBalancers_Delete",
      inputSchema: lb,
      handler: (input) =>
        run(lb, input, (p) =>
          client.loadBalancersDelete({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            loadBalancerName: p.loadBalancerName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "load_balancers_get",
      description: "Gets the specified load balancer.",
      method: "GET",
      path: P_ONE_LB,
      operationId: "LoadBalancers_Get",
      inputSchema: lb.extend({ expand }).strict(),
      handler: (input) =>
        run(
          lb.extend({ expand }).strict(),
          input,
          (p): Promise<LoadBalancer> =>
            client.loadBalancersGet({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
              apiVersion: p.apiVersion,
              expand: p.expand,
            })
        ),
    },
    {
      name: "load_balancers_update_tags",
      description: "Updates a load balancer tags.",
      method: "PATCH",
      path: P_ONE_LB,
      operationId: "LoadBalancers_UpdateTags",
      inputSchema: lb.extend({ tagsObject }).strict(),
      handler: (input) =>
        run(
          lb.extend({ tagsObject }).strict(),
          input,
          (p): Promise<LoadBalancer> =>
            client.loadBalancersUpdateTags(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                loadBalancerName: p.loadBalancerName,
                apiVersion: p.apiVersion,
              },
              p.tagsObject as TagsObject
            )
        ),
    },
    {
      name: "load_balancers_create_or_update",
      description: "Creates or updates a load balancer.",
      method: "PUT",
      path: P_ONE_LB,
      operationId: "LoadBalancers_CreateOrUpdate",
      inputSchema: lb.extend({ body: azureResource }).strict(),
      handler: (input) =>
        run(
          lb.extend({ body: azureResource }).strict(),
          input,
          (p): Promise<LoadBalancer> =>
            client.loadBalancersCreateOrUpdate(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                loadBalancerName: p.loadBalancerName,
                apiVersion: p.apiVersion,
              },
              p.body as LoadBalancer
            )
        ),
    },
    {
      name: "load_balancer_backend_address_pools_list",
      description: "Gets all the load balancer backed address pools.",
      method: "GET",
      path: `${P_ONE_LB}/backendAddressPools`,
      operationId: "LoadBalancerBackendAddressPools_List",
      inputSchema: lb,
      handler: (input) =>
        run(lb, input, (p) =>
          client.loadBalancerBackendAddressPoolsList({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            loadBalancerName: p.loadBalancerName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "load_balancer_backend_address_pools_get",
      description: "Gets load balancer backend address pool.",
      method: "GET",
      path: `${P_ONE_LB}/backendAddressPools/{backendAddressPoolName}`,
      operationId: "LoadBalancerBackendAddressPools_Get",
      inputSchema: lb.extend({ backendAddressPoolName: z.string().min(1) }).strict(),
      handler: (input) =>
        run(
          lb.extend({ backendAddressPoolName: z.string().min(1) }).strict(),
          input,
          (p) =>
            client.loadBalancerBackendAddressPoolsGet({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
              backendAddressPoolName: p.backendAddressPoolName,
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_list",
      description: "Gets all the load balancer frontend IP configurations.",
      method: "GET",
      path: `${P_ONE_LB}/frontendIPConfigurations`,
      operationId: "LoadBalancerFrontendIPConfigurations_List",
      inputSchema: lb,
      handler: (input) =>
        run(lb, input, (p) =>
          client.loadBalancerFrontendIPConfigurationsList({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            loadBalancerName: p.loadBalancerName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_get",
      description: "Gets load balancer frontend IP configuration.",
      method: "GET",
      path: `${P_ONE_LB}/frontendIPConfigurations/{frontendIPConfigurationName}`,
      operationId: "LoadBalancerFrontendIPConfigurations_Get",
      inputSchema: lb.extend({ frontendIPConfigurationName: z.string().min(1) }).strict(),
      handler: (input) =>
        run(
          lb.extend({ frontendIPConfigurationName: z.string().min(1) }).strict(),
          input,
          (p) =>
            client.loadBalancerFrontendIPConfigurationsGet({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
              frontendIPConfigurationName: p.frontendIPConfigurationName,
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "inbound_nat_rules_list",
      description: "Gets all the inbound nat rules in a load balancer.",
      method: "GET",
      path: `${P_ONE_LB}/inboundNatRules`,
      operationId: "InboundNatRules_List",
      inputSchema: lb,
      handler: (input) =>
        run(lb, input, (p) =>
          client.inboundNatRulesList({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            loadBalancerName: p.loadBalancerName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "inbound_nat_rules_delete",
      description: "Deletes the specified load balancer inbound nat rule.",
      method: "DELETE",
      path: `${P_ONE_LB}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_Delete",
      inputSchema: lb.extend({ inboundNatRuleName: z.string().min(1) }).strict(),
      handler: (input) =>
        run(lb.extend({ inboundNatRuleName: z.string().min(1) }).strict(), input, (p) =>
          client.inboundNatRulesDelete({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            loadBalancerName: p.loadBalancerName,
            inboundNatRuleName: p.inboundNatRuleName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "inbound_nat_rules_get",
      description: "Gets the specified load balancer inbound nat rule.",
      method: "GET",
      path: `${P_ONE_LB}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_Get",
      inputSchema: lb.extend({ inboundNatRuleName: z.string().min(1), expand }).strict(),
      handler: (input) =>
        run(lb.extend({ inboundNatRuleName: z.string().min(1), expand }).strict(), input, (p) =>
          client.inboundNatRulesGet({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            loadBalancerName: p.loadBalancerName,
            inboundNatRuleName: p.inboundNatRuleName,
            apiVersion: p.apiVersion,
            expand: p.expand,
          })
        ),
    },
    {
      name: "inbound_nat_rules_create_or_update",
      description: "Creates or updates a load balancer inbound nat rule.",
      method: "PUT",
      path: `${P_ONE_LB}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_CreateOrUpdate",
      inputSchema: lb.extend({ inboundNatRuleName: z.string().min(1), body: azureResource }).strict(),
      handler: (input) =>
        run(
          lb.extend({ inboundNatRuleName: z.string().min(1), body: azureResource }).strict(),
          input,
          (p) =>
            client.inboundNatRulesCreateOrUpdate(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                loadBalancerName: p.loadBalancerName,
                inboundNatRuleName: p.inboundNatRuleName,
                apiVersion: p.apiVersion,
              },
              p.body as AzureResource
            )
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_list",
      description: "Gets all the load balancing rules in a load balancer.",
      method: "GET",
      path: `${P_ONE_LB}/loadBalancingRules`,
      operationId: "LoadBalancerLoadBalancingRules_List",
      inputSchema: lb,
      handler: (input) =>
        run(lb, input, (p) =>
          client.loadBalancerLoadBalancingRulesList({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            loadBalancerName: p.loadBalancerName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_get",
      description: "Gets the specified load balancer load balancing rule.",
      method: "GET",
      path: `${P_ONE_LB}/loadBalancingRules/{loadBalancingRuleName}`,
      operationId: "LoadBalancerLoadBalancingRules_Get",
      inputSchema: lb.extend({ loadBalancingRuleName: z.string().min(1) }).strict(),
      handler: (input) =>
        run(lb.extend({ loadBalancingRuleName: z.string().min(1) }).strict(), input, (p) =>
          client.loadBalancerLoadBalancingRulesGet({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            loadBalancerName: p.loadBalancerName,
            loadBalancingRuleName: p.loadBalancingRuleName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "load_balancer_network_interfaces_list",
      description: "Gets associated load balancer network interfaces.",
      method: "GET",
      path: `${P_ONE_LB}/networkInterfaces`,
      operationId: "LoadBalancerNetworkInterfaces_List",
      inputSchema: lb,
      handler: (input) =>
        run(lb, input, (p) =>
          client.loadBalancerNetworkInterfacesList({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            loadBalancerName: p.loadBalancerName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "load_balancer_outbound_rules_list",
      description: "Gets all the outbound rules in a load balancer.",
      method: "GET",
      path: `${P_ONE_LB}/outboundRules`,
      operationId: "LoadBalancerOutboundRules_List",
      inputSchema: lb,
      handler: (input) =>
        run(lb, input, (p) =>
          client.loadBalancerOutboundRulesList({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            loadBalancerName: p.loadBalancerName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "load_balancer_outbound_rules_get",
      description: "Gets the specified load balancer outbound rule.",
      method: "GET",
      path: `${P_ONE_LB}/outboundRules/{outboundRuleName}`,
      operationId: "LoadBalancerOutboundRules_Get",
      inputSchema: lb.extend({ outboundRuleName: z.string().min(1) }).strict(),
      handler: (input) =>
        run(lb.extend({ outboundRuleName: z.string().min(1) }).strict(), input, (p) =>
          client.loadBalancerOutboundRulesGet({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            loadBalancerName: p.loadBalancerName,
            outboundRuleName: p.outboundRuleName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "load_balancer_probes_list",
      description: "Gets all the load balancer probes.",
      method: "GET",
      path: `${P_ONE_LB}/probes`,
      operationId: "LoadBalancerProbes_List",
      inputSchema: lb,
      handler: (input) =>
        run(lb, input, (p) =>
          client.loadBalancerProbesList({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            loadBalancerName: p.loadBalancerName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "load_balancer_probes_get",
      description: "Gets load balancer probe.",
      method: "GET",
      path: `${P_ONE_LB}/probes/{probeName}`,
      operationId: "LoadBalancerProbes_Get",
      inputSchema: lb.extend({ probeName: z.string().min(1) }).strict(),
      handler: (input) =>
        run(lb.extend({ probeName: z.string().min(1) }).strict(), input, (p) =>
          client.loadBalancerProbesGet({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            loadBalancerName: p.loadBalancerName,
            probeName: p.probeName,
            apiVersion: p.apiVersion,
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
