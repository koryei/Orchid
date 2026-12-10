/**
 * Semantic MCP server for the Amazon Kinesis Video WebRTC Storage API
 * (2018-05-10).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  CHANNEL_ARN_PATTERN,
  KinesisVideoWebRtcStorageClient,
  type JsonObject,
} from "./client";

const channelArnSchema = z
  .string()
  .min(1)
  .regex(new RegExp(CHANNEL_ARN_PATTERN))
  .describe(
    "The Amazon Resource Name (ARN) of the signaling channel, for example arn:aws:kinesisvideo:us-east-1:123456789012:channel/name/1234567890123."
  );

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (
    input: unknown,
    client?: KinesisVideoWebRtcStorageClient
  ) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: KinesisVideoWebRtcStorageClient
  ) => Promise<unknown>;
}

let sharedClient: KinesisVideoWebRtcStorageClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): KinesisVideoWebRtcStorageClient {
  if (sharedClient === null) {
    sharedClient = new KinesisVideoWebRtcStorageClient();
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
    handler: (
      input: unknown,
      client?: KinesisVideoWebRtcStorageClient
    ): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "JoinStorageSession",
    description:
      "Join the ongoing one way-video and/or multi-way audio WebRTC session as a video producing device for an input channel, creating the streaming session when none exists.",
    method: "POST",
    path: "/joinStorageSession",
    inputSchema: z.object({ channelArn: channelArnSchema }),
    handler: (input, client) => client.joinStorageSession(input),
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
  client?: KinesisVideoWebRtcStorageClient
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
