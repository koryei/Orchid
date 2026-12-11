import { z } from "zod";
import {
  ApiError,
  LOAD_BALANCER_PATH,
  OrchidClient,
  RESOURCE_GROUP_LOAD_BALANCERS_PATH,
  SUBSCRIPTION_LOAD_BALANCERS_PATH,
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
  type LoadBalancerProbeListResult,
  type LoadBalancerPropertiesFormat,
  type LoadBalancingRule,
  type NetworkInterfaceListResult,
  type Probe,
  type TagsObject,
} from "./client";
import { DANGEROUS_KEYS, guardInput, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Azure Network Load Balancer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2017-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}[0-9a-zA-Z-]*$/)
  .optional()
  .describe("Client API version override (defaults to 2017-09-01).");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group.");

const loadBalancerNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the load balancer.");

const childNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the child resource inside the load balancer.");

const expandSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[-\w.,()]+$/)
  .optional()
  .describe("Expands referenced resources.");

const tagsSchema = z
  .record(z.string().max(256))
  .refine((tags) => Object.keys(tags).every((key) => !DANGEROUS_KEYS.has(key) && key.length <= 512), {
    message: "tags contains an unsafe key",
  })
  .describe("Resource tags.");

const subscriptionInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const loadBalancerInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const expandableLoadBalancerInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const childInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    name: childNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const expandableChildInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    name: childNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function isPlainObject(value: unknown): boolean {
  return typeof value === "object" && value !== null;
}

const propertiesSchema = z.custom<LoadBalancerPropertiesFormat>(isPlainObject, {
  message: "properties must be an object",
});

const loadBalancerBody = z
  .object({
    id: z.string().max(2048).optional().describe("Resource ID."),
    location: z.string().min(1).max(128).describe("Resource location."),
    name: z.string().max(128).optional().describe("Resource name."),
    tags: tagsSchema.optional(),
    type: z.string().max(128).optional().describe("Resource type."),
    etag: z.string().max(128).optional(),
    sku: z
      .object({ name: z.enum(["Basic", "Standard"]).optional() })
      .strict()
      .optional()
      .describe("SKU of the load balancer."),
    properties: propertiesSchema.optional(),
  })
  .strict();

const inboundNatRuleBody = z
  .object({
    id: z.string().max(2048).optional().describe("Resource ID."),
    name: z.string().max(128).optional(),
    etag: z.string().max(128).optional(),
    properties: z.custom<InboundNatRule["properties"]>(isPlainObject).optional(),
  })
  .strict();

const tagsInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    tags: tagsSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createLoadBalancerInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    loadBalancer: loadBalancerBody,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createInboundNatRuleInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    name: childNameSchema,
    inboundNatRule: inboundNatRuleBody,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw, []);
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
  const problem = guardInput(input);
  if (problem !== null) {
    return { content: [{ type: "text", text: problem }], isError: true };
  }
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
      path: SUBSCRIPTION_LOAD_BALANCERS_PATH,
      operationId: "LoadBalancers_ListAll",
      inputSchema: subscriptionInput,
      handler: (input) =>
        run(subscriptionInput, input, async (parsed): Promise<LoadBalancerListResult> =>
          client.listAllLoadBalancers({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "load_balancers_list",
      description: "Gets all the load balancers in a resource group.",
      method: "GET",
      path: RESOURCE_GROUP_LOAD_BALANCERS_PATH,
      operationId: "LoadBalancers_List",
      inputSchema: resourceGroupInput,
      handler: (input) =>
        run(resourceGroupInput, input, async (parsed): Promise<LoadBalancerListResult> =>
          client.listLoadBalancers(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "load_balancers_delete",
      description: "Deletes the specified load balancer.",
      method: "DELETE",
      path: LOAD_BALANCER_PATH,
      operationId: "LoadBalancers_Delete",
      inputSchema: loadBalancerInput,
      handler: (input) =>
        run(loadBalancerInput, input, async (parsed): Promise<null> => {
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
      inputSchema: expandableLoadBalancerInput,
      handler: (input) =>
        run(expandableLoadBalancerInput, input, async (parsed): Promise<LoadBalancer> =>
          client.getLoadBalancer(
            { resourceGroupName: parsed.resourceGroupName, loadBalancerName: parsed.loadBalancerName },
            { apiVersion: parsed.apiVersion, expand: parsed.expand }
          )
        ),
    },
    {
      name: "load_balancers_update_tags",
      description: "Updates a load balancer tags.",
      method: "PATCH",
      path: LOAD_BALANCER_PATH,
      operationId: "LoadBalancers_UpdateTags",
      inputSchema: tagsInput,
      handler: (input) =>
        run(tagsInput, input, async (parsed): Promise<LoadBalancer> => {
          const body: TagsObject = { tags: parsed.tags };
          return client.updateLoadBalancerTags(
            { resourceGroupName: parsed.resourceGroupName, loadBalancerName: parsed.loadBalancerName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "load_balancers_create_or_update",
      description: "Creates or updates a load balancer.",
      method: "PUT",
      path: LOAD_BALANCER_PATH,
      operationId: "LoadBalancers_CreateOrUpdate",
      inputSchema: createLoadBalancerInput,
      handler: (input) =>
        run(createLoadBalancerInput, input, async (parsed): Promise<LoadBalancer> => {
          const body: LoadBalancer = parsed.loadBalancer;
          return client.createOrUpdateLoadBalancer(
            { resourceGroupName: parsed.resourceGroupName, loadBalancerName: parsed.loadBalancerName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "load_balancer_backend_address_pools_list",
      description: "Gets all the load balancer backend address pools.",
      method: "GET",
      path: `${LOAD_BALANCER_PATH}/backendAddressPools`,
      operationId: "LoadBalancerBackendAddressPools_List",
      inputSchema: loadBalancerInput,
      handler: (input) =>
        run(loadBalancerInput, input, async (parsed): Promise<LoadBalancerBackendAddressPoolListResult> =>
          client.listBackendAddressPools(
            { resourceGroupName: parsed.resourceGroupName, loadBalancerName: parsed.loadBalancerName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "load_balancer_backend_address_pools_get",
      description: "Gets load balancer backend address pool.",
      method: "GET",
      path: `${LOAD_BALANCER_PATH}/backendAddressPools/{backendAddressPoolName}`,
      operationId: "LoadBalancerBackendAddressPools_Get",
      inputSchema: childInput,
      handler: (input) =>
        run(childInput, input, async (parsed): Promise<BackendAddressPool> =>
          client.getBackendAddressPool(
            {
              resourceGroupName: parsed.resourceGroupName,
              loadBalancerName: parsed.loadBalancerName,
              name: parsed.name,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_list",
      description: "Gets all the load balancer frontend IP configurations.",
      method: "GET",
      path: `${LOAD_BALANCER_PATH}/frontendIPConfigurations`,
      operationId: "LoadBalancerFrontendIPConfigurations_List",
      inputSchema: loadBalancerInput,
      handler: (input) =>
        run(
          loadBalancerInput,
          input,
          async (parsed): Promise<LoadBalancerFrontendIPConfigurationListResult> =>
            client.listFrontendIPConfigurations(
              { resourceGroupName: parsed.resourceGroupName, loadBalancerName: parsed.loadBalancerName },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_get",
      description: "Gets load balancer frontend IP configuration.",
      method: "GET",
      path: `${LOAD_BALANCER_PATH}/frontendIPConfigurations/{frontendIPConfigurationName}`,
      operationId: "LoadBalancerFrontendIPConfigurations_Get",
      inputSchema: childInput,
      handler: (input) =>
        run(childInput, input, async (parsed): Promise<FrontendIPConfiguration> =>
          client.getFrontendIPConfiguration(
            {
              resourceGroupName: parsed.resourceGroupName,
              loadBalancerName: parsed.loadBalancerName,
              name: parsed.name,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "inbound_nat_rules_list",
      description: "Gets all the inbound nat rules in a load balancer.",
      method: "GET",
      path: `${LOAD_BALANCER_PATH}/inboundNatRules`,
      operationId: "InboundNatRules_List",
      inputSchema: loadBalancerInput,
      handler: (input) =>
        run(loadBalancerInput, input, async (parsed): Promise<InboundNatRuleListResult> =>
          client.listInboundNatRules(
            { resourceGroupName: parsed.resourceGroupName, loadBalancerName: parsed.loadBalancerName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "inbound_nat_rules_delete",
      description: "Deletes the specified load balancer inbound nat rule.",
      method: "DELETE",
      path: `${LOAD_BALANCER_PATH}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_Delete",
      inputSchema: childInput,
      handler: (input) =>
        run(childInput, input, async (parsed): Promise<null> => {
          await client.deleteInboundNatRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              loadBalancerName: parsed.loadBalancerName,
              name: parsed.name,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "inbound_nat_rules_get",
      description: "Gets the specified load balancer inbound nat rule.",
      method: "GET",
      path: `${LOAD_BALANCER_PATH}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_Get",
      inputSchema: expandableChildInput,
      handler: (input) =>
        run(expandableChildInput, input, async (parsed): Promise<InboundNatRule> =>
          client.getInboundNatRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              loadBalancerName: parsed.loadBalancerName,
              name: parsed.name,
            },
            { apiVersion: parsed.apiVersion, expand: parsed.expand }
          )
        ),
    },
    {
      name: "inbound_nat_rules_create_or_update",
      description: "Creates or updates a load balancer inbound nat rule.",
      method: "PUT",
      path: `${LOAD_BALANCER_PATH}/inboundNatRules/{inboundNatRuleName}`,
      operationId: "InboundNatRules_CreateOrUpdate",
      inputSchema: createInboundNatRuleInput,
      handler: (input) =>
        run(createInboundNatRuleInput, input, async (parsed): Promise<InboundNatRule> => {
          const body: InboundNatRule = parsed.inboundNatRule;
          return client.createOrUpdateInboundNatRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              loadBalancerName: parsed.loadBalancerName,
              name: parsed.name,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "load_balancer_load_balancing_rules_list",
      description: "Gets all the load balancing rules in a load balancer.",
      method: "GET",
      path: `${LOAD_BALANCER_PATH}/loadBalancingRules`,
      operationId: "LoadBalancerLoadBalancingRules_List",
      inputSchema: loadBalancerInput,
      handler: (input) =>
        run(loadBalancerInput, input, async (parsed): Promise<LoadBalancerLoadBalancingRuleListResult> =>
          client.listLoadBalancingRules(
            { resourceGroupName: parsed.resourceGroupName, loadBalancerName: parsed.loadBalancerName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_get",
      description: "Gets the specified load balancer load balancing rule.",
      method: "GET",
      path: `${LOAD_BALANCER_PATH}/loadBalancingRules/{loadBalancingRuleName}`,
      operationId: "LoadBalancerLoadBalancingRules_Get",
      inputSchema: childInput,
      handler: (input) =>
        run(childInput, input, async (parsed): Promise<LoadBalancingRule> =>
          client.getLoadBalancingRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              loadBalancerName: parsed.loadBalancerName,
              name: parsed.name,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "load_balancer_network_interfaces_list",
      description: "Gets associated load balancer network interfaces.",
      method: "GET",
      path: `${LOAD_BALANCER_PATH}/networkInterfaces`,
      operationId: "LoadBalancerNetworkInterfaces_List",
      inputSchema: loadBalancerInput,
      handler: (input) =>
        run(loadBalancerInput, input, async (parsed): Promise<NetworkInterfaceListResult> =>
          client.listNetworkInterfaces(
            { resourceGroupName: parsed.resourceGroupName, loadBalancerName: parsed.loadBalancerName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "load_balancer_probes_list",
      description: "Gets all the load balancer probes.",
      method: "GET",
      path: `${LOAD_BALANCER_PATH}/probes`,
      operationId: "LoadBalancerProbes_List",
      inputSchema: loadBalancerInput,
      handler: (input) =>
        run(loadBalancerInput, input, async (parsed): Promise<LoadBalancerProbeListResult> =>
          client.listProbes(
            { resourceGroupName: parsed.resourceGroupName, loadBalancerName: parsed.loadBalancerName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "load_balancer_probes_get",
      description: "Gets load balancer probe.",
      method: "GET",
      path: `${LOAD_BALANCER_PATH}/probes/{probeName}`,
      operationId: "LoadBalancerProbes_Get",
      inputSchema: childInput,
      handler: (input) =>
        run(childInput, input, async (parsed): Promise<Probe> =>
          client.getProbe(
            {
              resourceGroupName: parsed.resourceGroupName,
              loadBalancerName: parsed.loadBalancerName,
              name: parsed.name,
            },
            { apiVersion: parsed.apiVersion }
          )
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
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
