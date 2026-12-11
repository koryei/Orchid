import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackendAddressPool,
  type FrontendIPConfiguration,
  type InboundNatRule,
  type ListResult,
  type LoadBalancer,
  type LoadBalancingRule,
  type NetworkInterface,
  type OutboundRule,
  type Probe,
  type QueryValue,
} from "./client";
import { MAX_DEPTH, SecurityError, guardInput, redactBearer } from "./security";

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
const MAX_NAME = 256;
const MAX_TAGS = 64;
const MAX_ARRAY = 128;
const MAX_VALUE = 4_096;
const MAX_TAG_KEY = 256;

const CONTROL = /[\u0000-\u001f\u007f]/;

/** A path/query identifier: no traversal, no encoded slashes, no control characters. */
const nameSchema = z
  .string()
  .min(1)
  .max(MAX_NAME)
  .refine((value) => !CONTROL.test(value), { message: "Control characters are not allowed" })
  .refine((value) => !value.includes("..") && !value.includes("\\"), { message: "Path traversal is not allowed" })
  .refine((value) => !/%(?:2e|2f|5c)/i.test(value), { message: "Encoded traversal is not allowed" });

const apiVersionSchema = z
  .string()
  .min(1)
  .max(MAX_NAME)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/, "api-version must look like 2018-10-01")
  .optional()
  .describe("Client API version query parameter, e.g. 2018-10-01");
const expandSchema = z.string().max(MAX_NAME).optional().describe("Expands referenced resources ($expand).");

const subscriptionIdSchema = nameSchema.describe(
  "Subscription credentials which uniquely identify the Microsoft Azure subscription."
);
const resourceGroupNameSchema = nameSchema.describe("The name of the resource group.");
const loadBalancerNameSchema = nameSchema.describe("The name of the load balancer.");

const baseFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  loadBalancerName: loadBalancerNameSchema,
  apiVersion: apiVersionSchema,
};

const subResourceSchema = z
  .object({ id: z.string().max(MAX_VALUE).optional() })
  .strict()
  .describe("Reference to another subresource.");
const tagsSchema = z.record(z.string().max(MAX_TAG_KEY), z.string().max(MAX_VALUE)).describe("Resource tags.");
const tagsObjectSchema = z.object({ tags: tagsSchema.optional() }).strict();
const skuSchema = z.object({ name: z.enum(["Basic", "Standard"]).optional() }).strict();

const loadBalancerPropertiesSchema = z
  .object({
    backendAddressPools: z.array(subResourceSchema).max(MAX_ARRAY).optional(),
    frontendIPConfigurations: z.array(subResourceSchema).max(MAX_ARRAY).optional(),
    inboundNatPools: z.array(subResourceSchema).max(MAX_ARRAY).optional(),
    inboundNatRules: z.array(subResourceSchema).max(MAX_ARRAY).optional(),
    loadBalancingRules: z.array(subResourceSchema).max(MAX_ARRAY).optional(),
    outboundRules: z.array(subResourceSchema).max(MAX_ARRAY).optional(),
    probes: z.array(subResourceSchema).max(MAX_ARRAY).optional(),
    provisioningState: z.string().max(MAX_NAME).optional(),
    resourceGuid: z.string().max(MAX_NAME).optional(),
  })
  .strict();

const loadBalancerResourceSchema = z
  .object({
    id: z.string().max(MAX_VALUE).optional(),
    location: z.string().max(MAX_NAME).optional(),
    name: z.string().max(MAX_NAME).optional(),
    tags: tagsSchema.optional(),
    type: z.string().max(MAX_NAME).optional(),
    etag: z.string().max(MAX_NAME).optional(),
    sku: skuSchema.optional(),
    properties: loadBalancerPropertiesSchema.optional(),
  })
  .strict();

const inboundNatRulePropertiesSchema = z
  .object({
    backendPort: z.number().int().min(0).max(65_535).optional(),
    enableFloatingIP: z.boolean().optional(),
    enableTcpReset: z.boolean().optional(),
    frontendIPConfiguration: subResourceSchema.optional(),
    frontendPort: z.number().int().min(0).max(65_535).optional(),
    idleTimeoutInMinutes: z.number().int().min(1).max(30).optional(),
    protocol: z.enum(["Udp", "Tcp", "All"]).optional(),
    provisioningState: z.string().max(MAX_NAME).optional(),
  })
  .strict();

