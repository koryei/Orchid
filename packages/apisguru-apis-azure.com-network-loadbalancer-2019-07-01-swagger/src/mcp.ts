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

/** Semantic MCP server exposing every operation of the load balancer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const LB_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe(
    "The subscription credentials which uniquely identify the Microsoft Azure subscription. The subscription ID forms part of the URI for every service call."
  );
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const loadBalancerNameSchema = z.string().min(1).describe("The name of the load balancer.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-07-01.");
const expandSchema = z
  .string()
  .optional()
  .describe("Expands referenced resources ($expand query parameter).");

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = subscriptionSchema
  .extend({ resourceGroupName: resourceGroupNameSchema })
  .strict();

const loadBalancerSchema = resourceGroupSchema
  .extend({ loadBalancerName: loadBalancerNameSchema })
  .strict();

const tagsSchema = z.record(z.string()).optional().describe("Resource tags.");

/** JSON scalar accepted inside a free-form Azure property bag. */
const jsonScalarSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

/** JSON leaf: a scalar or an array of scalars. */
const jsonLeafSchema = z.union([jsonScalarSchema, z.array(jsonScalarSchema)]);

/** JSON value nested up to three levels, used for free-form property bags. */
const jsonValueSchema = z.union([jsonLeafSchema, z.record(jsonLeafSchema)]);

/** Loose Azure resource payload accepted by create/update operations. */
const resourceBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    location: z.string().optional().describe("Resource location."),
    etag: z
      .string()
      .optional()
      .describe("A unique read-only string that changes whenever the resource is updated."),
    tags: tagsSchema,
    sku: z.object({ name: z.string().optional() }).optional().describe("SKU of a load balancer."),
    properties: z
      .record(jsonValueSchema)
      .optional()
      .describe("Resource-specific properties object, forwarded verbatim."),
  })
  .strict();

