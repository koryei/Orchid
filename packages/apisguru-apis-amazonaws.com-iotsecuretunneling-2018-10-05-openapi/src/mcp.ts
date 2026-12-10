/**
 * Semantic MCP server for AWS IoT Secure Tunneling (2018-10-05).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  IotSecureTunnelingClient,
  type CloseTunnelRequest,
  type DescribeTunnelRequest,
  type JsonObject,
  type ListTagsForResourceRequest,
  type ListTunnelsRequest,
  type OpenTunnelRequest,
  type RotateTunnelAccessTokenRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
} from "./client";

const tunnelIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_\-+=:]+$/)
  .describe("Unique alpha-numeric tunnel ID.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("Amazon Resource Name of the tunnel or tagged resource.");

const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[\p{L}\p{Z}\p{N}_.:/=+\-@]*$/u)
  .describe("Tag key.");

const tagValueSchema = z
  .string()
  .max(256)
  .regex(/^[\p{L}\p{Z}\p{N}_.:/=+\-@]*$/u)
  .describe("Tag value.");

const tagSchema = z
  .object({ key: tagKeySchema, value: tagValueSchema })
  .describe("A key/value pair used to add searchable metadata to tunnel resources.");

const tagListSchema = z
  .array(tagSchema)
  .min(1)
  .max(200)
  .describe("Collection of tag metadata.");

const tagKeyListSchema = z
  .array(tagKeySchema)
  .max(200)
  .describe("The keys of the tags to remove.");

const thingNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9:_-]+$/)
  .describe("The name of the IoT thing associated with the destination device.");

const serviceSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9:_-]+$/)
  .describe("A service name that identifies the target application on the destination device.");

const destinationConfigSchema = z
  .object({
    thingName: thingNameSchema.optional(),
    services: z
      .array(serviceSchema)
      .min(1)
      .describe("Service names the destination local proxy resolves to a port or address."),
  })
  .describe("The destination configuration for a tunnel.");

const timeoutConfigSchema = z
  .object({
    maxLifetimeTimeoutMinutes: z
      .number()
      .int()
      .min(1)
      .max(720)
      .optional()
      .describe("Maximum minutes the tunnel stays open; defaults to 720."),
  })
  .describe("Tunnel timeout configuration.");

const descriptionSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("A short text description of the tunnel.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return at once, between 1 and 100.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(4096)
  .regex(/^[a-zA-Z0-9_=-]+$/)
  .describe("Pagination token from a previous truncated response.");

const clientModeSchema = z
  .enum(["SOURCE", "DESTINATION", "ALL"])
  .describe("The client side whose access token will be rotated.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: IotSecureTunnelingClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: IotSecureTunnelingClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: IotSecureTunnelingClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: IotSecureTunnelingClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): IotSecureTunnelingClient {
  if (sharedClient === null) {
    sharedClient = new IotSecureTunnelingClient();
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
    handler: (input: unknown, client?: IotSecureTunnelingClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CloseTunnel",
    description:
      "Closes a tunnel identified by the unique tunnel id, dropping the WebSocket connections between client and proxy.",
    method: "POST",
    path: "/#X-Amz-Target=IoTSecuredTunneling.CloseTunnel",
    inputSchema: z.object({
      tunnelId: tunnelIdSchema.describe("The ID of the tunnel to close."),
      delete: z
        .boolean()
        .optional()
        .describe("When true, IoT Secure Tunneling deletes the tunnel data immediately."),
    }),
    handler: (input, client) => client.closeTunnel(input as CloseTunnelRequest),
  }),
  defineTool({
    name: "DescribeTunnel",
    description: "Gets information about a tunnel identified by the unique tunnel id.",
    method: "POST",
    path: "/#X-Amz-Target=IoTSecuredTunneling.DescribeTunnel",
    inputSchema: z.object({ tunnelId: tunnelIdSchema.describe("The tunnel to describe.") }),
    handler: (input, client) => client.describeTunnel(input as DescribeTunnelRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags for the specified resource.",
    method: "POST",
    path: "/#X-Amz-Target=IoTSecuredTunneling.ListTagsForResource",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) =>
      client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "ListTunnels",
    description:
      "Lists all tunnels for an account, ordered by creation time with the newest first.",
    method: "POST",
    path: "/#X-Amz-Target=IoTSecuredTunneling.ListTunnels",
    inputSchema: z.object({
      thingName: thingNameSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listTunnels(input as ListTunnelsRequest),
  }),
  defineTool({
    name: "OpenTunnel",
    description:
      "Creates a new tunnel and returns source and destination client access tokens.",
    method: "POST",
    path: "/#X-Amz-Target=IoTSecuredTunneling.OpenTunnel",
    inputSchema: z.object({
      description: descriptionSchema.optional(),
      tags: tagListSchema.optional(),
      destinationConfig: destinationConfigSchema.optional(),
      timeoutConfig: timeoutConfigSchema.optional(),
    }),
    handler: (input, client) => client.openTunnel(input as OpenTunnelRequest),
  }),
  defineTool({
    name: "RotateTunnelAccessToken",
    description:
      "Revokes the current client access token and returns a new one for reconnecting to the same tunnel.",
    method: "POST",
    path: "/#X-Amz-Target=IoTSecuredTunneling.RotateTunnelAccessToken",
    inputSchema: z.object({
      tunnelId: tunnelIdSchema.describe("The tunnel whose access tokens are rotated."),
      clientMode: clientModeSchema,
      destinationConfig: destinationConfigSchema.optional(),
    }),
    handler: (input, client) =>
      client.rotateTunnelAccessToken(input as RotateTunnelAccessTokenRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Tags a secure tunneling resource with the given key/value pairs.",
    method: "POST",
    path: "/#X-Amz-Target=IoTSecuredTunneling.TagResource",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagListSchema }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a secure tunneling resource.",
    method: "POST",
    path: "/#X-Amz-Target=IoTSecuredTunneling.UntagResource",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tagKeys: tagKeyListSchema }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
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
  client?: IotSecureTunnelingClient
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
