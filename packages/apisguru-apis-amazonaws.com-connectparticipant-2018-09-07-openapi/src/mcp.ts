import { z } from "zod";
import {
  ApiError,
  ConnectParticipantClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Connect Participant API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-connectparticipant-2018-09-07-openapi";
const SERVER_VERSION = "2018-09-07";

const connectionTokenSchema = z
  .string()
  .min(1)
  .max(1000)
  .describe("Participant or connection token sent in the X-Amz-Bearer header");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(500)
  .describe("Idempotency token unique to this request");

const optionalClientTokenSchema = z
  .string()
  .max(500)
  .optional()
  .describe("Idempotency token unique to this request");

const attachmentIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Unique identifier of an attachment");

const connectionTypeSchema = z.enum(["WEBSOCKET", "CONNECTION_CREDENTIALS"]);

const startPositionSchema = z
  .object({
    Id: z.string().min(1).max(256).optional().describe("The ID of the message or event where to start"),
    AbsoluteTime: z
      .string()
      .min(1)
      .max(100)
      .optional()
      .describe("ISO 8601 timestamp where to start"),
    MostRecent: z.number().int().min(0).max(100).optional().describe("Start at the most recent message"),
  })
  .strict()
  .describe("A filtering option for where to start reading the transcript");

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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

interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function define<Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(
          new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "))
        );
      }
      try {
        return textResult(await config.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ConnectParticipantClient): readonly McpTool[] {
  return [
    define({
      name: "complete_attachment_upload",
      description:
        "Confirm that an attachment finished uploading to the pre-signed URL from StartAttachmentUpload (POST /participant/complete-attachment-upload).",
      method: "POST",
      path: "/participant/complete-attachment-upload#X-Amz-Bearer",
      operationId: "CompleteAttachmentUpload",
      schema: z
        .object({
          connectionToken: connectionTokenSchema,
          AttachmentIds: z
            .array(attachmentIdSchema)
            .min(1)
            .max(1)
            .describe("A list of unique identifiers for the attachments"),
          ClientToken: clientTokenSchema,
        })
        .strict(),
      execute: (p) => client.completeAttachmentUpload(p),
    }),
    define({
      name: "create_participant_connection",
      description:
        "Create the participant connection and return websocket details and/or connection credentials (POST /participant/connection).",
      method: "POST",
      path: "/participant/connection#X-Amz-Bearer",
      operationId: "CreateParticipantConnection",
      schema: z
        .object({
          connectionToken: connectionTokenSchema,
          Type: z
            .array(connectionTypeSchema)
            .min(1)
            .optional()
            .describe("Type of connection information required"),
          ConnectParticipant: z
            .boolean()
            .optional()
            .describe("Mark the participant as connected"),
        })
        .strict(),
      execute: (p) => client.createParticipantConnection(p),
    }),
    define({
      name: "disconnect_participant",
      description: "Disconnect the participant from the contact (POST /participant/disconnect).",
      method: "POST",
      path: "/participant/disconnect#X-Amz-Bearer",
      operationId: "DisconnectParticipant",
      schema: z
        .object({ connectionToken: connectionTokenSchema, ClientToken: optionalClientTokenSchema })
        .strict(),
      execute: (p) => client.disconnectParticipant(p),
    }),
    define({
      name: "get_attachment",
      description:
        "Return a pre-signed URL for downloading a completed attachment (POST /participant/attachment).",
      method: "POST",
      path: "/participant/attachment#X-Amz-Bearer",
      operationId: "GetAttachment",
      schema: z.object({ connectionToken: connectionTokenSchema, AttachmentId: attachmentIdSchema }).strict(),
      execute: (p) => client.getAttachment(p),
    }),
    define({
      name: "get_transcript",
      description:
        "Retrieve the transcript of the session, including attachment details (POST /participant/transcript).",
      method: "POST",
      path: "/participant/transcript#X-Amz-Bearer",
      operationId: "GetTranscript",
      schema: z
        .object({
          connectionToken: connectionTokenSchema,
          queryMaxResults: z.string().optional().describe("MaxResults query parameter"),
          queryNextToken: z.string().optional().describe("NextToken query parameter"),
          ContactId: z.string().min(1).max(256).optional().describe("Contact ID of the transcript"),
          MaxResults: z
            .number()
            .int()
            .min(0)
            .max(100)
            .optional()
            .describe("Maximum number of results per page"),
          NextToken: z.string().min(1).max(1000).optional().describe("Pagination token"),
          ScanDirection: z.enum(["FORWARD", "BACKWARD"]).optional().describe("Scan direction"),
          SortOrder: z.enum(["DESCENDING", "ASCENDING"]).optional().describe("Sort order"),
          StartPosition: startPositionSchema.optional(),
        })
        .strict(),
      execute: (p) => client.getTranscript(p),
    }),
    define({
      name: "send_event",
      description:
        "Send an event such as typing, acknowledged, delivered or read receipts (POST /participant/event).",
      method: "POST",
      path: "/participant/event#X-Amz-Bearer",
      operationId: "SendEvent",
      schema: z
        .object({
          connectionToken: connectionTokenSchema,
          ContentType: z
            .string()
            .min(1)
            .max(100)
            .describe("Content type of the event, for example application/vnd.amazonaws.connect.event.typing"),
          Content: z.string().min(1).max(16384).optional().describe("Content of the event"),
          ClientToken: optionalClientTokenSchema,
        })
        .strict(),
      execute: (p) => client.sendEvent(p),
    }),
    define({
      name: "send_message",
      description: "Send a chat message to the contact (POST /participant/message).",
      method: "POST",
      path: "/participant/message#X-Amz-Bearer",
      operationId: "SendMessage",
      schema: z
        .object({
          connectionToken: connectionTokenSchema,
          ContentType: z
            .string()
            .min(1)
            .max(100)
            .describe("text/plain, text/markdown, application/json or an interactive response type"),
          Content: z.string().min(1).max(16384).describe("Content of the message"),
          ClientToken: optionalClientTokenSchema,
        })
        .strict(),
      execute: (p) => client.sendMessage(p),
    }),
    define({
      name: "start_attachment_upload",
      description:
        "Return a pre-signed Amazon S3 URL for uploading an attachment (POST /participant/start-attachment-upload).",
      method: "POST",
      path: "/participant/start-attachment-upload#X-Amz-Bearer",
      operationId: "StartAttachmentUpload",
      schema: z
        .object({
          connectionToken: connectionTokenSchema,
          ContentType: z.string().min(1).max(255).describe("MIME file type of the attachment"),
          AttachmentSizeInBytes: z.number().int().min(1).describe("Size of the attachment in bytes"),
          AttachmentName: z.string().min(1).max(256).describe("Case-sensitive attachment name"),
          ClientToken: clientTokenSchema,
        })
        .strict(),
      execute: (p) => client.startAttachmentUpload(p),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ConnectParticipantClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ConnectParticipantClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ConnectParticipantClient());

export type { ClientOptions };