const tagsBodySchema = z.object({ tags: tagsSchema }).strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const listAll = {
    name: "load_balancers_list_all",
    description: "Gets all the load balancers in a subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers",
    operationId: "LoadBalancers_ListAll",
    inputSchema: subscriptionSchema,
    handler: (input: unknown) =>
      run(subscriptionSchema, input, (parsed) =>
        client.loadBalancersListAll({
          subscriptionId: parsed.subscriptionId,
          apiVersion: parsed.apiVersion,
        })
      ),
  } satisfies McpTool<typeof subscriptionSchema>;

  const listInGroup = {
    name: "load_balancers_list",
    description: "Gets all the load balancers in a resource group.",
    method: "GET",
    path: LB_PREFIX,
    operationId: "LoadBalancers_List",
    inputSchema: resourceGroupSchema,
    handler: (input: unknown) =>
      run(resourceGroupSchema, input, (parsed) =>
        client.loadBalancersList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          apiVersion: parsed.apiVersion,
        })
      ),
  } satisfies McpTool<typeof resourceGroupSchema>;

  const remove = {
    name: "load_balancers_delete",
    description: "Deletes the specified load balancer.",
    method: "DELETE",
    path: `${LB_PREFIX}/{loadBalancerName}`,
    operationId: "LoadBalancers_Delete",
    inputSchema: loadBalancerSchema,
    handler: (input: unknown) =>
      run(loadBalancerSchema, input, async (parsed) => {
        await client.loadBalancersDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          loadBalancerName: parsed.loadBalancerName,
          apiVersion: parsed.apiVersion,
        });
        return { deleted: true, loadBalancerName: parsed.loadBalancerName };
      }),
  } satisfies McpTool<typeof loadBalancerSchema>;

  const getSchema = loadBalancerSchema.extend({ expand: expandSchema }).strict();

  const getOne = {
    name: "load_balancers_get",
    description: "Gets the specified load balancer.",
    method: "GET",
    path: `${LB_PREFIX}/{loadBalancerName}`,
    operationId: "LoadBalancers_Get",
    inputSchema: getSchema,
    handler: (input: unknown) =>
      run(getSchema, input, (parsed) =>
        client.loadBalancersGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          loadBalancerName: parsed.loadBalancerName,
          apiVersion: parsed.apiVersion,
          expand: parsed.expand,
        })
      ),
  } satisfies McpTool<typeof getSchema>;

  const updateTagsSchema = loadBalancerSchema.extend({ body: tagsBodySchema }).strict();

  const updateTags = {
    name: "load_balancers_update_tags",
    description: "Updates a load balancer tags.",
    method: "PATCH",
    path: `${LB_PREFIX}/{loadBalancerName}`,
    operationId: "LoadBalancers_UpdateTags",
    inputSchema: updateTagsSchema,
    handler: (input: unknown) =>
      run(updateTagsSchema, input, (parsed) =>
        client.loadBalancersUpdateTags(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        )
      ),
  } satisfies McpTool<typeof updateTagsSchema>;

  const createSchema = loadBalancerSchema.extend({ body: resourceBodySchema }).strict();

  const createOrUpdate = {
    name: "load_balancers_create_or_update",
    description: "Creates or updates a load balancer.",
    method: "PUT",
    path: `${LB_PREFIX}/{loadBalancerName}`,
    operationId: "LoadBalancers_CreateOrUpdate",
    inputSchema: createSchema,
    handler: (input: unknown) =>
      run(createSchema, input, (parsed) =>
        client.loadBalancersCreateOrUpdate(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        )
      ),
  } satisfies McpTool<typeof createSchema>;

  const backendPoolsList = {
    name: "load_balancer_backend_address_pools_list",
    description: "Gets all the load balancer backed address pools.",
    method: "GET",
    path: `${LB_PREFIX}/{loadBalancerName}/backendAddressPools`,
    operationId: "LoadBalancerBackendAddressPools_List",
    inputSchema: loadBalancerSchema,
    handler: (input: unknown) =>
      run(loadBalancerSchema, input, (parsed) =>
        client.loadBalancerBackendAddressPoolsList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          loadBalancerName: parsed.loadBalancerName,
          apiVersion: parsed.apiVersion,
        })
      ),
  } satisfies McpTool<typeof loadBalancerSchema>;

  const backendPoolSchema = loadBalancerSchema
    .extend({
      backendAddressPoolName: z.string().min(1).describe("The name of the backend address pool."),
    })
    .strict();

  const backendPoolGet = {
    name: "load_balancer_backend_address_pools_get",
    description: "Gets load balancer backend address pool.",
    method: "GET",
    path: `${LB_PREFIX}/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}`,
    operationId: "LoadBalancerBackendAddressPools_Get",
    inputSchema: backendPoolSchema,
    handler: (input: unknown) =>
      run(backendPoolSchema, input, (parsed) =>
        client.loadBalancerBackendAddressPoolsGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          loadBalancerName: parsed.loadBalancerName,
          backendAddressPoolName: parsed.backendAddressPoolName,
          apiVersion: parsed.apiVersion,
        })
      ),
  } satisfies McpTool<typeof backendPoolSchema>;

  const frontendList = {
    name: "load_balancer_frontend_ip_configurations_list",
    description: "Gets all the load balancer frontend IP configurations.",
    method: "GET",
    path: `${LB_PREFIX}/{loadBalancerName}/frontendIPConfigurations`,
    operationId: "LoadBalancerFrontendIPConfigurations_List",
    inputSchema: loadBalancerSchema,
    handler: (input: unknown) =>
      run(loadBalancerSchema, input, (parsed) =>
        client.loadBalancerFrontendIPConfigurationsList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          loadBalancerName: parsed.loadBalancerName,
          apiVersion: parsed.apiVersion,
        })
      ),
  } satisfies McpTool<typeof loadBalancerSchema>;

  const frontendSchema = loadBalancerSchema
    .extend({
      frontendIPConfigurationName: z.string().min(1).describe("The name of the frontend IP configuration."),
    })
    .strict();

  const frontendGet = {
    name: "load_balancer_frontend_ip_configurations_get",
    description: "Gets load balancer frontend IP configuration.",
    method: "GET",
    path: `${LB_PREFIX}/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}`,
    operationId: "LoadBalancerFrontendIPConfigurations_Get",
    inputSchema: frontendSchema,
    handler: (input: unknown) =>
      run(frontendSchema, input, (parsed) =>
        client.loadBalancerFrontendIPConfigurationsGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          loadBalancerName: parsed.loadBalancerName,
          frontendIPConfigurationName: parsed.frontendIPConfigurationName,
          apiVersion: parsed.apiVersion,
        })
      ),
  } satisfies McpTool<typeof frontendSchema>;

  const inboundList = {
    name: "inbound_nat_rules_list",
    description: "Gets all the inbound nat rules in a load balancer.",
    method: "GET",
    path: `${LB_PREFIX}/{loadBalancerName}/inboundNatRules`,
    operationId: "InboundNatRules_List",
    inputSchema: loadBalancerSchema,
    handler: (input: unknown) =>
      run(loadBalancerSchema, input, (parsed) =>
        client.inboundNatRulesList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          loadBalancerName: parsed.loadBalancerName,
          apiVersion: parsed.apiVersion,
        })
      ),
  } satisfies McpTool<typeof loadBalancerSchema>;

  const inboundSchema = loadBalancerSchema
    .extend({ inboundNatRuleName: z.string().min(1).describe("The name of the inbound nat rule.") })
    .strict();

  const inboundDelete = {
    name: "inbound_nat_rules_delete",
    description: "Deletes the specified load balancer inbound nat rule.",
    method: "DELETE",
    path: `${LB_PREFIX}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`,
    operationId: "InboundNatRules_Delete",
    inputSchema: inboundSchema,
    handler: (input: unknown) =>
      run(inboundSchema, input, async (parsed) => {
        await client.inboundNatRulesDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          loadBalancerName: parsed.loadBalancerName,
          inboundNatRuleName: parsed.inboundNatRuleName,
          apiVersion: parsed.apiVersion,
        });
        return { deleted: true, inboundNatRuleName: parsed.inboundNatRuleName };
      }),
  } satisfies McpTool<typeof inboundSchema>;

  const inboundGetSchema = inboundSchema.extend({ expand: expandSchema }).strict();

  const inboundGet = {
    name: "inbound_nat_rules_get",
    description: "Gets the specified load balancer inbound nat rule.",
    method: "GET",
    path: `${LB_PREFIX}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`,
    operationId: "InboundNatRules_Get",
    inputSchema: inboundGetSchema,
    handler: (input: unknown) =>
      run(inboundGetSchema, input, (parsed) =>
        client.inboundNatRulesGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          loadBalancerName: parsed.loadBalancerName,
          inboundNatRuleName: parsed.inboundNatRuleName,
          apiVersion: parsed.apiVersion,
          expand: parsed.expand,
        })
      ),
  } satisfies McpTool<typeof inboundGetSchema>;

  const inboundPutSchema = inboundSchema.extend({ body: resourceBodySchema }).strict();

  const inboundCreate = {
    name: "inbound_nat_rules_create_or_update",
    description: "Creates or updates a load balancer inbound nat rule.",
    method: "PUT",
    path: `${LB_PREFIX}/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`,
    operationId: "InboundNatRules_CreateOrUpdate",
    inputSchema: inboundPutSchema,
    handler: (input: unknown) =>
      run(inboundPutSchema, input, (parsed) =>
        client.inboundNatRulesCreateOrUpdate(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            inboundNatRuleName: parsed.inboundNatRuleName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        )
      ),
  } satisfies McpTool<typeof inboundPutSchema>;

  const lbRulesList = {
    name: "load_balancer_load_balancing_rules_list",
    description: "Gets all the load balancing rules in a load balancer.",
    method: "GET",
    path: `${LB_PREFIX}/{loadBalancerName}/loadBalancingRules`,
    operationId: "LoadBalancerLoadBalancingRules_List",
    inputSchema: loadBalancerSchema,
    handler: (input: unknown) =>
      run(loadBalancerSchema, input, (parsed) =>
        client.loadBalancerLoadBalancingRulesList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          loadBalancerName: parsed.loadBalancerName,
          apiVersion: parsed.apiVersion,
        })
      ),
  } satisfies McpTool<typeof loadBalancerSchema>;

  const lbRuleSchema = loadBalancerSchema
    .extend({ loadBalancingRuleName: z.string().min(1).describe("The name of the load balancing rule.") })
    .strict();

  const lbRulesGet = {
    name: "load_balancer_load_balancing_rules_get",
    description: "Gets the specified load balancer load balancing rule.",
    method: "GET",
    path: `${LB_PREFIX}/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}`,
    operationId: "LoadBalancerLoadBalancingRules_Get",
    inputSchema: lbRuleSchema,
    handler: (input: unknown) =>
      run(lbRuleSchema, input, (parsed) =>
        client.loadBalancerLoadBalancingRulesGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          loadBalancerName: parsed.loadBalancerName,
          loadBalancingRuleName: parsed.loadBalancingRuleName,
          apiVersion: parsed.apiVersion,
        })
      ),
  } satisfies McpTool<typeof lbRuleSchema>;

  const nicList = {
    name: "load_balancer_network_interfaces_list",
    description: "Gets associated load balancer network interfaces.",
    method: "GET",
    path: `${LB_PREFIX}/{loadBalancerName}/networkInterfaces`,
    operationId: "LoadBalancerNetworkInterfaces_List",
    inputSchema: loadBalancerSchema,
    handler: (input: unknown) =>
      run(loadBalancerSchema, input, (parsed) =>
        client.loadBalancerNetworkInterfacesList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          loadBalancerName: parsed.loadBalancerName,
          apiVersion: parsed.apiVersion,
        })
      ),
  } satisfies McpTool<typeof loadBalancerSchema>;

  const outboundList = {
    name: "load_balancer_outbound_rules_list",
    description: "Gets all the outbound rules in a load balancer.",
    method: "GET",
    path: `${LB_PREFIX}/{loadBalancerName}/outboundRules`,
    operationId: "LoadBalancerOutboundRules_List",
    inputSchema: loadBalancerSchema,
    handler: (input: unknown) =>
      run(loadBalancerSchema, input, (parsed) =>
        client.loadBalancerOutboundRulesList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          loadBalancerName: parsed.loadBalancerName,
          apiVersion: parsed.apiVersion,
        })
      ),
  } satisfies McpTool<typeof loadBalancerSchema>;

  const outboundSchema = loadBalancerSchema
    .extend({ outboundRuleName: z.string().min(1).describe("The name of the outbound rule.") })
    .strict();

  const outboundGet = {
    name: "load_balancer_outbound_rules_get",
    description: "Gets the specified load balancer outbound rule.",
    method: "GET",
    path: `${LB_PREFIX}/{loadBalancerName}/outboundRules/{outboundRuleName}`,
    operationId: "LoadBalancerOutboundRules_Get",
    inputSchema: outboundSchema,
    handler: (input: unknown) =>
      run(outboundSchema, input, (parsed) =>
        client.loadBalancerOutboundRulesGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          loadBalancerName: parsed.loadBalancerName,
          outboundRuleName: parsed.outboundRuleName,
          apiVersion: parsed.apiVersion,
        })
      ),
  } satisfies McpTool<typeof outboundSchema>;

  const probesList = {
    name: "load_balancer_probes_list",
    description: "Gets all the load balancer probes.",
    method: "GET",
    path: `${LB_PREFIX}/{loadBalancerName}/probes`,
    operationId: "LoadBalancerProbes_List",
    inputSchema: loadBalancerSchema,
    handler: (input: unknown) =>
      run(loadBalancerSchema, input, (parsed) =>
        client.loadBalancerProbesList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          loadBalancerName: parsed.loadBalancerName,
          apiVersion: parsed.apiVersion,
        })
      ),
  } satisfies McpTool<typeof loadBalancerSchema>;

  const probeSchema = loadBalancerSchema
    .extend({ probeName: z.string().min(1).describe("The name of the probe.") })
    .strict();

  const probeGet = {
    name: "load_balancer_probes_get",
    description: "Gets load balancer probe.",
    method: "GET",
    path: `${LB_PREFIX}/{loadBalancerName}/probes/{probeName}`,
    operationId: "LoadBalancerProbes_Get",
    inputSchema: probeSchema,
    handler: (input: unknown) =>
      run(probeSchema, input, (parsed) =>
        client.loadBalancerProbesGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          loadBalancerName: parsed.loadBalancerName,
          probeName: parsed.probeName,
          apiVersion: parsed.apiVersion,
        })
      ),
  } satisfies McpTool<typeof probeSchema>;

  return [
    listAll,
    listInGroup,
    remove,
    getOne,
    updateTags,
    createOrUpdate,
    backendPoolsList,
    backendPoolGet,
    frontendList,
    frontendGet,
    inboundList,
    inboundDelete,
    inboundGet,
    inboundCreate,
    lbRulesList,
    lbRulesGet,
    nicList,
    outboundList,
    outboundGet,
    probesList,
    probeGet,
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
