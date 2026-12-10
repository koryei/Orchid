/**
 * Semantic MCP server for the Elastic Load Balancing (Classic) API,
 * version 2012-06-01.
 *
 * Every (METHOD, path) pair in the OpenAPI document is exposed as one MCP tool
 * with a strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ElasticLoadBalancingClient,
  OPERATIONS,
  type OperationName,
  type QueryParams,
} from "./client";

/** Scalar or list-of-scalars value accepted for one AWS Query parameter. */
const paramValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string(), z.number(), z.boolean()])),
]);

/** Strict input shared by every Elastic Load Balancing tool. */
export const toolInputSchema = z
  .object({
    params: z
      .record(z.string(), paramValueSchema)
      .optional()
      .describe(
        "AWS Query parameters for the action (for example LoadBalancerName, LoadBalancerNames, Listeners, Tags, Marker, PageSize). Arrays are sent as Name.member.N."
      ),
    headers: z
      .record(z.string(), z.string())
      .optional()
      .describe("Extra HTTP headers, for example a pre-signed Authorization header."),
  })
  .strict();

/** Parsed input for one Elastic Load Balancing tool. */
export type ToolInput = z.infer<typeof toolInputSchema>;

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operation: OperationName;
  readonly inputSchema: typeof toolInputSchema;
  readonly handler: (input: unknown, client?: ElasticLoadBalancingClient) => Promise<unknown>;
}

const SUMMARIES: Record<OperationName, string> = {
  AddTags: "Add tags to a Classic Load Balancer (maximum of 10 tags).",
  ApplySecurityGroupsToLoadBalancer: "Associate security groups with a load balancer in a VPC.",
  AttachLoadBalancerToSubnets: "Add subnets to the configured subnets of a load balancer.",
  ConfigureHealthCheck: "Configure the health check settings of a load balancer.",
  CreateAppCookieStickinessPolicy: "Create an application-controlled session stickiness policy.",
  CreateLBCookieStickinessPolicy: "Create a duration-based session stickiness policy.",
  CreateLoadBalancer: "Create a Classic Load Balancer with listeners and optional subnets.",
  CreateLoadBalancerListeners: "Create one or more listeners for a load balancer.",
  CreateLoadBalancerPolicy: "Create a policy with attributes for a load balancer.",
  DeleteLoadBalancer: "Delete a Classic Load Balancer.",
  DeleteLoadBalancerListeners: "Delete listeners from a load balancer by client port.",
  DeleteLoadBalancerPolicy: "Delete an unused policy from a load balancer.",
  DeregisterInstancesFromLoadBalancer: "Deregister EC2 instances from a load balancer.",
  DescribeAccountLimits: "Describe the Elastic Load Balancing resource limits of the account.",
  DescribeInstanceHealth: "Describe the health state of instances behind a load balancer.",
  DescribeLoadBalancerAttributes: "Describe the attributes of a load balancer.",
  DescribeLoadBalancerPolicies: "Describe load balancer policies or the sample policies.",
  DescribeLoadBalancerPolicyTypes: "Describe the available policy types.",
  DescribeLoadBalancers: "Describe the load balancers, optionally by name.",
  DescribeTags: "Describe the tags associated with load balancers.",
  DetachLoadBalancerFromSubnets: "Remove subnets from the configured subnets of a load balancer.",
  DisableAvailabilityZonesForLoadBalancer: "Remove Availability Zones from a load balancer.",
  EnableAvailabilityZonesForLoadBalancer: "Add Availability Zones to a load balancer.",
  ModifyLoadBalancerAttributes: "Modify attributes such as access logs or connection draining.",
  RegisterInstancesWithLoadBalancer: "Register EC2 instances with a load balancer.",
  RemoveTags: "Remove tags from a load balancer by tag key.",
  SetLoadBalancerListenerSSLCertificate: "Set the SSL certificate of a listener port.",
  SetLoadBalancerPoliciesForBackendServer: "Replace the policies of an instance port.",
  SetLoadBalancerPoliciesOfListener: "Replace the policies of a listener port.",
};

let sharedClient: ElasticLoadBalancingClient | null = null;

/** Lazily created default client used when a handler is given no explicit one. */
export function getSharedClient(): ElasticLoadBalancingClient {
  if (sharedClient === null) {
    sharedClient = new ElasticLoadBalancingClient();
  }
  return sharedClient;
}

function defineTool(operation: OperationName, method: "GET" | "POST"): McpTool {
  return {
    name: method === "POST" ? operation : `${operation}ViaGet`,
    description: `${SUMMARIES[operation]} Sends ${method} to /#Action=${operation} with Version 2012-06-01.`,
    method,
    path: `/#Action=${operation}`,
    operation,
    inputSchema: toolInputSchema,
    handler: (input: unknown, client?: ElasticLoadBalancingClient): Promise<unknown> => {
      const parsed = toolInputSchema.parse(input);
      const active = client ?? getSharedClient();
      const params: QueryParams = { ...(parsed.params ?? {}) };
      return active.call(operation, params, {
        method,
        headers: parsed.headers,
      });
    },
  };
}

/** Every MCP tool exposed by this server, one per (METHOD, path) pair. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.flatMap((operation) => [
  defineTool(operation, "GET"),
  defineTool(operation, "POST"),
]);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: unknown,
  client?: ElasticLoadBalancingClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: typeof toolInputSchema;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
