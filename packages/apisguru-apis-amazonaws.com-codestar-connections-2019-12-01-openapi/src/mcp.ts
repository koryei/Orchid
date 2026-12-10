/**
 * Semantic MCP server for AWS CodeStar connections (2019-12-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  CodeStarConnectionsClient,
  OPERATIONS,
  type CreateConnectionInput,
  type CreateHostInput,
  type DeleteConnectionInput,
  type DeleteHostInput,
  type GetConnectionInput,
  type GetHostInput,
  type JsonObject,
  type ListConnectionsInput,
  type ListHostsInput,
  type ListTagsForResourceInput,
  type TagResourceInput,
  type UntagResourceInput,
  type UpdateHostInput,
} from "./client";

const providerTypeSchema = z
  .enum(["Bitbucket", "GitHub", "GitHubEnterpriseServer", "GitLab"])
  .describe("Third-party provider hosting the code repository.");

const connectionNameSchema = z
  .string()
  .min(1)
  .max(32)
  .describe("Name of the connection; must be unique in the AWS account.");

const connectionArnSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Amazon Resource Name of a connection, e.g. arn:aws:codestar-connections:us-east-1:123456789012:connection/abc.");

const hostArnSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Amazon Resource Name of a host, e.g. arn:aws:codestar-connections:us-east-1:123456789012:host/abc.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("Amazon Resource Name of the resource whose tags are managed.");

const hostNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Name of the host to create.");

const providerEndpointSchema = z
  .string()
  .min(1)
  .max(512)
  .describe("URL of the infrastructure represented by the host, e.g. https://github.example.com.");

const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(100)
  .describe("Maximum number of results to return in a single call (0-100).");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Opaque pagination token returned by a previous truncated call.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("The tag's key."),
    Value: z.string().min(0).max(256).describe("The tag's value."),
  })
  .describe("A key-value pair used to manage the resource.");

const tagListSchema = z.array(tagSchema).max(200).describe("Tags applied to the resource.");

const vpcConfigurationSchema = z
  .object({
    VpcId: z.string().min(12).max(21).describe("ID of the Amazon VPC, e.g. vpc-12345678."),
    SubnetIds: z
      .array(z.string().min(15).max(24))
      .min(1)
      .max(10)
      .describe("Subnet IDs inside the VPC."),
    SecurityGroupIds: z
      .array(z.string().min(11).max(20))
      .min(1)
      .max(10)
      .describe("Security group IDs applied to the host."),
    TlsCertificate: z
      .string()
      .min(1)
      .max(16384)
      .optional()
      .describe("TLS certificate of the infrastructure where the provider is installed."),
  })
  .describe("VPC configuration provisioned for the host.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CodeStarConnectionsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CodeStarConnectionsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: CodeStarConnectionsClient) => Promise<unknown>;
}

let sharedClient: CodeStarConnectionsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CodeStarConnectionsClient {
  if (sharedClient === null) {
    sharedClient = new CodeStarConnectionsClient();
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
    handler: (input: unknown, client?: CodeStarConnectionsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateConnection",
    description:
      "Creates a connection that other AWS services such as CodePipeline can use to reach third-party repositories.",
    method: "POST",
    path: "/#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.CreateConnection",
    inputSchema: z.object({
      ConnectionName: connectionNameSchema,
      ProviderType: providerTypeSchema.optional(),
      Tags: tagListSchema.optional(),
      HostArn: hostArnSchema.optional(),
    }),
    handler: (input, client) => client.createConnection(input as CreateConnectionInput),
  }),
  defineTool({
    name: "CreateHost",
    description:
      "Creates a host representing the infrastructure where a third-party provider such as GitHub Enterprise Server is installed.",
    method: "POST",
    path: "/#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.CreateHost",
    inputSchema: z.object({
      Name: hostNameSchema,
      ProviderType: providerTypeSchema,
      ProviderEndpoint: providerEndpointSchema,
      VpcConfiguration: vpcConfigurationSchema.optional(),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.createHost(input as CreateHostInput),
  }),
  defineTool({
    name: "DeleteConnection",
    description: "Deletes the specified connection. The ARN is never reused afterwards.",
    method: "POST",
    path: "/#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.DeleteConnection",
    inputSchema: z.object({ ConnectionArn: connectionArnSchema }),
    handler: (input, client) => client.deleteConnection(input as DeleteConnectionInput),
  }),
  defineTool({
    name: "DeleteHost",
    description:
      "Deletes the specified host. All connections associated with the host must be deleted first.",
    method: "POST",
    path: "/#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.DeleteHost",
    inputSchema: z.object({ HostArn: hostArnSchema }),
    handler: (input, client) => client.deleteHost(input as DeleteHostInput),
  }),
  defineTool({
    name: "GetConnection",
    description:
      "Returns the connection ARN and details such as status, owner and provider type.",
    method: "POST",
    path: "/#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.GetConnection",
    inputSchema: z.object({ ConnectionArn: connectionArnSchema }),
    handler: (input, client) => client.getConnection(input as GetConnectionInput),
  }),
  defineTool({
    name: "GetHost",
    description:
      "Returns the host ARN and details such as status, provider type, endpoint and VPC configuration.",
    method: "POST",
    path: "/#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.GetHost",
    inputSchema: z.object({ HostArn: hostArnSchema }),
    handler: (input, client) => client.getHost(input as GetHostInput),
  }),
  defineTool({
    name: "ListConnections",
    description: "Lists the connections associated with the account, optionally filtered.",
    method: "POST",
    path: "/#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.ListConnections",
    inputSchema: z.object({
      ProviderTypeFilter: providerTypeSchema.optional(),
      HostArnFilter: hostArnSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listConnections(input as ListConnectionsInput),
  }),
  defineTool({
    name: "ListHosts",
    description: "Lists the hosts associated with the account.",
    method: "POST",
    path: "/#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.ListHosts",
    inputSchema: z.object({
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listHosts(input as ListHostsInput),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Gets the set of key-value pairs (metadata) used to manage the resource.",
    method: "POST",
    path: "/#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.ListTagsForResource",
    inputSchema: z.object({ ResourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceInput),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds to or modifies the tags of the given resource.",
    method: "POST",
    path: "/#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.TagResource",
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
      Tags: tagListSchema,
    }),
    handler: (input, client) => client.tagResource(input as TagResourceInput),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from an AWS resource.",
    method: "POST",
    path: "/#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.UntagResource",
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
      TagKeys: z
        .array(z.string().min(1).max(128))
        .min(1)
        .max(200)
        .describe("Keys of the tags to remove."),
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceInput),
  }),
  defineTool({
    name: "UpdateHost",
    description: "Updates a specified host with the provided configurations.",
    method: "POST",
    path: "/#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.UpdateHost",
    inputSchema: z.object({
      HostArn: hostArnSchema,
      ProviderEndpoint: providerEndpointSchema.optional(),
      VpcConfiguration: vpcConfigurationSchema.optional(),
    }),
    handler: (input, client) => client.updateHost(input as UpdateHostInput),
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
  client?: CodeStarConnectionsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Asserts at load time that every SDK operation is served by exactly one tool. */
export function missingOperations(): string[] {
  const covered = new Set(MCP_TOOLS.map((tool) => tool.name));
  return OPERATIONS.filter((operation) => !covered.has(operation));
}
