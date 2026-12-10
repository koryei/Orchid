/**
 * Semantic MCP server for Amazon S3 on Outposts (2017-07-25).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client. Required request fields are enforced; additional AWS parameters are
 * forwarded unchanged.
 */
import { z } from "zod";
import { S3OutpostsClient, type JsonObject } from "./client";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: S3OutpostsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: S3OutpostsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly run: (input: z.infer<S>, client: S3OutpostsClient) => Promise<unknown>;
}

let sharedClient: S3OutpostsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): S3OutpostsClient {
  if (sharedClient === null) {
    sharedClient = new S3OutpostsClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: S3OutpostsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input);
      const active = client ?? getSharedClient();
      return spec.run(parsed, active);
    },
  };
}

const outpostIdSchema = z
  .string()
  .regex(/^(op-[a-f0-9]{17}|\d{12}|ec2)$/, "Must be an Outpost ID, a 12-digit account ID or ec2.")
  .describe("The ID of the Outposts.");

const subnetIdSchema = z
  .string()
  .regex(/^subnet-([0-9a-f]{8}|[0-9a-f]{17})$/, "Must be a subnet ID.")
  .describe("The ID of the subnet in the selected VPC.");

const securityGroupIdSchema = z
  .string()
  .regex(/^sg-([0-9a-f]{8}|[0-9a-f]{17})$/, "Must be a security group ID.")
  .describe("The ID of the security group to use with the endpoint.");

const endpointIdSchema = z
  .string()
  .regex(/^[a-zA-Z0-9]{19}$/, "Must be a 19-character alphanumeric endpoint ID.")
  .describe("The ID of the endpoint.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^[A-Za-z0-9+:/=?#_-]+$/, "Must be a valid pagination token.")
  .optional()
  .describe("Token returned by a previous request to retrieve the next page of results.");

const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(100)
  .optional()
  .describe("The maximum number of results to return in the response.");

/**
 * The spec declares `MaxResults`/`NextToken` both as numeric/patterned query
 * parameters and as plain string query aliases.
 */
const pageQueryFields = {
  MaxResults: z
    .string()
    .optional()
    .describe("Pagination limit sent as the MaxResults query parameter."),
  NextToken: z
    .string()
    .optional()
    .describe("Pagination token sent as the NextToken query parameter."),
};

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateEndpoint",
    description: "Creates an endpoint and associates it with the specified Outpost.",
    method: "POST",
    path: "/S3Outposts/CreateEndpoint",
    inputSchema: z
      .object({
        OutpostId: outpostIdSchema,
        SubnetId: subnetIdSchema,
        SecurityGroupId: securityGroupIdSchema,
        AccessType: z
          .enum(["Private", "CustomerOwnedIp"])
          .optional()
          .describe("The type of access for the network connectivity of the endpoint."),
        CustomerOwnedIpv4Pool: z
          .string()
          .regex(/^ipv4pool-coip-([0-9a-f]{17})$/, "Must be a CoIP pool ID.")
          .optional()
          .describe("The ID of the customer-owned IPv4 address pool for the endpoint."),
      })
      .passthrough(),
    run: (input, client) => client.createEndpoint(input),
  }),
  defineTool({
    name: "DeleteEndpoint",
    description: "Deletes an endpoint.",
    method: "DELETE",
    path: "/S3Outposts/DeleteEndpoint#endpointId&outpostId",
    inputSchema: z.object({
      endpointId: endpointIdSchema,
      outpostId: outpostIdSchema,
    }),
    run: (input, client) => client.deleteEndpoint(input),
  }),
  defineTool({
    name: "ListEndpoints",
    description: "Lists endpoints associated with the specified Outpost.",
    method: "GET",
    path: "/S3Outposts/ListEndpoints",
    inputSchema: z
      .object({
        nextToken: nextTokenSchema,
        maxResults: maxResultsSchema,
        ...pageQueryFields,
      })
      .passthrough(),
    run: ({ nextToken, maxResults, MaxResults, NextToken }, client) =>
      client.listEndpoints({ nextToken, maxResults, MaxResults, NextToken }),
  }),
  defineTool({
    name: "ListOutpostsWithS3",
    description:
      "Lists the Outposts with S3 on Outposts capacity for your Amazon Web Services account.",
    method: "GET",
    path: "/S3Outposts/ListOutpostsWithS3",
    inputSchema: z
      .object({
        nextToken: nextTokenSchema,
        maxResults: maxResultsSchema,
        ...pageQueryFields,
      })
      .passthrough(),
    run: ({ nextToken, maxResults, MaxResults, NextToken }, client) =>
      client.listOutpostsWithS3({ nextToken, maxResults, MaxResults, NextToken }),
  }),
  defineTool({
    name: "ListSharedEndpoints",
    description:
      "Lists all endpoints associated with an Outpost shared by Resource Access Manager (RAM).",
    method: "GET",
    path: "/S3Outposts/ListSharedEndpoints#outpostId",
    inputSchema: z
      .object({
        outpostId: outpostIdSchema,
        nextToken: nextTokenSchema,
        maxResults: maxResultsSchema,
        ...pageQueryFields,
      })
      .passthrough(),
    run: ({ outpostId, nextToken, maxResults, MaxResults, NextToken }, client) =>
      client.listSharedEndpoints({ outpostId, nextToken, maxResults, MaxResults, NextToken }),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: S3OutpostsClient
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
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
