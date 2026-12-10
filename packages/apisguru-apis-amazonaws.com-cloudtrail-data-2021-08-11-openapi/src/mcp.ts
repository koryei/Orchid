import { z } from "zod";
import {
  ApiError,
  CloudTrailDataClient,
  type AuditEvent,
  type ClientOptions,
  type PutAuditEventsResponse,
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

/** Semantic MCP server exposing every operation of the CloudTrail Data Service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-cloudtrail-data-2021-08-11-openapi";
const SERVER_VERSION = "2021-08-11";

const auditEventSchema = z
  .object({
    eventData: z.string().min(1).describe("The JSON payload of the audit event"),
    eventDataChecksum: z
      .string()
      .min(1)
      .optional()
      .describe("base64-SHA256 checksum of eventData so CloudTrail can verify the payload"),
    id: z.string().min(1).max(128).describe("The original event ID from the source event"),
  })
  .strict();

const putAuditEventsSchema = z
  .object({
    channelArn: z
      .string()
      .min(1)
      .regex(/^arn:.*$/)
      .describe("The ARN or ID (the ARN suffix) of a CloudTrail Lake channel"),
    auditEvents: z
      .array(auditEventSchema)
      .min(1)
      .max(100)
      .describe("Between 1 and 100 JSON events (up to 1 MB) to ingest"),
    externalId: z
      .string()
      .min(2)
      .max(1224)
      .optional()
      .describe("External ID required when the channel resource policy defines one"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CloudTrailDataClient): readonly McpTool[] {
  return [
    {
      name: "put_audit_events",
      description:
        "Ingest application audit events into CloudTrail Lake via POST /PutAuditEvents, returning the accepted and rejected event entries.",
      method: "POST",
      path: "/PutAuditEvents#channelArn",
      operationId: "PutAuditEvents",
      inputSchema: putAuditEventsSchema,
      handler: (input) =>
        run(putAuditEventsSchema, input, async (parsed): Promise<PutAuditEventsResponse> =>
          client.putAuditEvents({
            channelArn: parsed.channelArn,
            auditEvents: parsed.auditEvents as readonly AuditEvent[],
            externalId: parsed.externalId,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudTrailDataClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudTrailDataClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudTrailDataClient());

export type { ClientOptions };
