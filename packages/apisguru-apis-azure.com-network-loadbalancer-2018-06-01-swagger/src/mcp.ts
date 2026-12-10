import { z } from "zod";
import { ApiError, OrchidClient } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const LB = `${RG}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}`;
const LIST_ALL_PATH = `${SUB}/providers/Microsoft.Network/loadBalancers`;
const LIST_PATH = `${RG}/providers/Microsoft.Network/loadBalancers`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe(
    "The subscription credentials which uniquely identify the Microsoft Azure subscription."
  );

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");

const loadBalancerNameSchema = z.string().min(1).describe("The name of the load balancer.");

const expandSchema = z.string().optional().describe("Expands referenced resources ($expand).");

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict()
  .describe("Tags object for patch operations.");

const loadBalancerBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    etag: z.string().optional().describe("A unique read-only string for the resource."),
    sku: z
      .object({ name: z.enum(["Basic", "Standard"]).optional() })
      .strict()
      .optional()
      .describe("SKU of a load balancer."),
    properties: z
      .record(z.unknown())
      .optional()
      .describe("Properties of the load balancer."),
  })
  .strict();

const inboundNatRuleBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Name of the resource."),
    etag: z.string().optional().describe("A unique read-only string for the resource."),
    properties: z
      .object({
        backendPort: z.number().int().optional(),
        enableFloatingIP: z.boolean().optional(),
        frontendPort: z.number().int().optional(),
        idleTimeoutInMinutes: z.number().int().optional(),
        protocol: z.enum(["Udp", "Tcp", "All"]).optional(),
        frontendIPConfiguration: z.object({ id: z.string().optional() }).strict().optional(),
        backendIPConfiguration: z.record(z.unknown()).optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional()
      .describe("Properties of the inbound NAT rule."),
  })
  .strict();