const inboundNatRuleResourceSchema = z
  .object({
    id: z.string().max(MAX_VALUE).optional(),
    name: z.string().max(MAX_NAME).optional(),
    etag: z.string().max(MAX_NAME).optional(),
    properties: inboundNatRulePropertiesSchema.optional(),
  })
  .strict();

function withName(field: string, description: string): z.ZodObject<Record<string, z.ZodTypeAny>> {
  return z.object({ ...baseFields, [field]: nameSchema.describe(description) }).strict();
}

/** Body-capable tool schemas. */
const bodySchemas = {
  tags: z.object({ ...baseFields, body: tagsObjectSchema }).strict(),
  loadBalancer: z.object({ ...baseFields, body: loadBalancerResourceSchema }).strict(),
  inboundNatRule: z
    .object({ ...baseFields, inboundNatRuleName: nameSchema, body: inboundNatRuleResourceSchema })
    .strict(),
} as const;

/** Input schema for one endpoint row: path parameters plus optional body. */
function schemaFor(row: EndpointRow): z.ZodTypeAny {
  if (row.body) {
    return bodySchemas[row.body];
  }
  const object: Record<string, z.ZodTypeAny> = { subscriptionId: subscriptionIdSchema };
  if (row.path.includes("{resourceGroupName}")) {
    object.resourceGroupName = resourceGroupNameSchema;
  }
  if (row.path.includes("{loadBalancerName}")) {
    object.loadBalancerName = loadBalancerNameSchema;
  }
  for (const [field, description] of Object.entries(row.extra)) {
    object[field] = withName(field, description).shape[field] ?? nameSchema.describe(description);
  }
  object.apiVersion = apiVersionSchema;
  if (row.expand) {
    object.expand = expandSchema;
  }
  return z.object(object).strict();
}

/** SDK call bound to one endpoint row. */
type Executor = (client: OrchidClient, input: Record<string, unknown>) => Promise<unknown>;

function str(input: Record<string, unknown>, key: string): string {
  const value = input[key];
  return typeof value === "string" ? value : "";
}

function query(input: Record<string, unknown>, extra: Record<string, QueryValue> = {}): Record<string, QueryValue> {
  const apiVersion = input["apiVersion"];
  return {
    "api-version": typeof apiVersion === "string" ? apiVersion : undefined,
    ...extra,
  };
}

function expandQuery(input: Record<string, unknown>): Record<string, QueryValue> {
  const expand = input["expand"];
  return query(input, { $expand: typeof expand === "string" ? expand : undefined });
}

const EXECUTORS: Readonly<Record<string, Executor>> = {
  LoadBalancers_ListAll: (client, input) => client.loadBalancersListAll({ subscriptionId: str(input, "subscriptionId") }),
  LoadBalancers_List: (client, input) =>
    client.loadBalancersList({ subscriptionId: str(input, "subscriptionId"), resourceGroupName: str(input, "resourceGroupName") }),
  LoadBalancers_Delete: (client, input) =>
    client.loadBalancersDelete({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
    }),
  LoadBalancers_Get: (client, input) =>
    client.loadBalancersGet(
      {
        subscriptionId: str(input, "subscriptionId"),
        resourceGroupName: str(input, "resourceGroupName"),
        loadBalancerName: str(input, "loadBalancerName"),
        expand: typeof input["expand"] === "string" ? input["expand"] : undefined,
      }
    ),
  LoadBalancers_UpdateTags: (client, input) =>
    client.loadBalancersUpdateTags({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
      body: tagsObjectSchema.parse(input["body"]),
    }),
  LoadBalancers_CreateOrUpdate: (client, input) =>
    client.loadBalancersCreateOrUpdate({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
      body: loadBalancerResourceSchema.parse(input["body"]) as LoadBalancer,
    }),
  LoadBalancerBackendAddressPools_List: (client, input) =>
    client.backendAddressPoolsList({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
    }),
  LoadBalancerBackendAddressPools_Get: (client, input) =>
    client.backendAddressPoolsGet({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
      backendAddressPoolName: str(input, "backendAddressPoolName"),
    }),
  LoadBalancerFrontendIPConfigurations_List: (client, input) =>
    client.frontendIPConfigurationsList({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
    }),
  LoadBalancerFrontendIPConfigurations_Get: (client, input) =>
    client.frontendIPConfigurationsGet({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
      frontendIPConfigurationName: str(input, "frontendIPConfigurationName"),
    }),
  InboundNatRules_List: (client, input) =>
    client.inboundNatRulesList({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
    }),
  InboundNatRules_Delete: (client, input) =>
    client.inboundNatRulesDelete({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
      inboundNatRuleName: str(input, "inboundNatRuleName"),
    }),
  InboundNatRules_Get: (client, input) =>
    client.inboundNatRulesGet({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
      inboundNatRuleName: str(input, "inboundNatRuleName"),
      expand: typeof input["expand"] === "string" ? input["expand"] : undefined,
    }),
  InboundNatRules_CreateOrUpdate: (client, input) =>
    client.inboundNatRulesCreateOrUpdate({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
      inboundNatRuleName: str(input, "inboundNatRuleName"),
      body: inboundNatRuleResourceSchema.parse(input["body"]) as InboundNatRule,
    }),
  LoadBalancerLoadBalancingRules_List: (client, input) =>
    client.loadBalancingRulesList({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
    }),
  LoadBalancerLoadBalancingRules_Get: (client, input) =>
    client.loadBalancingRulesGet({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
      loadBalancingRuleName: str(input, "loadBalancingRuleName"),
    }),
  LoadBalancerNetworkInterfaces_List: (client, input) =>
    client.networkInterfacesList({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
    }),
  LoadBalancerOutboundRules_List: (client, input) =>
    client.outboundRulesList({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
    }),
  LoadBalancerOutboundRules_Get: (client, input) =>
    client.outboundRulesGet({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
      outboundRuleName: str(input, "outboundRuleName"),
    }),
  LoadBalancerProbes_List: (client, input) =>
    client.probesList({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
    }),
  LoadBalancerProbes_Get: (client, input) =>
    client.probesGet({
      subscriptionId: str(input, "subscriptionId"),
      resourceGroupName: str(input, "resourceGroupName"),
      loadBalancerName: str(input, "loadBalancerName"),
      probeName: str(input, "probeName"),
    }),
};

