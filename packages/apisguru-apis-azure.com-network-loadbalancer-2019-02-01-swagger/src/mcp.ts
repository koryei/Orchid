import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  redactSecrets,
  sanitizePayload,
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
  type OperationResult,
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

/** Semantic MCP server exposing every operation of the load balancer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_INPUT_CHARS = 262_144;
const MAX_STRING = 1_024;
const MAX_ARRAY = 256;
const FORBIDDEN_KEY_PATTERN = /^(?:__proto__|constructor|prototype)$/;
const UNSAFE_CHARS_PATTERN = /[\r\n\u0000]/;

const SUBSCRIPTION_PREFIX = "/subscriptions/{subscriptionId}";
const PROVIDERS_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const LB_PREFIX = `${PROVIDERS_PREFIX}/{loadBalancerName}`;

const PATH_LIST_ALL = `${SUBSCRIPTION_PREFIX}/providers/Microsoft.Network/loadBalancers`;
const PATH_LIST = PROVIDERS_PREFIX;
const PATH_LB = LB_PREFIX;
const PATH_BACKEND_POOLS = `${LB_PREFIX}/backendAddressPools`;
const PATH_BACKEND_POOL = `${LB_PREFIX}/backendAddressPools/{backendAddressPoolName}`;
const PATH_FRONTEND_LIST = `${LB_PREFIX}/frontendIPConfigurations`;
const PATH_FRONTEND = `${LB_PREFIX}/frontendIPConfigurations/{frontendIPConfigurationName}`;
const PATH_NAT_RULES = `${LB_PREFIX}/inboundNatRules`;
const PATH_NAT_RULE = `${LB_PREFIX}/inboundNatRules/{inboundNatRuleName}`;
const PATH_LB_RULES = `${LB_PREFIX}/loadBalancingRules`;
const PATH_LB_RULE = `${LB_PREFIX}/loadBalancingRules/{loadBalancingRuleName}`;
const PATH_NICS = `${LB_PREFIX}/networkInterfaces`;
const PATH_OUTBOUND_RULES = `${LB_PREFIX}/outboundRules`;
const PATH_OUTBOUND_RULE = `${LB_PREFIX}/outboundRules/{outboundRuleName}`;
const PATH_PROBES = `${LB_PREFIX}/probes`;
const PATH_PROBE = `${LB_PREFIX}/probes/{probeName}`;

/** A single path segment: no traversal, no separators, no control characters. */
const SEGMENT_PATTERN = /^(?!.*(?:\.\.|[/\\]))[A-Za-z0-9._~()!$-]+$/;

function segmentSchema(label: string): z.ZodString {
  return z
    .string()
    .min(1)
    .max(256)
    .regex(SEGMENT_PATTERN, `Invalid ${label}`)
    .describe(`The name of the ${label}`);
}

/** A bounded free-form string that can never carry CRLF or header payloads. */
function plainSchema(label: string): z.ZodString {
  return z
    .string()
    .max(MAX_STRING)
    .regex(/^[^\r\n\u0000]*$/, `Unsafe characters in ${label}`)
    .describe(label);
}

/** A bounded string map that refuses prototype pollution keys. */
const tagsSchema = z
  .record(
    z
      .string()
      .max(128)
      .regex(/^[^\r\n\u0000]*$/, "Unsafe tag key")
      .regex(/^(?!__proto__$|constructor$|prototype$).*$/, "Dangerous tag key"),
    z.string().max(MAX_STRING)
  )
  .refine((tags) => Object.keys(tags).length <= MAX_ARRAY, "Too many tags")
  .describe("Resource tags");

const subscriptionIdSchema = segmentSchema("subscription").describe(
  "The subscription credentials which uniquely identify the Microsoft Azure subscription"
);
const resourceGroupNameSchema = segmentSchema("resource group");
const loadBalancerNameSchema = segmentSchema("load balancer");

const apiVersionSchema = z
  .string()
  .max(32)
  .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/, "Invalid api-version")
  .optional()
  .describe("Client API version, defaults to 2019-02-01");

const expandSchema = plainSchema("Expands referenced resources").optional();

const tagsBodySchema = z
  .object({
    tags: tagsSchema.optional(),
  })
  .strict()
  .describe("Tags object for patch operations");

const subResourceSchema = z
  .object({
    id: plainSchema("Resource id").optional(),
  })
  .strict();

