/**
 * Semantic MCP server for the Amazon Kinesis Video Streams Media API
 * (2017-09-30).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  KinesisVideoMediaClient,
  type GetMediaInput,
  type JsonObject,
  type StartSelectorType,
} from "./client";

const startSelectorTypeSchema = z
  .enum([
    "FRAGMENT_NUMBER",
    "SERVER_TIMESTAMP",
    "PRODUCER_TIMESTAMP",
    "NOW",
    "EARLIEST",
    "CONTINUATION_TOKEN",
  ])
  .describe(
    "Identifies the fragment where media data starts: NOW, EARLIEST, FRAGMENT_NUMBER, PRODUCER_TIMESTAMP, SERVER_TIMESTAMP or CONTINUATION_TOKEN."
  );

const streamNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("The Kinesis video stream name. Specify this or streamARN.");

const streamArnSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^arn:aws:kinesisvideo:[a-z0-9-]+:[0-9]+:[a-z]+\/[a-zA-Z0-9_.-]+\/[0-9]+$/)
  .describe("The ARN of the stream. Specify this or streamName.");

const fragmentNumberSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[0-9]+$/)
  .describe("Fragment number to start returning data after (FRAGMENT_NUMBER).");

const timestampSchema = z
  .string()
  .datetime()
  .describe("ISO-8601 timestamp of the fragment (PRODUCER_TIMESTAMP or SERVER_TIMESTAMP).");

const continuationTokenSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("Continuation token from a previous GetMedia response (CONTINUATION_TOKEN).");

const startSelectorSchema = z
  .object({
    StartSelectorType: startSelectorTypeSchema,
    AfterFragmentNumber: fragmentNumberSchema.optional(),
    StartTimestamp: timestampSchema.optional(),
    ContinuationToken: continuationTokenSchema.optional(),
  })
  .strict()
  .describe("Identifies the chunk on the stream where GetMedia starts returning media data.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: KinesisVideoMediaClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: KinesisVideoMediaClient) => Promise<unknown>;
}

let sharedClient: KinesisVideoMediaClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): KinesisVideoMediaClient {
  if (sharedClient === null) {
    sharedClient = new KinesisVideoMediaClient();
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
    handler: (input: unknown, client?: KinesisVideoMediaClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "GetMedia",
    description:
      "Retrieves media content from a Kinesis video stream, returning a stream of chunks starting at the selected chunk.",
    method: "POST",
    path: "/getMedia",
    inputSchema: z
      .object({
        StreamName: streamNameSchema.optional(),
        StreamARN: streamArnSchema.optional(),
        StartSelector: startSelectorSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.getMedia({
        StartSelector: input.StartSelector as GetMediaInput["StartSelector"],
        StreamName: input.StreamName,
        StreamARN: input.StreamARN,
      }),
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
  client?: KinesisVideoMediaClient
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