/** One row of the endpoint table: everything needed to build a tool. */
export interface EndpointRow {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly extra: Readonly<Record<string, string>>;
  readonly expand?: boolean;
  readonly body?: keyof typeof bodySchemas;
}

const LB_PATH = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}/{loadBalancerName}`;
const SUB_PATH = `/subscriptions/{subscriptionId}/providers/${LB}`;
const RG_PATH = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/${LB}`;

/** The endpoint table: one short row per OpenAPI operation. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  { name: "load_balancers_list_all", description: "Gets all the load balancers in a subscription.", method: "GET", path: SUB_PATH, operationId: "LoadBalancers_ListAll", extra: {} },
  { name: "load_balancers_list", description: "Gets all the load balancers in a resource group.", method: "GET", path: RG_PATH, operationId: "LoadBalancers_List", extra: {} },
  { name: "load_balancers_delete", description: "Deletes the specified load balancer.", method: "DELETE", path: LB_PATH, operationId: "LoadBalancers_Delete", extra: {} },
  { name: "load_balancers_get", description: "Gets the specified load balancer.", method: "GET", path: LB_PATH, operationId: "LoadBalancers_Get", extra: {}, expand: true },
  { name: "load_balancers_update_tags", description: "Updates a load balancer tags.", method: "PATCH", path: LB_PATH, operationId: "LoadBalancers_UpdateTags", extra: {}, body: "tags" },
  { name: "load_balancers_create_or_update", description: "Creates or updates a load balancer.", method: "PUT", path: LB_PATH, operationId: "LoadBalancers_CreateOrUpdate", extra: {}, body: "loadBalancer" },
  { name: "load_balancer_backend_address_pools_list", description: "Gets all the load balancer backed address pools.", method: "GET", path: `${LB_PATH}/backendAddressPools`, operationId: "LoadBalancerBackendAddressPools_List", extra: {} },
  { name: "load_balancer_backend_address_pools_get", description: "Gets load balancer backend address pool.", method: "GET", path: `${LB_PATH}/backendAddressPools/{backendAddressPoolName}`, operationId: "LoadBalancerBackendAddressPools_Get", extra: { backendAddressPoolName: "The name of the backend address pool." } },
  { name: "load_balancer_frontend_ip_configurations_list", description: "Gets all the load balancer frontend IP configurations.", method: "GET", path: `${LB_PATH}/frontendIPConfigurations`, operationId: "LoadBalancerFrontendIPConfigurations_List", extra: {} },
  { name: "load_balancer_frontend_ip_configurations_get", description: "Gets load balancer frontend IP configuration.", method: "GET", path: `${LB_PATH}/frontendIPConfigurations/{frontendIPConfigurationName}`, operationId: "LoadBalancerFrontendIPConfigurations_Get", extra: { frontendIPConfigurationName: "The name of the frontend IP configuration." } },
  { name: "inbound_nat_rules_list", description: "Gets all the inbound nat rules in a load balancer.", method: "GET", path: `${LB_PATH}/inboundNatRules`, operationId: "InboundNatRules_List", extra: {} },
  { name: "inbound_nat_rules_delete", description: "Deletes the specified load balancer inbound nat rule.", method: "DELETE", path: `${LB_PATH}/inboundNatRules/{inboundNatRuleName}`, operationId: "InboundNatRules_Delete", extra: { inboundNatRuleName: "The name of the inbound NAT rule." } },
  { name: "inbound_nat_rules_get", description: "Gets the specified load balancer inbound nat rule.", method: "GET", path: `${LB_PATH}/inboundNatRules/{inboundNatRuleName}`, operationId: "InboundNatRules_Get", extra: { inboundNatRuleName: "The name of the inbound NAT rule." }, expand: true },
  { name: "inbound_nat_rules_create_or_update", description: "Creates or updates a load balancer inbound nat rule.", method: "PUT", path: `${LB_PATH}/inboundNatRules/{inboundNatRuleName}`, operationId: "InboundNatRules_CreateOrUpdate", extra: { inboundNatRuleName: "The name of the inbound NAT rule." }, body: "inboundNatRule" },
  { name: "load_balancer_load_balancing_rules_list", description: "Gets all the load balancing rules in a load balancer.", method: "GET", path: `${LB_PATH}/loadBalancingRules`, operationId: "LoadBalancerLoadBalancingRules_List", extra: {} },
  { name: "load_balancer_load_balancing_rules_get", description: "Gets the specified load balancer load balancing rule.", method: "GET", path: `${LB_PATH}/loadBalancingRules/{loadBalancingRuleName}`, operationId: "LoadBalancerLoadBalancingRules_Get", extra: { loadBalancingRuleName: "The name of the load balancing rule." } },
  { name: "load_balancer_network_interfaces_list", description: "Gets associated load balancer network interfaces.", method: "GET", path: `${LB_PATH}/networkInterfaces`, operationId: "LoadBalancerNetworkInterfaces_List", extra: {} },
  { name: "load_balancer_outbound_rules_list", description: "Gets all the outbound rules in a load balancer.", method: "GET", path: `${LB_PATH}/outboundRules`, operationId: "LoadBalancerOutboundRules_List", extra: {} },
  { name: "load_balancer_outbound_rules_get", description: "Gets the specified load balancer outbound rule.", method: "GET", path: `${LB_PATH}/outboundRules/{outboundRuleName}`, operationId: "LoadBalancerOutboundRules_Get", extra: { outboundRuleName: "The name of the outbound rule." } },
  { name: "load_balancer_probes_list", description: "Gets all the load balancer probes.", method: "GET", path: `${LB_PATH}/probes`, operationId: "LoadBalancerProbes_List", extra: {} },
  { name: "load_balancer_probes_get", description: "Gets load balancer probe.", method: "GET", path: `${LB_PATH}/probes/{probeName}`, operationId: "LoadBalancerProbes_Get", extra: { probeName: "The name of the probe." } },
];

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
    return { content: [{ type: "text", text: redactBearer(`Invalid input: ${detail.join("; ")}`) }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactBearer(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

function maxDepth(input: unknown): number {
  if (input === null || typeof input !== "object") {
    return 0;
  }
  const values = Array.isArray(input) ? input : Object.values(input);
  let deepest = 0;
  for (const value of values) {
    deepest = Math.max(deepest, maxDepth(value));
  }
  return deepest + 1;
}

async function run(schema: z.ZodTypeAny, input: unknown, execute: (parsed: Record<string, unknown>) => Promise<unknown>): Promise<McpToolResult> {
  try {
    guardInput(input);
  } catch (error) {
    return errorResult(error);
  }
  if (maxDepth(input) > MAX_DEPTH) {
    return errorResult(new SecurityError("Input nesting is too deep"));
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build one MCP tool from its endpoint row and a bound SDK client. */
export function createTool(row: EndpointRow, client: OrchidClient): McpTool {
  const executor = EXECUTORS[row.operationId];
  const inputSchema = schemaFor(row);
  return {
    name: row.name,
    description: `${row.description} (${row.method} ${row.path})`,
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    inputSchema,
    handler: (input: unknown) =>
      run(inputSchema, input, (parsed) =>
        executor ? executor(client, parsed) : Promise.reject(new Error(`No handler for ${row.operationId}`))
      ),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map((row) => createTool(row, client));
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactBearer(name)}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