const loadBalancerBodySchema = z
  .object({
    id: plainSchema("Resource id").optional(),
    location: plainSchema("Resource location").optional(),
    name: plainSchema("Resource name").optional(),
    type: plainSchema("Resource type").optional(),
    tags: tagsSchema.optional(),
    etag: plainSchema("Resource etag").optional(),
    sku: z.object({ name: z.enum(["Basic", "Standard"]).optional() }).strict().optional(),
    properties: z
      .object({
        backendAddressPools: z.array(subResourceSchema).max(MAX_ARRAY).optional(),
        frontendIPConfigurations: z.array(subResourceSchema).max(MAX_ARRAY).optional(),
        inboundNatPools: z.array(subResourceSchema).max(MAX_ARRAY).optional(),
        inboundNatRules: z.array(subResourceSchema).max(MAX_ARRAY).optional(),
        loadBalancingRules: z.array(subResourceSchema).max(MAX_ARRAY).optional(),
        outboundRules: z.array(subResourceSchema).max(MAX_ARRAY).optional(),
        probes: z.array(subResourceSchema).max(MAX_ARRAY).optional(),
        resourceGuid: plainSchema("Resource guid").optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to the create or update load balancer operation");

const inboundNatRuleBodySchema = z
  .object({
    id: plainSchema("Resource id").optional(),
    name: plainSchema("Resource name").optional(),
    etag: plainSchema("Resource etag").optional(),
    properties: z
      .object({
        backendPort: z.number().int().min(0).max(65_535).optional(),
        enableFloatingIP: z.boolean().optional(),
        enableTcpReset: z.boolean().optional(),
        frontendIPConfiguration: subResourceSchema.optional(),
        frontendPort: z.number().int().min(0).max(65_535).optional(),
        idleTimeoutInMinutes: z.number().int().min(0).max(1_440).optional(),
        protocol: z.enum(["Udp", "Tcp", "All"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to the create or update inbound nat rule operation");

const subscriptionShape = {
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
};

const resourceGroupShape = {
  ...subscriptionShape,
  resourceGroupName: resourceGroupNameSchema,
};

const loadBalancerShape = {
  ...resourceGroupShape,
  loadBalancerName: loadBalancerNameSchema,
};

const subscriptionSchema = z.object(subscriptionShape).strict();
const resourceGroupSchema = z.object(resourceGroupShape).strict();
const loadBalancerSchema = z.object(loadBalancerShape).strict();
const getLoadBalancerSchema = z.object({ ...loadBalancerShape, expand: expandSchema }).strict();
const updateTagsSchema = z.object({ ...loadBalancerShape, body: tagsBodySchema }).strict();
const createOrUpdateSchema = z
  .object({ ...loadBalancerShape, body: loadBalancerBodySchema })
  .strict();
const backendAddressPoolSchema = z
  .object({
    ...loadBalancerShape,
    backendAddressPoolName: segmentSchema("backend address pool"),
  })
  .strict();
const frontendIPConfigurationSchema = z
  .object({
    ...loadBalancerShape,
    frontendIPConfigurationName: segmentSchema("frontend IP configuration"),
  })
  .strict();
const getInboundNatRuleSchema = z
  .object({
    ...loadBalancerShape,
    inboundNatRuleName: segmentSchema("inbound nat rule"),
    expand: expandSchema,
  })
  .strict();
const createInboundNatRuleSchema = z
  .object({
    ...loadBalancerShape,
    inboundNatRuleName: segmentSchema("inbound nat rule"),
    body: inboundNatRuleBodySchema,
  })
  .strict();
const loadBalancingRuleSchema = z
  .object({
    ...loadBalancerShape,
    loadBalancingRuleName: segmentSchema("load balancing rule"),
  })
  .strict();
const outboundRuleSchema = z
  .object({
    ...loadBalancerShape,
    outboundRuleName: segmentSchema("outbound rule"),
  })
  .strict();
const probeSchema = z
  .object({
    ...loadBalancerShape,
    probeName: segmentSchema("probe"),
  })
  .strict();

/** Reject oversized raw input before any schema work happens. */
function boundedInput(input: unknown): unknown {
  if (typeof input === "string" && input.length > MAX_INPUT_CHARS) {
    throw new Error("Input rejected: too large");
  }
  return input;
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text: redactSecrets(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map(
      (issue) => `${issue.path.join(".") || "input"}: ${issue.message}`
    );
    return {
      content: [{ type: "text", text: redactSecrets(`Invalid input: ${detail.join("; ")}`) }],
      isError: true,
    };
  }
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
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
    parsed = schema.parse(sanitizePayload(boundedInput(input)));
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolSpec<Schema extends z.ZodTypeAny, Out> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (client: OrchidClient, input: z.infer<Schema>) => Promise<Out>;
}

function makeTool<Schema extends z.ZodTypeAny, Out>(
  client: OrchidClient,
  spec: ToolSpec<Schema, Out>
): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input) => run(spec.inputSchema, input, (parsed) => spec.execute(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool(client, {
      name: "load_balancers_list_all",
      description: "Gets all the load balancers in a subscription.",
      method: "GET",
      path: PATH_LIST_ALL,
      operationId: "LoadBalancers_ListAll",
      inputSchema: subscriptionSchema,
      execute: (c, input): Promise<LoadBalancerListResult> => c.loadBalancers.listAll(input),
    }),
    makeTool(client, {
      name: "load_balancers_list",
      description: "Gets all the load balancers in a resource group.",
      method: "GET",
      path: PATH_LIST,
      operationId: "LoadBalancers_List",
      inputSchema: resourceGroupSchema,
      execute: (c, input): Promise<LoadBalancerListResult> => c.loadBalancers.list(input),
    }),
    makeTool(client, {
      name: "load_balancers_delete",
      description: "Deletes the specified load balancer.",
      method: "DELETE",
      path: PATH_LB,
      operationId: "LoadBalancers_Delete",
      inputSchema: loadBalancerSchema,
      execute: (c, input): Promise<OperationResult> => c.loadBalancers.delete(input),
    }),
    makeTool(client, {
      name: "load_balancers_get",
      description: "Gets the specified load balancer.",
      method: "GET",
      path: PATH_LB,
      operationId: "LoadBalancers_Get",
      inputSchema: getLoadBalancerSchema,
      execute: (c, input): Promise<LoadBalancer> => c.loadBalancers.get(input),
    }),
    makeTool(client, {
      name: "load_balancers_update_tags",
      description: "Updates a load balancer tags.",
      method: "PATCH",
      path: PATH_LB,
      operationId: "LoadBalancers_UpdateTags",
      inputSchema: updateTagsSchema,
      execute: (c, input): Promise<LoadBalancer> => c.loadBalancers.updateTags(input),
    }),
    makeTool(client, {
      name: "load_balancers_create_or_update",
      description: "Creates or updates a load balancer.",
      method: "PUT",
      path: PATH_LB,
      operationId: "LoadBalancers_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      execute: (c, input): Promise<LoadBalancer> => c.loadBalancers.createOrUpdate(input),
    }),
    makeTool(client, {
      name: "load_balancer_backend_address_pools_list",
      description: "Gets all the load balancer backed address pools.",
      method: "GET",
      path: PATH_BACKEND_POOLS,
      operationId: "LoadBalancerBackendAddressPools_List",
      inputSchema: loadBalancerSchema,
      execute: (c, input): Promise<LoadBalancerBackendAddressPoolListResult> =>
        c.backendAddressPools.list(input),
    }),
    makeTool(client, {
      name: "load_balancer_backend_address_pools_get",
      description: "Gets load balancer backend address pool.",
      method: "GET",
      path: PATH_BACKEND_POOL,
      operationId: "LoadBalancerBackendAddressPools_Get",
      inputSchema: backendAddressPoolSchema,
      execute: (c, input): Promise<BackendAddressPool> => c.backendAddressPools.get(input),
    }),
    makeTool(client, {
      name: "load_balancer_frontend_ip_configurations_list",
      description: "Gets all the load balancer frontend IP configurations.",
      method: "GET",
      path: PATH_FRONTEND_LIST,
      operationId: "LoadBalancerFrontendIPConfigurations_List",
      inputSchema: loadBalancerSchema,
      execute: (c, input): Promise<LoadBalancerFrontendIPConfigurationListResult> =>
        c.frontendIPConfigurations.list(input),
    }),
    makeTool(client, {
      name: "load_balancer_frontend_ip_configurations_get",
      description: "Gets load balancer frontend IP configuration.",
      method: "GET",
      path: PATH_FRONTEND,
      operationId: "LoadBalancerFrontendIPConfigurations_Get",
      inputSchema: frontendIPConfigurationSchema,
      execute: (c, input): Promise<FrontendIPConfiguration> =>
        c.frontendIPConfigurations.get(input),
    }),
    makeTool(client, {
      name: "inbound_nat_rules_list",
      description: "Gets all the inbound nat rules in a load balancer.",
      method: "GET",
      path: PATH_NAT_RULES,
      operationId: "InboundNatRules_List",
      inputSchema: loadBalancerSchema,
      execute: (c, input): Promise<InboundNatRuleListResult> => c.inboundNatRules.list(input),
    }),
    makeTool(client, {
      name: "inbound_nat_rules_delete",
      description: "Deletes the specified load balancer inbound nat rule.",
      method: "DELETE",
      path: PATH_NAT_RULE,
      operationId: "InboundNatRules_Delete",
      inputSchema: getInboundNatRuleSchema,
      execute: (c, input): Promise<OperationResult> => c.inboundNatRules.delete(input),
    }),
    makeTool(client, {
      name: "inbound_nat_rules_get",
      description: "Gets the specified load balancer inbound nat rule.",
      method: "GET",
      path: PATH_NAT_RULE,
      operationId: "InboundNatRules_Get",
      inputSchema: getInboundNatRuleSchema,
      execute: (c, input): Promise<InboundNatRule> => c.inboundNatRules.get(input),
    }),
    makeTool(client, {
      name: "inbound_nat_rules_create_or_update",
      description: "Creates or updates a load balancer inbound nat rule.",
      method: "PUT",
      path: PATH_NAT_RULE,
      operationId: "InboundNatRules_CreateOrUpdate",
      inputSchema: createInboundNatRuleSchema,
      execute: (c, input): Promise<InboundNatRule> => c.inboundNatRules.createOrUpdate(input),
    }),
    makeTool(client, {
      name: "load_balancer_load_balancing_rules_list",
      description: "Gets all the load balancing rules in a load balancer.",
      method: "GET",
      path: PATH_LB_RULES,
      operationId: "LoadBalancerLoadBalancingRules_List",
      inputSchema: loadBalancerSchema,
      execute: (c, input): Promise<LoadBalancerLoadBalancingRuleListResult> =>
        c.loadBalancingRules.list(input),
    }),
    makeTool(client, {
      name: "load_balancer_load_balancing_rules_get",
      description: "Gets the specified load balancer load balancing rule.",
      method: "GET",
      path: PATH_LB_RULE,
      operationId: "LoadBalancerLoadBalancingRules_Get",
      inputSchema: loadBalancingRuleSchema,
      execute: (c, input): Promise<LoadBalancingRule> => c.loadBalancingRules.get(input),
    }),
    makeTool(client, {
      name: "load_balancer_network_interfaces_list",
      description: "Gets associated load balancer network interfaces.",
      method: "GET",
      path: PATH_NICS,
      operationId: "LoadBalancerNetworkInterfaces_List",
      inputSchema: loadBalancerSchema,
      execute: (c, input): Promise<NetworkInterfaceListResult> => c.networkInterfaces.list(input),
    }),
    makeTool(client, {
      name: "load_balancer_outbound_rules_list",
      description: "Gets all the outbound rules in a load balancer.",
      method: "GET",
      path: PATH_OUTBOUND_RULES,
      operationId: "LoadBalancerOutboundRules_List",
      inputSchema: loadBalancerSchema,
      execute: (c, input): Promise<LoadBalancerOutboundRuleListResult> =>
        c.outboundRules.list(input),
    }),
    makeTool(client, {
      name: "load_balancer_outbound_rules_get",
      description: "Gets the specified load balancer outbound rule.",
      method: "GET",
      path: PATH_OUTBOUND_RULE,
      operationId: "LoadBalancerOutboundRules_Get",
      inputSchema: outboundRuleSchema,
      execute: (c, input): Promise<OutboundRule> => c.outboundRules.get(input),
    }),
    makeTool(client, {
      name: "load_balancer_probes_list",
      description: "Gets all the load balancer probes.",
      method: "GET",
      path: PATH_PROBES,
      operationId: "LoadBalancerProbes_List",
      inputSchema: loadBalancerSchema,
      execute: (c, input): Promise<LoadBalancerProbeListResult> => c.probes.list(input),
    }),
    makeTool(client, {
      name: "load_balancer_probes_get",
      description: "Gets load balancer probe.",
      method: "GET",
      path: PATH_PROBE,
      operationId: "LoadBalancerProbes_Get",
      inputSchema: probeSchema,
      execute: (c, input): Promise<Probe> => c.probes.get(input),
    }),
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
