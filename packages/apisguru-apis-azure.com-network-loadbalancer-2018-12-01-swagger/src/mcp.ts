import { z } from "zod";
import { ApiError, OrchidClient, type Params } from "./client";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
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

const S = "/subscriptions/{subscriptionId}";
const R = `${S}/resourceGroups/{resourceGroupName}`;
const L = `${R}/providers/Microsoft.Network/loadBalancers`;
const O = `${L}/{loadBalancerName}`;

const ROWS: readonly (readonly [string, string, string])[] = [
  ["LoadBalancers_ListAll", "GET", `${S}/providers/Microsoft.Network/loadBalancers`],
  ["LoadBalancers_List", "GET", L],
  ["LoadBalancers_Delete", "DELETE", O],
  ["LoadBalancers_Get", "GET", O],
  ["LoadBalancers_UpdateTags", "PATCH", O],
  ["LoadBalancers_CreateOrUpdate", "PUT", O],
  ["LoadBalancerBackendAddressPools_List", "GET", `${O}/backendAddressPools`],
  ["LoadBalancerBackendAddressPools_Get", "GET", `${O}/backendAddressPools/{backendAddressPoolName}`],
  ["LoadBalancerFrontendIPConfigurations_List", "GET", `${O}/frontendIPConfigurations`],
  ["LoadBalancerFrontendIPConfigurations_Get", "GET", `${O}/frontendIPConfigurations/{frontendIPConfigurationName}`],
  ["InboundNatRules_List", "GET", `${O}/inboundNatRules`],
  ["InboundNatRules_Delete", "DELETE", `${O}/inboundNatRules/{inboundNatRuleName}`],
  ["InboundNatRules_Get", "GET", `${O}/inboundNatRules/{inboundNatRuleName}`],
  ["InboundNatRules_CreateOrUpdate", "PUT", `${O}/inboundNatRules/{inboundNatRuleName}`],
  ["LoadBalancerLoadBalancingRules_List", "GET", `${O}/loadBalancingRules`],
  ["LoadBalancerLoadBalancingRules_Get", "GET", `${O}/loadBalancingRules/{loadBalancingRuleName}`],
  ["LoadBalancerNetworkInterfaces_List", "GET", `${O}/networkInterfaces`],
  ["LoadBalancerOutboundRules_List", "GET", `${O}/outboundRules`],
  ["LoadBalancerOutboundRules_Get", "GET", `${O}/outboundRules/{outboundRuleName}`],
  ["LoadBalancerProbes_List", "GET", `${O}/probes`],
  ["LoadBalancerProbes_Get", "GET", `${O}/probes/{probeName}`],
];

const DESCRIPTIONS: Readonly<Record<string, string>> = {
  LoadBalancers_ListAll: "Gets all the load balancers in a subscription.",
  LoadBalancers_List: "Gets all the load balancers in a resource group.",
  LoadBalancers_Delete: "Deletes the specified load balancer.",
  LoadBalancers_Get: "Gets the specified load balancer.",
  LoadBalancers_UpdateTags: "Updates a load balancer tags.",
  LoadBalancers_CreateOrUpdate: "Creates or updates a load balancer.",
  LoadBalancerBackendAddressPools_List: "Gets all the load balancer backed address pools.",
  LoadBalancerBackendAddressPools_Get: "Gets load balancer backend address pool.",
  LoadBalancerFrontendIPConfigurations_List: "Gets all the load balancer frontend IP configurations.",
  LoadBalancerFrontendIPConfigurations_Get: "Gets load balancer frontend IP configuration.",
  InboundNatRules_List: "Gets all the inbound nat rules in a load balancer.",
  InboundNatRules_Delete: "Deletes the specified load balancer inbound nat rule.",
  InboundNatRules_Get: "Gets the specified load balancer inbound nat rule.",
  InboundNatRules_CreateOrUpdate: "Creates or updates a load balancer inbound nat rule.",
  LoadBalancerLoadBalancingRules_List: "Gets all the load balancing rules in a load balancer.",
  LoadBalancerLoadBalancingRules_Get: "Gets the specified load balancer load balancing rule.",
  LoadBalancerNetworkInterfaces_List: "Gets associated load balancer network interfaces.",
  LoadBalancerOutboundRules_List: "Gets all the outbound rules in a load balancer.",
  LoadBalancerOutboundRules_Get: "Gets the specified load balancer outbound rule.",
  LoadBalancerProbes_List: "Gets all the load balancer probes.",
  LoadBalancerProbes_Get: "Gets load balancer probe.",
};

const PARAM_DOCS: Readonly<Record<string, string>> = {
  subscriptionId: "The subscription credentials which uniquely identify the Microsoft Azure subscription.",
  resourceGroupName: "The name of the resource group.",
  loadBalancerName: "The name of the load balancer.",
};

type ClientMethod = (params: Params, body?: unknown) => Promise<unknown>;

type CallData = Params & { readonly body?: unknown };

function snake(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function toolName(operationId: string): string {
  return operationId
    .split("_")
    .map((part) => snake(part))
    .join("_");
}

function methodName(operationId: string): string {
  const index = operationId.indexOf("_");
  const group = operationId.slice(0, index);
  const action = operationId.slice(index + 1);
  return `${group.charAt(0).toLowerCase()}${group.slice(1)}${action}`;
}

function schemaFor(path: string, method: string) {
  const shape: z.ZodRawShape = {};
  for (const match of path.matchAll(/\{([A-Za-z0-9_]+)\}/g)) {
    const name = match[1] ?? "";
    shape[name] = z.string().min(1).describe(PARAM_DOCS[name] ?? `The ${name} path parameter.`);
  }
  shape.apiVersion = z.string().min(1).optional().describe("Client API version, defaults to 2018-12-01.");
  if (method === "GET") {
    shape.expand = z.string().optional().describe("Expands referenced resources ($expand).");
  }
  if (method === "PUT" || method === "PATCH") {
    shape.body = z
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
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

function build(client: OrchidClient, operationId: string, method: string, path: string): McpTool {
  const schema = schemaFor(path, method);
  const fn = methodName(operationId);
  return {
    name: toolName(operationId),
    description: DESCRIPTIONS[operationId] ?? `${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const data = parsed.data as CallData;
      const call = (client as unknown as Record<string, ClientMethod>)[fn];
      if (typeof call !== "function") {
        return { content: [{ type: "text", text: `Unsupported operation: ${operationId}` }], isError: true };
      }
      try {
        return textResult(await call.call(client, data, data.body));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROWS.map(([operationId, method, path]) => build(client, operationId, method, path));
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
