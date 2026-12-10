import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure LoadBalancer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-loadbalancer-2018-02-01-swagger";
const SERVER_VERSION = "2018.2.1";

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
  .describe("Client API version; defaults to 2018-02-01 when omitted.");
const expand = z.string().optional().describe("Expands referenced resources.");
const tagsBody = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict()
  .describe("Tags object for patch operations.");
const resourceBody = z
  .record(z.unknown())
  .describe("Resource payload as defined by the load balancer schema.");
const inboundNatRuleName = z.string().min(1).describe("The name of the inbound nat rule.");
const childName = z.string().min(1).describe("The name of the child load balancer resource.");

const listAllSchema = z.object({ subscriptionId, apiVersion }).strict();
const listSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const byNameSchema = z.object({ subscriptionId, resourceGroupName, loadBalancerName, apiVersion }).strict();
const getSchema = z
  .object({ subscriptionId, resourceGroupName, loadBalancerName, expand, apiVersion })
  .strict();
const tagsSchema = z
  .object({ subscriptionId, resourceGroupName, loadBalancerName, body: tagsBody, apiVersion })
  .strict();
const putSchema = z
  .object({ subscriptionId, resourceGroupName, loadBalancerName, body: resourceBody, apiVersion })
  .strict();
const childByNameSchema = z
  .object({ subscriptionId, resourceGroupName, loadBalancerName, childName, apiVersion })
  .strict();
const natRuleGetSchema = z
  .object({ subscriptionId, resourceGroupName, loadBalancerName, inboundNatRuleName, expand, apiVersion })
  .strict();
const natRuleDeleteSchema = z
  .object({ subscriptionId, resourceGroupName, loadBalancerName, inboundNatRuleName, apiVersion })
  .strict();
const natRulePutSchema = z
  .object({ subscriptionId, resourceGroupName, loadBalancerName, inboundNatRuleName, body: resourceBody, apiVersion })
  .strict();

