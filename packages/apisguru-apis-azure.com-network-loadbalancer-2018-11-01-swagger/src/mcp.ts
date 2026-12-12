import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  assertSafePayload,
  type BackendAddressPool,
  type BackendAddressPoolListResult,
  type FrontendIPConfiguration,
  type FrontendIPConfigurationListResult,
  type InboundNatRule,
  type InboundNatRuleListResult,
  type LoadBalancer,
  type LoadBalancerListResult,
  type LoadBalancingRule,
  type LoadBalancingRuleListResult,
  type NetworkInterfaceListResult,
  type OutboundRule,
  type OutboundRuleListResult,
  type Probe,
  type ProbeListResult,
  type ResourceTags,
  type TagsObject,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const LOAD_BALANCERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const LOAD_BALANCER = `${LOAD_BALANCERS}/{loadBalancerName}`;

/** Longest accepted path-parameter or query string (denial-of-service guard). */
const MAX_NAME_LENGTH = 256;

/** Largest serialized tool body accepted (denial-of-service guard). */
const MAX_BODY_BYTES = 256 * 1024;

/** A bounded single-line string: no control characters, no unbounded growth. */
function boundedName(description: string): z.ZodString {
  return z
    .string()
    .min(1)
    .max(MAX_NAME_LENGTH)
    .regex(/^[^\u0000-\u001f\u007f]+$/, "Must not contain control characters")
    .describe(description);
}

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9A-Za-z.-]+$/, "Must be a plain API version")
  .optional()
  .describe("Client API version query parameter, e.g. 2018-11-01");

const subscriptionIdSchema = boundedName(
  "Subscription credentials which uniquely identify the Microsoft Azure subscription"
);

const resourceGroupNameSchema = boundedName("The name of the resource group");

const loadBalancerNameSchema = boundedName("The name of the load balancer");

const expandSchema = z
  .string()
  .max(256)
  .regex(/^[^\u0000-\u001f\u007f]*$/, "Must not contain control characters")
  .optional()
  .describe("Expands referenced resources");

const subscriptionScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const loadBalancerScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const loadBalancerGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const backendAddressPoolScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    backendAddressPoolName: boundedName("The name of the backend address pool"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const frontendIPConfigurationScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    frontendIPConfigurationName: boundedName("The name of the frontend IP configuration"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const inboundNatRuleScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    inboundNatRuleName: boundedName("The name of the inbound nat rule"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const inboundNatRuleGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    inboundNatRuleName: boundedName("The name of the inbound nat rule"),
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const loadBalancingRuleScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    loadBalancingRuleName: boundedName("The name of the load balancing rule"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const outboundRuleScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    outboundRuleName: boundedName("The name of the outbound rule"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const probeScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    probeName: boundedName("The name of the probe"),
    apiVersion: apiVersionSchema,
  })
  .strict();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSafePayload(value: unknown, label: string): boolean {
  try {
    assertSafePayload(value, label);
    return true;
  } catch {
    return false;
  }
}

function isBoundedBody(value: unknown): boolean {
  if (!isRecord(value) || !isSafePayload(value, "tool body")) return false;
  try {
    return JSON.stringify(value).length <= MAX_BODY_BYTES;
  } catch {
    return false;
  }
}

function hasValidTags(value: Record<string, unknown>): boolean {
  if (value.tags === undefined) return true;
  return isRecord(value.tags) && Object.values(value.tags).every((tag) => typeof tag === "string");
}

const loadBalancerBodySchema = z.custom<LoadBalancer>(
  (value) => isBoundedBody(value) && hasValidTags(value as Record<string, unknown>),
  { message: "Expected a LoadBalancer resource object with optional string tags" }
);

const inboundNatRuleBodySchema = z.custom<InboundNatRule>(
  (value) => isBoundedBody(value) && hasValidTags(value as Record<string, unknown>),
  { message: "Expected an InboundNatRule resource object with optional string tags" }
);

const tagsSchema = z.custom<ResourceTags>(
  (value) => {
    if (!isRecord(value) || !isSafePayload(value, "tags")) return false;
    const entries = Object.entries(value);
    if (entries.length > 64) return false;
    return entries.every(([key, tag]) => key.length > 0 && key.length <= 256 && typeof tag === "string");
  },
  { message: "Expected a safe map of string tags" }
);

const tagsObjectSchema: z.ZodType<TagsObject> = z
  .object({ tags: tagsSchema.optional() })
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

interface ToolDefinition<Schema extends z.ZodTypeAny, Out> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<Out>;
}

function defineTool<Schema extends z.ZodTypeAny, Out>(
  definition: ToolDefinition<Schema, Out>
): McpTool<Schema> {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: (input) => run(definition.inputSchema, input, definition.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "load_balancers_list_all",
      description: "Gets all the load balancers in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers",
      operationId: "LoadBalancers_ListAll",
      inputSchema: subscriptionScopeSchema,
      execute: (parsed): Promise<LoadBalancerListResult> => client.loadBalancersListAll(parsed),
    }),
    defineTool({
      name: "load_balancers_list",
      description: `Gets all the load balancers in a resource group from GET ${LOAD_BALANCERS}.`,
      method: "GET",
      path: LOAD_BALANCERS,
      operationId: "LoadBalancers_List",
      inputSchema: resourceGroupScopeSchema,
      execute: (parsed): Promise<LoadBalancerListResult> => client.loadBalancersList(parsed),
    }),
    defineTool({
      name: "load_balancers_delete",
      description: `Deletes the specified load balancer from DELETE ${LOAD_BALANCER}.`,
      method: "DELETE",
      path: LOAD_BALANCER,
      operationId: "LoadBalancers_Delete",
      inputSchema: loadBalancerScopeSchema,
      execute: (parsed): Promise<void> => client.loadBalancersDelete(parsed),
    }),
    defineTool({
      name: "load_balancers_get",
      description: `Gets the specified load balancer from GET ${LOAD_BALANCER}.`,
      method: "GET",
      path: LOAD_BALANCER,
      operationId: "LoadBalancers_Get",
      inputSchema: loadBalancerGetSchema,
      execute: (parsed): Promise<LoadBalancer> => client.loadBalancersGet(parsed),
    }),
    defineTool({
      name: "load_balancers_update_tags",
      description: `Updates load balancer tags from PATCH ${LOAD_BALANCER}.`,
      method: "PATCH",
      path: LOAD_BALANCER,
      operationId: "LoadBalancers_UpdateTags",
      inputSchema: z.object({ params: loadBalancerScopeSchema, body: tagsObjectSchema }).strict(),
      execute: (parsed): Promise<LoadBalancer> => client.loadBalancersUpdateTags(parsed.params, parsed.body),
    }),
    defineTool({
      name: "load_balancers_create_or_update",
      description: `Creates or updates a load balancer from PUT ${LOAD_BALANCER}.`,
      method: "PUT",
      path: LOAD_BALANCER,
      operationId: "LoadBalancers_CreateOrUpdate",
      inputSchema: z.object({ params: loadBalancerScopeSchema, body: loadBalancerBodySchema }).strict(),
      execute: (parsed): Promise<LoadBalancer> => client.loadBalancersCreateOrUpdate(parsed.params, parsed.body),
    }),
    defineTool({
      name: "load_balancer_backend_address_pools_list",
      description: `Gets all the load balancer backed address pools from GET ${LOAD_BALANCER}/backendAddressPools.`,
      method: "GET",
      path: `${LOAD_BALANCER}/backendAddressPools`,
      operationId: "LoadBalancerBackendAddressPools_List",
      inputSchema: loadBalancerScopeSchema,
      execute: (parsed): Promise<BackendAddressPoolListResult> => client.backendAddressPoolsList(parsed),
    }),
    defineTool({
      name: "load_balancer_backend_address_pools_get",
      description: `Gets load balancer backend address pool from GET ${LOAD_BALANCER}/backendAddressPools/{backendAddressPoolName}.`,
      method: "GET",
      path: `${LOAD_BALANCER}/backendAddressPools/{backendAddressPoolName}`,
      operationId: "LoadBalancerBackendAddressPools_Get",
      inputSchema: backendAddressPoolScopeSchema,
      execute: (parsed): Promise<BackendAddressPool> => client.backendAddressPoolsGet(parsed),
    }),
    defineTool({
      name: "load_balancer_frontend_ip_configurations_list",
      description: `Gets all the load balancer frontend IP configurations from GET ${LOAD_BALANCER}/frontendIPConfigurations.`,
      method: "GET",
      path: `${LOAD_BALANCER}/frontendIPConfigurations`,
      operationId: "LoadBalancerFrontendIPConfigurations_List",
      inputSchema: loadBalancerScopeSchema,
      execute: (parsed): Promise<FrontendIPConfigurationListResult> => client.frontendIPConfigurationsList(parsed),
    }),
    defineTool({
      name: "load_balancer_frontend_ip_configurations_get",
      description: `Gets load balancer frontend IP configuration from GET ${LOAD_BALANCER}/frontendIPConfigurations/{frontendIPConfigurationName}.`,
      method: "GET",
      path: `${LOAD_BALANCER}/frontendIPConfigurations/{frontendIPConfigurationName}`,
      operationId: "LoadBalancerFrontendIPConfigurations_Get",
      inputSchema: frontendIPConfigurationScopeSchema,
      execute: (parsed): Promise<FrontendIPConfiguration> => client.frontendIPConfigurationsGet(parsed),
    }),
    defineTool({
      name: "inbound_nat_rules_list",
      description: `Gets all the inbound nat rules in a load balancer from GET ${LOAD_BALANCER}/inboundNatRules.`,
      method: "GET",
      path: `${LOAD_BALANCER}/inboundNatRules`,
      operationId: "InboundNatRules_List",
      inputSchema: loadBalancerScopeSchema,
      execute: (parsed): Promise<InboundNatRuleListResult> => client.inboundNatRulesList(parsed),
    }),
    defineTool({
      name: "inbound_nat_rules_delete",
      description: `Deletes the specified load balancer inbound nat rule from DELETE ${LOAD_BALANCER}/inboundNatRules/{inboundNatRuleName}.`,
      method: "DELETE",
      path: `${LOAD_BALANCER}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_Delete",
      inputSchema: inboundNatRuleScopeSchema,
      execute: (parsed): Promise<void> => client.inboundNatRulesDelete(parsed),
    }),
    defineTool({
      name: "inbound_nat_rules_get",
      description: `Gets the specified load balancer inbound nat rule from GET ${LOAD_BALANCER}/inboundNatRules/{inboundNatRuleName}.`,
      method: "GET",
      path: `${LOAD_BALANCER}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_Get",
      inputSchema: inboundNatRuleGetSchema,
      execute: (parsed): Promise<InboundNatRule> => client.inboundNatRulesGet(parsed),
    }),
    defineTool({
      name: "inbound_nat_rules_create_or_update",
      description: `Creates or updates a load balancer inbound nat rule from PUT ${LOAD_BALANCER}/inboundNatRules/{inboundNatRuleName}.`,
      method: "PUT",
      path: `${LOAD_BALANCER}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_CreateOrUpdate",
      inputSchema: z.object({ params: inboundNatRuleScopeSchema, body: inboundNatRuleBodySchema }).strict(),
      execute: (parsed): Promise<InboundNatRule> =>
        client.inboundNatRulesCreateOrUpdate(parsed.params, parsed.body),
    }),
    defineTool({
      name: "load_balancer_load_balancing_rules_list",
      description: `Gets all the load balancing rules in a load balancer from GET ${LOAD_BALANCER}/loadBalancingRules.`,
      method: "GET",
      path: `${LOAD_BALANCER}/loadBalancingRules`,
      operationId: "LoadBalancerLoadBalancingRules_List",
      inputSchema: loadBalancerScopeSchema,
      execute: (parsed): Promise<LoadBalancingRuleListResult> => client.loadBalancingRulesList(parsed),
    }),
    defineTool({
      name: "load_balancer_load_balancing_rules_get",
      description: `Gets the specified load balancer load balancing rule from GET ${LOAD_BALANCER}/loadBalancingRules/{loadBalancingRuleName}.`,
      method: "GET",
      path: `${LOAD_BALANCER}/loadBalancingRules/{loadBalancingRuleName}`,
      operationId: "LoadBalancerLoadBalancingRules_Get",
      inputSchema: loadBalancingRuleScopeSchema,
      execute: (parsed): Promise<LoadBalancingRule> => client.loadBalancingRulesGet(parsed),
    }),
    defineTool({
      name: "load_balancer_network_interfaces_list",
      description: `Gets associated load balancer network interfaces from GET ${LOAD_BALANCER}/networkInterfaces.`,
      method: "GET",
      path: `${LOAD_BALANCER}/networkInterfaces`,
      operationId: "LoadBalancerNetworkInterfaces_List",
      inputSchema: loadBalancerScopeSchema,
      execute: (parsed): Promise<NetworkInterfaceListResult> => client.networkInterfacesList(parsed),
    }),
    defineTool({
      name: "load_balancer_outbound_rules_list",
      description: `Gets all the outbound rules in a load balancer from GET ${LOAD_BALANCER}/outboundRules.`,
      method: "GET",
      path: `${LOAD_BALANCER}/outboundRules`,
      operationId: "LoadBalancerOutboundRules_List",
      inputSchema: loadBalancerScopeSchema,
      execute: (parsed): Promise<OutboundRuleListResult> => client.outboundRulesList(parsed),
    }),
    defineTool({
      name: "load_balancer_outbound_rules_get",
      description: `Gets the specified load balancer outbound rule from GET ${LOAD_BALANCER}/outboundRules/{outboundRuleName}.`,
      method: "GET",
      path: `${LOAD_BALANCER}/outboundRules/{outboundRuleName}`,
      operationId: "LoadBalancerOutboundRules_Get",
      inputSchema: outboundRuleScopeSchema,
      execute: (parsed): Promise<OutboundRule> => client.outboundRulesGet(parsed),
    }),
    defineTool({
      name: "load_balancer_probes_list",
      description: `Gets all the load balancer probes from GET ${LOAD_BALANCER}/probes.`,
      method: "GET",
      path: `${LOAD_BALANCER}/probes`,
      operationId: "LoadBalancerProbes_List",
      inputSchema: loadBalancerScopeSchema,
      execute: (parsed): Promise<ProbeListResult> => client.probesList(parsed),
    }),
    defineTool({
      name: "load_balancer_probes_get",
      description: `Gets load balancer probe from GET ${LOAD_BALANCER}/probes/{probeName}.`,
      method: "GET",
      path: `${LOAD_BALANCER}/probes/{probeName}`,
      operationId: "LoadBalancerProbes_Get",
      inputSchema: probeScopeSchema,
      execute: (parsed): Promise<Probe> => client.probesGet(parsed),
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
