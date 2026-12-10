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

/** Semantic MCP server exposing every operation of the load balancers API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2016-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_LOAD_BALANCERS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers";
const GROUP_LOAD_BALANCERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const NAMED_LOAD_BALANCER = `${GROUP_LOAD_BALANCERS}/{loadBalancerName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group.");

const loadBalancerNameSchema = z.string().min(1).describe("The name of the load balancer.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2016-09-01");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID.") })
  .describe("Reference to another Azure resource by id.");

const loadBalancerSchema: z.ZodType<LoadBalancer> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        frontendIPConfigurations: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              etag: z.string().optional(),
              properties: z
                .object({
                  privateIPAddress: z.string().optional(),
                  privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
                  provisioningState: z.string().optional(),
                  publicIPAddress: subResourceSchema.optional(),
                  subnet: subResourceSchema.optional(),
                })
                .optional(),
            })
          )
          .optional(),
        backendAddressPools: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              etag: z.string().optional(),
              properties: z
                .object({
                  provisioningState: z.string().optional(),
                })
                .optional(),
            })
          )
          .optional(),
        loadBalancingRules: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              etag: z.string().optional(),
              properties: z
                .object({
                  protocol: z.enum(["Udp", "Tcp"]),
                  frontendPort: z.number().int(),
                  backendPort: z.number().int().optional(),
                  enableFloatingIP: z.boolean().optional(),
                  idleTimeoutInMinutes: z.number().int().optional(),
                  loadDistribution: z.enum(["Default", "SourceIP", "SourceIPProtocol"]).optional(),
                  provisioned: z.boolean().optional(),
                  provisioningState: z.string().optional(),
                  frontendIPConfiguration: subResourceSchema.optional(),
                  backendAddressPool: subResourceSchema.optional(),
                  probe: subResourceSchema.optional(),
                })
                .optional(),
            })
          )
          .optional(),
        probes: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              etag: z.string().optional(),
              properties: z
                .object({
                  protocol: z.enum(["Http", "Tcp"]),
                  port: z.number().int(),
                  intervalInSeconds: z.number().int().optional(),
                  numberOfProbes: z.number().int().optional(),
                  requestPath: z.string().optional(),
                  provisioningState: z.string().optional(),
                })
                .optional(),
            })
          )
          .optional(),
        inboundNatRules: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              etag: z.string().optional(),
              properties: z
                .object({
                  protocol: z.enum(["Udp", "Tcp"]).optional(),
                  frontendPort: z.number().int().optional(),
                  backendPort: z.number().int().optional(),
                  enableFloatingIP: z.boolean().optional(),
                  idleTimeoutInMinutes: z.number().int().optional(),
                  provisioningState: z.string().optional(),
                  frontendIPConfiguration: subResourceSchema.optional(),
                })
                .optional(),
            })
          )
          .optional(),
        inboundNatPools: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              etag: z.string().optional(),
              properties: z
                .object({
                  protocol: z.enum(["Udp", "Tcp"]),
                  frontendPortRangeStart: z.number().int(),
                  frontendPortRangeEnd: z.number().int(),
                  backendPort: z.number().int(),
                  provisioningState: z.string().optional(),
                })
                .optional(),
            })
          )
          .optional(),
        outboundNatRules: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              etag: z.string().optional(),
              properties: z
                .object({
                  allocatedOutboundPorts: z.number().int().optional(),
                  provisioningState: z.string().optional(),
                  backendAddressPool: subResourceSchema,
                })
                .optional(),
            })
          )
          .optional(),
      })
      .optional(),
  })
  .describe("LoadBalancer resource");

const listAllSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    apiVersion: apiVersionSchema,
    expand: z.string().optional().describe("Expands referenced resources (query parameter $expand)."),
  })
  .strict();

const deleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    loadBalancerName: loadBalancerNameSchema,
    apiVersion: apiVersionSchema,
    body: loadBalancerSchema,
  })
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "load_balancers_list_all",
      description: `Gets all the load balancers in a subscription from GET ${SUBSCRIPTION_LOAD_BALANCERS}.`,
      method: "GET",
      path: SUBSCRIPTION_LOAD_BALANCERS,
      operationId: "LoadBalancers_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<LoadBalancerListResult> =>
          client.loadBalancersListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancers_list",
      description: `Gets all the load balancers in a resource group from GET ${GROUP_LOAD_BALANCERS}.`,
      method: "GET",
      path: GROUP_LOAD_BALANCERS,
      operationId: "LoadBalancers_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<LoadBalancerListResult> =>
          client.loadBalancersList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "load_balancers_get",
      description: `Gets the specified load balancer from GET ${NAMED_LOAD_BALANCER}.`,
      method: "GET",
      path: NAMED_LOAD_BALANCER,
      operationId: "LoadBalancers_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<LoadBalancer> =>
          client.loadBalancersGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "load_balancers_create_or_update",
      description: `Creates or updates a load balancer via PUT ${NAMED_LOAD_BALANCER}.`,
      method: "PUT",
      path: NAMED_LOAD_BALANCER,
      operationId: "LoadBalancers_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<LoadBalancer> =>
          client.loadBalancersCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "load_balancers_delete",
      description: `Deletes the specified load balancer via DELETE ${NAMED_LOAD_BALANCER}.`,
      method: "DELETE",
      path: NAMED_LOAD_BALANCER,
      operationId: "LoadBalancers_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.loadBalancersDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            loadBalancerName: parsed.loadBalancerName,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true, loadBalancerName: parsed.loadBalancerName };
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
