import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type LoadBalancer,
  type LoadBalancerListResult,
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

/** Semantic MCP server exposing every operation of the Azure Load Balancers API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2017-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const LOAD_BALANCER_PATH = `${RESOURCE_GROUP_PATH}/{loadBalancerName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-03-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const loadBalancerNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the load balancer");

const subResourceSchema = z
  .object({ id: z.string().min(1).optional().describe("Resource ID") })
  .strict();

const resourceBaseShape = {
  id: z.string().min(1).optional().describe("Resource ID"),
  location: z.string().min(1).optional().describe("Resource location"),
  name: z.string().min(1).optional().describe("Resource name"),
  tags: z.record(z.string()).optional().describe("Resource tags"),
  type: z.string().min(1).optional().describe("Resource type"),
};

const backendAddressPoolPropertiesSchema = z
  .object({
    backendIPConfigurations: z.array(subResourceSchema).optional(),
    loadBalancingRules: z.array(subResourceSchema).optional(),
    outboundNatRule: subResourceSchema.optional(),
    provisioningState: z.string().optional(),
  })
  .strict();

const backendAddressPoolSchema = z
  .object({
    ...resourceBaseShape,
    etag: z.string().optional(),
    properties: backendAddressPoolPropertiesSchema.optional(),
  })
  .strict();

const frontendIPConfigurationPropertiesSchema = z
  .object({
    inboundNatPools: z.array(subResourceSchema).optional(),
    inboundNatRules: z.array(subResourceSchema).optional(),
    loadBalancingRules: z.array(subResourceSchema).optional(),
    outboundNatRules: z.array(subResourceSchema).optional(),
    privateIPAddress: z.string().optional(),
    privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
    provisioningState: z.string().optional(),
    publicIPAddress: z.object(resourceBaseShape).strict().optional(),
    subnet: z.object({ ...resourceBaseShape, etag: z.string().optional() }).strict().optional(),
  })
  .strict();

const frontendIPConfigurationSchema = z
  .object({
    ...resourceBaseShape,
    etag: z.string().optional(),
    properties: frontendIPConfigurationPropertiesSchema.optional(),
  })
  .strict();

const inboundNatPoolPropertiesSchema = z
  .object({
    protocol: z.enum(["Udp", "Tcp"]).describe("The transport protocol for the endpoint"),
    frontendPortRangeStart: z.number().int().min(1).max(65534),
    frontendPortRangeEnd: z.number().int().min(1).max(65535),
    backendPort: z.number().int().min(1).max(65535),
    frontendIPConfiguration: subResourceSchema.optional(),
    provisioningState: z.string().optional(),
  })
  .strict();

const inboundNatPoolSchema = z
  .object({
    ...resourceBaseShape,
    etag: z.string().optional(),
    properties: inboundNatPoolPropertiesSchema.optional(),
  })
  .strict();

const inboundNatRulePropertiesSchema = z
  .object({
    backendIPConfiguration: subResourceSchema.optional(),
    backendPort: z.number().int().min(1).max(65535).optional(),
    enableFloatingIP: z.boolean().optional(),
    frontendIPConfiguration: subResourceSchema.optional(),
    frontendPort: z.number().int().min(1).max(65534).optional(),
    idleTimeoutInMinutes: z.number().int().min(4).max(30).optional(),
    protocol: z.enum(["Udp", "Tcp"]).optional(),
    provisioningState: z.string().optional(),
  })
  .strict();

const inboundNatRuleSchema = z
  .object({
    ...resourceBaseShape,
    etag: z.string().optional(),
    properties: inboundNatRulePropertiesSchema.optional(),
  })
  .strict();

const loadBalancingRulePropertiesSchema = z
  .object({
    protocol: z.enum(["Udp", "Tcp"]),
    frontendPort: z.number().int().min(1).max(65534),
    backendAddressPool: subResourceSchema.optional(),
    backendPort: z.number().int().min(1).max(65535).optional(),
    enableFloatingIP: z.boolean().optional(),
    frontendIPConfiguration: subResourceSchema.optional(),
    idleTimeoutInMinutes: z.number().int().min(4).max(30).optional(),
    loadDistribution: z.enum(["Default", "SourceIP", "SourceIPProtocol"]).optional(),
    probe: subResourceSchema.optional(),
    provisioningState: z.string().optional(),
  })
  .strict();

const loadBalancingRuleSchema = z
  .object({
    ...resourceBaseShape,
    etag: z.string().optional(),
    properties: loadBalancingRulePropertiesSchema.optional(),
  })
  .strict();

const outboundNatRulePropertiesSchema = z
  .object({
    backendAddressPool: subResourceSchema,
    allocatedOutboundPorts: z.number().int().min(0).optional(),
    frontendIPConfigurations: z.array(subResourceSchema).optional(),
    provisioningState: z.string().optional(),
  })
  .strict();

const outboundNatRuleSchema = z
  .object({
    ...resourceBaseShape,
    etag: z.string().optional(),
    properties: outboundNatRulePropertiesSchema.optional(),
  })
  .strict();

const probePropertiesSchema = z
  .object({
    protocol: z.enum(["Http", "Tcp"]),
    port: z.number().int().min(1).max(65535),
    intervalInSeconds: z.number().int().min(5).optional(),
    loadBalancingRules: z.array(subResourceSchema).optional(),
    numberOfProbes: z.number().int().min(1).optional(),
    provisioningState: z.string().optional(),
    requestPath: z.string().optional(),
  })
  .strict();

const probeSchema = z
  .object({
    ...resourceBaseShape,
    etag: z.string().optional(),
    properties: probePropertiesSchema.optional(),
  })
  .strict();

const loadBalancerPropertiesSchema = z
  .object({
    backendAddressPools: z.array(backendAddressPoolSchema).optional(),
    frontendIPConfigurations: z.array(frontendIPConfigurationSchema).optional(),
    inboundNatPools: z.array(inboundNatPoolSchema).optional(),
    inboundNatRules: z.array(inboundNatRuleSchema).optional(),
    loadBalancingRules: z.array(loadBalancingRuleSchema).optional(),
    outboundNatRules: z.array(outboundNatRuleSchema).optional(),
    probes: z.array(probeSchema).optional(),
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
  })
  .strict();

const loadBalancerSchema = z
  .object({
    ...resourceBaseShape,
    etag: z.string().optional(),
    properties: loadBalancerPropertiesSchema.optional(),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const loadBalancerInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getLoadBalancerInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    expand: z.string().min(1).optional().describe("Expands referenced resources"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const putLoadBalancerInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    parameters: loadBalancerSchema.describe("Parameters supplied to the create or update operation"),
    apiVersion: apiVersionSchema,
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
      description: "Gets all the load balancers in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "LoadBalancers_ListAll",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<LoadBalancerListResult> =>
          client.listAllLoadBalancers({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "load_balancers_list",
      description: "Gets all the load balancers in a resource group.",
      method: "GET",
      path: RESOURCE_GROUP_PATH,
      operationId: "LoadBalancers_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<LoadBalancerListResult> =>
          client.listLoadBalancers(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "load_balancers_delete",
      description: "Deletes the specified load balancer (long running operation).",
      method: "DELETE",
      path: LOAD_BALANCER_PATH,
      operationId: "LoadBalancers_Delete",
      inputSchema: loadBalancerInputSchema,
      handler: (input) =>
        run(loadBalancerInputSchema, input, async (parsed): Promise<null> => {
          await client.deleteLoadBalancer(
            { resourceGroupName: parsed.resourceGroupName, loadBalancerName: parsed.loadBalancerName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "load_balancers_get",
      description: "Gets the specified load balancer.",
      method: "GET",
      path: LOAD_BALANCER_PATH,
      operationId: "LoadBalancers_Get",
      inputSchema: getLoadBalancerInputSchema,
      handler: (input) =>
        run(getLoadBalancerInputSchema, input, async (parsed): Promise<LoadBalancer> =>
          client.getLoadBalancer(
            {
              resourceGroupName: parsed.resourceGroupName,
              loadBalancerName: parsed.loadBalancerName,
              expand: parsed.expand,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "load_balancers_create_or_update",
      description: "Creates or updates a load balancer (long running operation).",
      method: "PUT",
      path: LOAD_BALANCER_PATH,
      operationId: "LoadBalancers_CreateOrUpdate",
      inputSchema: putLoadBalancerInputSchema,
      handler: (input) =>
        run(putLoadBalancerInputSchema, input, async (parsed): Promise<LoadBalancer> => {
          const body: LoadBalancer = parsed.parameters;
          return client.createOrUpdateLoadBalancer(
            { resourceGroupName: parsed.resourceGroupName, loadBalancerName: parsed.loadBalancerName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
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