function queryOf(input: { readonly apiVersion?: string }): Record<string, string | undefined> {
  return { "api-version": input.apiVersion };
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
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

function spec(index: number): { readonly method: string; readonly path: string; readonly operationId: string } {
  const entry = SDK_ENDPOINTS[index];
  if (!entry) {
    throw new Error(`Missing SDK endpoint at index ${index}`);
  }
  return entry;
}

function callPath(
  client: OrchidClient,
  index: number,
  pathParams: Record<string, string>,
  query: Record<string, string | undefined>,
  body?: unknown
): Promise<unknown> {
  const entry = spec(index);
  return client.callOperation(entry.method, entry.path, pathParams, query, body);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "load_balancers_list_all",
      description: "Gets all the load balancers in a subscription.",
      method: spec(0).method,
      path: spec(0).path,
      operationId: spec(0).operationId,
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (p) =>
          callPath(client, 0, { subscriptionId: p.subscriptionId }, queryOf(p))
        ),
    },
    {
      name: "load_balancers_list",
      description: "Gets all the load balancers in a resource group.",
      method: spec(1).method,
      path: spec(1).path,
      operationId: spec(1).operationId,
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (p) =>
          callPath(
            client,
            1,
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
            queryOf(p)
          )
        ),
    },
    {
      name: "load_balancers_delete",
      description: "Deletes the specified load balancer.",
      method: spec(2).method,
      path: spec(2).path,
      operationId: spec(2).operationId,
      inputSchema: byNameSchema,
      handler: (input) =>
        run(byNameSchema, input, async (p) =>
          callPath(
            client,
            2,
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
            },
            queryOf(p)
          )
        ),
    },
    {
      name: "load_balancers_get",
      description: "Gets the specified load balancer.",
      method: spec(3).method,
      path: spec(3).path,
      operationId: spec(3).operationId,
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (p) =>
          callPath(
            client,
            3,
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
            },
            { ...queryOf(p), $expand: p.expand }
          )
        ),
    },
    {
      name: "load_balancers_update_tags",
      description: "Updates a load balancer tags.",
      method: spec(4).method,
      path: spec(4).path,
      operationId: spec(4).operationId,
      inputSchema: tagsSchema,
      handler: (input) =>
        run(tagsSchema, input, async (p) =>
          callPath(
            client,
            4,
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
            },
            queryOf(p),
            p.body
          )
        ),
    },
    {
      name: "load_balancers_create_or_update",
      description: "Creates or updates a load balancer.",
      method: spec(5).method,
      path: spec(5).path,
      operationId: spec(5).operationId,
      inputSchema: putSchema,
      handler: (input) =>
        run(putSchema, input, async (p) =>
          callPath(
            client,
            5,
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
            },
            queryOf(p),
            p.body
          )
        ),
    },
    {
      name: "load_balancer_backend_address_pools_list",
      description: "Gets all the load balancer backed address pools.",
      method: spec(6).method,
      path: spec(6).path,
      operationId: spec(6).operationId,
      inputSchema: byNameSchema,
      handler: (input) =>
        run(byNameSchema, input, async (p) =>
          callPath(
            client,
            6,
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
            },
            queryOf(p)
          )
        ),
    },
    {
      name: "load_balancer_backend_address_pools_get",
      description: "Gets load balancer backend address pool.",
      method: spec(7).method,
      path: spec(7).path,
      operationId: spec(7).operationId,
      inputSchema: childByNameSchema,
      handler: (input) =>
        run(childByNameSchema, input, async (p) =>
          callPath(
            client,
            7,
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
              backendAddressPoolName: p.childName,
            },
            queryOf(p)
          )
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_list",
      description: "Gets all the load balancer frontend IP configurations.",
      method: spec(8).method,
      path: spec(8).path,
      operationId: spec(8).operationId,
      inputSchema: byNameSchema,
      handler: (input) =>
        run(byNameSchema, input, async (p) =>
          callPath(
            client,
            8,
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
            },
            queryOf(p)
          )
        ),
    },
    {
      name: "load_balancer_frontend_ip_configurations_get",
      description: "Gets load balancer frontend IP configuration.",
      method: spec(9).method,
      path: spec(9).path,
      operationId: spec(9).operationId,
      inputSchema: childByNameSchema,
      handler: (input) =>
        run(childByNameSchema, input, async (p) =>
          callPath(
            client,
            9,
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
              frontendIPConfigurationName: p.childName,
            },
            queryOf(p)
          )
        ),
    },
    {
      name: "inbound_nat_rules_list",
      description: "Gets all the inbound nat rules in a load balancer.",
      method: spec(10).method,
      path: spec(10).path,
      operationId: spec(10).operationId,
      inputSchema: byNameSchema,
      handler: (input) =>
        run(byNameSchema, input, async (p) =>
          callPath(
            client,
            10,
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
            },
            queryOf(p)
          )
        ),
    },
    {
      name: "inbound_nat_rules_delete",
      description: "Deletes the specified load balancer inbound nat rule.",
      method: spec(11).method,
      path: spec(11).path,
      operationId: spec(11).operationId,
      inputSchema: natRuleDeleteSchema,
      handler: (input) =>
        run(natRuleDeleteSchema, input, async (p) =>
          callPath(
            client,
            11,
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
              inboundNatRuleName: p.inboundNatRuleName,
            },
            queryOf(p)
          )
        ),
    },
    {
      name: "inbound_nat_rules_get",
      description: "Gets the specified load balancer inbound nat rule.",
      method: spec(12).method,
      path: spec(12).path,
      operationId: spec(12).operationId,
      inputSchema: natRuleGetSchema,
      handler: (input) =>
        run(natRuleGetSchema, input, async (p) =>
          callPath(
            client,
            12,
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
              inboundNatRuleName: p.inboundNatRuleName,
            },
            { ...queryOf(p), $expand: p.expand }
          )
        ),
    },
    {
      name: "inbound_nat_rules_create_or_update",
      description: "Creates or updates a load balancer inbound nat rule.",
      method: spec(13).method,
      path: spec(13).path,
      operationId: spec(13).operationId,
      inputSchema: natRulePutSchema,
      handler: (input) =>
        run(natRulePutSchema, input, async (p) =>
          callPath(
            client,
            13,
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
              inboundNatRuleName: p.inboundNatRuleName,
            },
            queryOf(p),
            p.body
          )
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_list",
      description: "Gets all the load balancing rules in a load balancer.",
      method: spec(14).method,
      path: spec(14).path,
      operationId: spec(14).operationId,
      inputSchema: byNameSchema,
      handler: (input) =>
        run(byNameSchema, input, async (p) =>
          callPath(
            client,
            14,
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
            },
            queryOf(p)
          )
        ),
    },
    {
      name: "load_balancer_load_balancing_rules_get",
      description: "Gets the specified load balancer load balancing rule.",
      method: spec(15).method,
      path: spec(15).path,
      operationId: spec(15).operationId,
      inputSchema: childByNameSchema,
      handler: (input) =>
        run(childByNameSchema, input, async (p) =>
          callPath(
            client,
            15,
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
              loadBalancingRuleName: p.childName,
            },
            queryOf(p)
          )
        ),
    },
    {
      name: "load_balancer_network_interfaces_list",
      description: "Gets associated load balancer network interfaces.",
      method: spec(16).method,
      path: spec(16).path,
      operationId: spec(16).operationId,
      inputSchema: byNameSchema,
      handler: (input) =>
        run(byNameSchema, input, async (p) =>
          callPath(
            client,
            16,
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
            },
            queryOf(p)
          )
        ),
    },
    {
      name: "load_balancer_probes_list",
      description: "Gets all the load balancer probes.",
      method: spec(17).method,
      path: spec(17).path,
      operationId: spec(17).operationId,
      inputSchema: byNameSchema,
      handler: (input) =>
        run(byNameSchema, input, async (p) =>
          callPath(
            client,
            17,
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
            },
            queryOf(p)
          )
        ),
    },
    {
      name: "load_balancer_probes_get",
      description: "Gets load balancer probe.",
      method: spec(18).method,
      path: spec(18).path,
      operationId: spec(18).operationId,
      inputSchema: childByNameSchema,
      handler: (input) =>
        run(childByNameSchema, input, async (p) =>
          callPath(
            client,
            18,
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              loadBalancerName: p.loadBalancerName,
              probeName: p.childName,
            },
            queryOf(p)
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
