/**
 * Semantic MCP server for the Amazon WorkMail Message Flow API (2019-05-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  WorkMailMessageFlowClient,
  type JsonObject,
  type MessageId,
  type PutRawMessageContentRequest,
} from "./client";

const messageIdSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9-]*$/, "messageId must match [a-z0-9-]")
  .describe("Identifier of the in-transit email message, 1-120 characters of [a-z0-9-].");

const s3ReferenceSchema = z
  .object({
    bucket: z
      .string()
      .min(3)
      .max(63)
      .regex(/^[a-z0-9][a-z0-9-]*/, "bucket must start with a lowercase letter or digit")
      .describe("Name of the S3 bucket holding the updated MIME content."),
    key: z
      .string()
      .min(1)
      .max(1024)
      .regex(/^[a-zA-Z0-9/-]*$/, "key must match [a-zA-Z0-9/-]")
      .describe("Key of the S3 object holding the updated MIME content."),
    objectVersion: z
      .string()
      .min(1)
      .max(1024)
      .describe("S3 object version, when bucket versioning is enabled.")
      .optional(),
  })
  .describe("Amazon S3 object representing the updated message content, in MIME format.");

const rawMessageContentSchema = z
  .object({
    s3Reference: s3ReferenceSchema,
  })
  .describe("Provides the MIME content of the updated email message as an S3 object.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: WorkMailMessageFlowClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: WorkMailMessageFlowClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: WorkMailMessageFlowClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: WorkMailMessageFlowClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): WorkMailMessageFlowClient {
  if (sharedClient === null) {
    sharedClient = new WorkMailMessageFlowClient();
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
    handler: (input: unknown, client?: WorkMailMessageFlowClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "GetRawMessageContent",
    description:
      "Retrieves the raw content of an in-transit email message, in MIME format.",
    method: "GET",
    path: "/messages/{messageId}",
    inputSchema: z.object({
      messageId: messageIdSchema,
    }),
    handler: (input, client) => client.getRawMessageContent(input.messageId as MessageId),
  }),
  defineTool({
    name: "PutRawMessageContent",
    description:
      "Updates the raw content of an in-transit email message, in MIME format, from an S3 object.",
    method: "POST",
    path: "/messages/{messageId}",
    inputSchema: z.object({
      messageId: messageIdSchema,
      content: rawMessageContentSchema,
    }),
    handler: (input, client) =>
      client.putRawMessageContent(
        input.messageId as MessageId,
        input as PutRawMessageContentRequest
      ),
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
  client?: WorkMailMessageFlowClient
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
