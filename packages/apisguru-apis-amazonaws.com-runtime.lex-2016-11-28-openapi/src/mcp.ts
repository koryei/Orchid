import { z } from "zod";
import { ApiError, LexRuntimeClient } from "./client";
import type { ClientOptions } from "./types";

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

/** Semantic MCP server exposing every operation of the Amazon Lex Runtime Service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-runtime.lex-2016-11-28-openapi";
const SERVER_VERSION = "0.0.1";

const stringMap = z.record(z.string()).describe("Map of string keys to string values");

const dialogActionTypeSchema = z.enum(["ElicitIntent", "ConfirmIntent", "ElicitSlot", "Close", "Delegate"]);

const dialogActionSchema = z
  .object({
    type: dialogActionTypeSchema.describe("Next action the bot should take"),
    intentName: z.string().optional().describe("Name of the intent"),
    slots: stringMap.optional().describe("Slots gathered so far and their values"),
    slotToElicit: z.string().optional().describe("Slot that should be elicited from the user"),
    fulfillmentState: z.enum(["Fulfilled", "Failed", "ReadyForFulfillment"]).optional(),
    message: z.string().optional().describe("Message shown to the user"),
    messageFormat: z.enum(["PlainText", "CustomPayload", "SSML", "Composite"]).optional(),
  })
  .strict();

const intentSummarySchema = z
  .object({
    intentName: z.string().optional(),
    checkpointLabel: z.string().optional(),
    slots: stringMap.optional(),
    confirmationStatus: z.enum(["None", "Confirmed", "Denied"]).optional(),
    dialogActionType: dialogActionTypeSchema,
    fulfillmentState: z.enum(["Fulfilled", "Failed", "ReadyForFulfillment"]).optional(),
    slotToElicit: z.string().optional(),
  })
  .strict();

const activeContextSchema = z
  .object({
    name: z.string().min(1).max(100).describe("Context name"),
    timeToLive: z
      .object({
        timeToLiveInSeconds: z.number().int().min(5).max(86400).optional(),
        turnsToLive: z.number().int().min(1).max(20).optional(),
      })
      .strict()
      .describe("How long the context stays active"),
    parameters: stringMap.describe("State variables for the current context"),
  })
  .strict();

const sessionTarget = {
  botName: z.string().min(1).describe("Name of the Amazon Lex bot"),
  botAlias: z.string().min(1).describe("Alias of the Amazon Lex bot"),
  userId: z
    .string()
    .min(2)
    .max(100)
    .regex(/^[0-9a-zA-Z._:-]+$/)
    .describe("Identifier of the client application user"),
};

const deleteSessionSchema = z.object({ ...sessionTarget }).strict();

const getSessionSchema = z
  .object({
    ...sessionTarget,
    checkpointLabelFilter: z
      .string()
      .min(1)
      .max(255)
      .regex(/^[a-zA-Z0-9-]+$/)
      .optional()
      .describe("Only return intents whose checkpointLabel matches this value"),
  })
  .strict();

const putSessionSchema = z
  .object({
    ...sessionTarget,
    sessionAttributes: stringMap.optional(),
    dialogAction: dialogActionSchema.optional().describe("Sets the next action the bot should take"),
    recentIntentSummaryView: z.array(intentSummarySchema).max(3).optional(),
    activeContexts: z.array(activeContextSchema).max(20).optional(),
    accept: z.string().optional().describe("Desired response media type"),
  })
  .strict();

const postContentSchema = z
  .object({
    ...sessionTarget,
    inputStream: z.string().min(1).describe("User input in PCM/Opus audio or text format"),
    contentType: z
      .string()
      .min(1)
      .describe("Content-Type header, e.g. text/plain; charset=utf-8 or audio/l16; rate=16000; channels=1"),
    accept: z.string().optional().describe("Desired response media type"),
    sessionAttributes: z.string().optional().describe("Base64 encoded JSON map of session attributes"),
    requestAttributes: z.string().optional().describe("Base64 encoded JSON map of request attributes"),
    activeContexts: z.string().optional().describe("Base64 encoded JSON list of active contexts"),
  })
  .strict();

const postTextSchema = z
  .object({
    ...sessionTarget,
    inputText: z.string().min(1).max(1024).describe("Text entered by the user"),
    sessionAttributes: stringMap.optional(),
    requestAttributes: stringMap.optional(),
    activeContexts: z.array(activeContextSchema).max(20).optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  const checked = schema.safeParse(input);
  if (!checked.success) {
    return errorResult(new Error(checked.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(checked.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: LexRuntimeClient): readonly McpTool[] {
  return [
    {
      name: "delete_session",
      description: "Remove session information for a bot, alias and user ID (DELETE .../session).",
      method: "DELETE",
      path: "/bot/{botName}/alias/{botAlias}/user/{userId}/session",
      operationId: "DeleteSession",
      inputSchema: deleteSessionSchema,
      handler: (input) =>
        run(deleteSessionSchema, input, (parsed) =>
          client.deleteSession({ botName: parsed.botName, botAlias: parsed.botAlias, userId: parsed.userId })
        ),
    },
    {
      name: "get_session",
      description: "Return session information for a bot, alias and user ID (GET .../session/).",
      method: "GET",
      path: "/bot/{botName}/alias/{botAlias}/user/{userId}/session/",
      operationId: "GetSession",
      inputSchema: getSessionSchema,
      handler: (input) =>
        run(getSessionSchema, input, (parsed) =>
          client.getSession({
            botName: parsed.botName,
            botAlias: parsed.botAlias,
            userId: parsed.userId,
            checkpointLabelFilter: parsed.checkpointLabelFilter,
          })
        ),
    },
    {
      name: "put_session",
      description: "Create or modify a session's state for a bot, alias and user ID (POST .../session).",
      method: "POST",
      path: "/bot/{botName}/alias/{botAlias}/user/{userId}/session",
      operationId: "PutSession",
      inputSchema: putSessionSchema,
      handler: (input) =>
        run(putSessionSchema, input, (parsed) =>
          client.putSession({
            botName: parsed.botName,
            botAlias: parsed.botAlias,
            userId: parsed.userId,
            sessionAttributes: parsed.sessionAttributes,
            dialogAction: parsed.dialogAction,
            recentIntentSummaryView: parsed.recentIntentSummaryView,
            activeContexts: parsed.activeContexts,
            accept: parsed.accept,
          })
        ),
    },
    {
      name: "post_content",
      description: "Send text or audio user input to Amazon Lex and receive the next message (POST .../content).",
      method: "POST",
      path: "/bot/{botName}/alias/{botAlias}/user/{userId}/content#Content-Type",
      operationId: "PostContent",
      inputSchema: postContentSchema,
      handler: (input) =>
        run(postContentSchema, input, (parsed) =>
          client.postContent({
            botName: parsed.botName,
            botAlias: parsed.botAlias,
            userId: parsed.userId,
            inputStream: parsed.inputStream,
            contentType: parsed.contentType,
            accept: parsed.accept,
            sessionAttributes: parsed.sessionAttributes,
            requestAttributes: parsed.requestAttributes,
            activeContexts: parsed.activeContexts,
          })
        ),
    },
    {
      name: "post_text",
      description: "Send text input to Amazon Lex and receive the interpreted next message (POST .../text).",
      method: "POST",
      path: "/bot/{botName}/alias/{botAlias}/user/{userId}/text",
      operationId: "PostText",
      inputSchema: postTextSchema,
      handler: (input) =>
        run(postTextSchema, input, (parsed) =>
          client.postText({
            botName: parsed.botName,
            botAlias: parsed.botAlias,
            userId: parsed.userId,
            inputText: parsed.inputText,
            sessionAttributes: parsed.sessionAttributes,
            requestAttributes: parsed.requestAttributes,
            activeContexts: parsed.activeContexts,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LexRuntimeClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LexRuntimeClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LexRuntimeClient());

export type { ClientOptions };