interface ToolSpec<Schema extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  invoke: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>, client: OrchidClient): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input) => run(spec.inputSchema, input, (parsed) => spec.invoke(client, parsed)),
  };
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined || data === null) {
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
    defineTool(
      {
        name: "load_balancers_list_all",
        description: `Gets all the load balancers in a subscription (${LIST_ALL_PATH}).`,
        method: "GET",
        path: LIST_ALL_PATH,
        operationId: "LoadBalancers_ListAll",
        inputSchema: z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict(),
        invoke: (c, p) => c.loadBalancersListAll(p),
      },
      client
    ),
    defineTool(
      {
        name: "load_balancers_list",
        description: `Gets all the load balancers in a resource group (${LIST_PATH}).`,
        method: "GET",
        path: LIST_PATH,
        operationId: "LoadBalancers_List",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
          })
          .strict(),
        invoke: (c, p) => c.loadBalancersList(p),
      },
      client
    ),
    defineTool(
      {
        name: "load_balancers_delete",
        description: `Deletes the specified load balancer (DELETE ${LB}).`,
        method: "DELETE",
        path: LB,
        operationId: "LoadBalancers_Delete",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            loadBalancerName: loadBalancerNameSchema,
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
          })
          .strict(),
        invoke: (c, p) => c.loadBalancersDelete(p),
      },
      client
    ),
    defineTool(
      {
        name: "load_balancers_get",
        description: `Gets the specified load balancer (GET ${LB}).`,
        method: "GET",
        path: LB,
        operationId: "LoadBalancers_Get",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            loadBalancerName: loadBalancerNameSchema,
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
            expand: expandSchema,
          })
          .strict(),
        invoke: (c, p) => c.loadBalancersGet(p),
      },
      client
    ),
    defineTool(
      {
        name: "load_balancers_update_tags",
        description: `Updates a load balancer tags (PATCH ${LB}).`,
        method: "PATCH",
        path: LB,
        operationId: "LoadBalancers_UpdateTags",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            loadBalancerName: loadBalancerNameSchema,
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
            body: tagsObjectSchema,
          })
          .strict(),
        invoke: (c, p) => c.loadBalancersUpdateTags(p),
      },
      client
    ),
    defineTool(
      {
        name: "load_balancers_create_or_update",
        description: `Creates or updates a load balancer (PUT ${LB}).`,
        method: "PUT",
        path: LB,
        operationId: "LoadBalancers_CreateOrUpdate",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            loadBalancerName: loadBalancerNameSchema,
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
            body: loadBalancerBodySchema,
          })
          .strict(),
        invoke: (c, p) => c.loadBalancersCreateOrUpdate(p),
      },
      client
    ),
    defineTool(
      {
        name: "load_balancer_backend_address_pools_list",
        description: `Gets all the load balancer backed address pools (GET ${LB}/backendAddressPools).`,
        method: "GET",
        path: `${LB}/backendAddressPools`,
        operationId: "LoadBalancerBackendAddressPools_List",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            loadBalancerName: loadBalancerNameSchema,
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
          })
          .strict(),
        invoke: (c, p) => c.loadBalancerBackendAddressPoolsList(p),
      },
      client
    ),
    defineTool(
      {
        name: "load_balancer_backend_address_pools_get",
        description: `Gets load balancer backend address pool (GET ${LB}/backendAddressPools/{backendAddressPoolName}).`,
        method: "GET",
        path: `${LB}/backendAddressPools/{backendAddressPoolName}`,
        operationId: "LoadBalancerBackendAddressPools_Get",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            loadBalancerName: loadBalancerNameSchema,
            backendAddressPoolName: z.string().min(1).describe("The name of the backend address pool."),
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
          })
          .strict(),
        invoke: (c, p) => c.loadBalancerBackendAddressPoolsGet(p),
      },
      client
    ),
    defineTool(
      {
        name: "load_balancer_frontend_ip_configurations_list",
        description: `Gets all the load balancer frontend IP configurations (GET ${LB}/frontendIPConfigurations).`,
        method: "GET",
        path: `${LB}/frontendIPConfigurations`,
        operationId: "LoadBalancerFrontendIPConfigurations_List",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            loadBalancerName: loadBalancerNameSchema,
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
          })
          .strict(),
        invoke: (c, p) => c.loadBalancerFrontendIPConfigurationsList(p),
      },
      client
    ),
    defineTool(
      {
        name: "load_balancer_frontend_ip_configurations_get",
        description: `Gets load balancer frontend IP configuration (GET ${LB}/frontendIPConfigurations/{frontendIPConfigurationName}).`,
        method: "GET",
        path: `${LB}/frontendIPConfigurations/{frontendIPConfigurationName}`,
        operationId: "LoadBalancerFrontendIPConfigurations_Get",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            loadBalancerName: loadBalancerNameSchema,
            frontendIPConfigurationName: z.string().min(1).describe("The name of the frontend IP configuration."),
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
          })
          .strict(),
        invoke: (c, p) => c.loadBalancerFrontendIPConfigurationsGet(p),
      },
      client
    ),
    defineTool(
      {
        name: "inbound_nat_rules_list",
        description: `Gets all the inbound nat rules in a load balancer (GET ${LB}/inboundNatRules).`,
        method: "GET",
        path: `${LB}/inboundNatRules`,
        operationId: "InboundNatRules_List",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            loadBalancerName: loadBalancerNameSchema,
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
          })
          .strict(),
        invoke: (c, p) => c.inboundNatRulesList(p),
      },
      client
    ),
    defineTool(
      {
        name: "inbound_nat_rules_delete",
        description: `Deletes the specified load balancer inbound nat rule (DELETE ${LB}/inboundNatRules/{inboundNatRuleName}).`,
        method: "DELETE",
        path: `${LB}/inboundNatRules/{inboundNatRuleName}`,
        operationId: "InboundNatRules_Delete",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            loadBalancerName: loadBalancerNameSchema,
            inboundNatRuleName: z.string().min(1).describe("The name of the inbound nat rule."),
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
          })
          .strict(),
        invoke: (c, p) => c.inboundNatRulesDelete(p),
      },
      client
    ),
    defineTool(
      {
        name: "inbound_nat_rules_get",
        description: `Gets the specified load balancer inbound nat rule (GET ${LB}/inboundNatRules/{inboundNatRuleName}).`,
        method: "GET",
        path: `${LB}/inboundNatRules/{inboundNatRuleName}`,
        operationId: "InboundNatRules_Get",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            loadBalancerName: loadBalancerNameSchema,
            inboundNatRuleName: z.string().min(1).describe("The name of the inbound nat rule."),
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
            expand: expandSchema,
          })
          .strict(),
        invoke: (c, p) => c.inboundNatRulesGet(p),
      },
      client
    ),
    defineTool(
      {
        name: "inbound_nat_rules_create_or_update",
        description: `Creates or updates a load balancer inbound nat rule (PUT ${LB}/inboundNatRules/{inboundNatRuleName}).`,
        method: "PUT",
        path: `${LB}/inboundNatRules/{inboundNatRuleName}`,
        operationId: "InboundNatRules_CreateOrUpdate",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            loadBalancerName: loadBalancerNameSchema,
            inboundNatRuleName: z.string().min(1).describe("The name of the inbound nat rule."),
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
            body: inboundNatRuleBodySchema,
          })
          .strict(),
        invoke: (c, p) => c.inboundNatRulesCreateOrUpdate(p),
      },
      client
    ),
    defineTool(
      {
        name: "load_balancer_load_balancing_rules_list",
        description: `Gets all the load balancing rules in a load balancer (GET ${LB}/loadBalancingRules).`,
        method: "GET",
        path: `${LB}/loadBalancingRules`,
        operationId: "LoadBalancerLoadBalancingRules_List",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            loadBalancerName: loadBalancerNameSchema,
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
          })
          .strict(),
        invoke: (c, p) => c.loadBalancerLoadBalancingRulesList(p),
      },
      client
    ),
    defineTool(
      {
        name: "load_balancer_load_balancing_rules_get",
        description: `Gets the specified load balancer load balancing rule (GET ${LB}/loadBalancingRules/{loadBalancingRuleName}).`,
        method: "GET",
        path: `${LB}/loadBalancingRules/{loadBalancingRuleName}`,
        operationId: "LoadBalancerLoadBalancingRules_Get",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            loadBalancerName: loadBalancerNameSchema,
            loadBalancingRuleName: z.string().min(1).describe("The name of the load balancing rule."),
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
          })
          .strict(),
        invoke: (c, p) => c.loadBalancerLoadBalancingRulesGet(p),
      },
      client
    ),
    defineTool(
      {
        name: "load_balancer_network_interfaces_list",
        description: `Gets associated load balancer network interfaces (GET ${LB}/networkInterfaces).`,
        method: "GET",
        path: `${LB}/networkInterfaces`,
        operationId: "LoadBalancerNetworkInterfaces_List",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            loadBalancerName: loadBalancerNameSchema,
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
          })
          .strict(),
        invoke: (c, p) => c.loadBalancerNetworkInterfacesList(p),
      },
      client
    ),
    defineTool(
      {
        name: "load_balancer_probes_list",
        description: `Gets all the load balancer probes (GET ${LB}/probes).`,
        method: "GET",
        path: `${LB}/probes`,
        operationId: "LoadBalancerProbes_List",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            loadBalancerName: loadBalancerNameSchema,
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
          })
          .strict(),
        invoke: (c, p) => c.loadBalancerProbesList(p),
      },
      client
    ),
    defineTool(
      {
        name: "load_balancer_probes_get",
        description: `Gets load balancer probe (GET ${LB}/probes/{probeName}).`,
        method: "GET",
        path: `${LB}/probes/{probeName}`,
        operationId: "LoadBalancerProbes_Get",
        inputSchema: z
          .object({
            resourceGroupName: resourceGroupNameSchema,
            loadBalancerName: loadBalancerNameSchema,
            probeName: z.string().min(1).describe("The name of the probe."),
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
          })
          .strict(),
        invoke: (c, p) => c.loadBalancerProbesGet(p),
      },
      client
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
