import { z } from "zod";
import { ApiError, SmsClient, type ClientOptions } from "./client";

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

/** Summary of a tool as reported by `listTools()`. */
export interface McpToolInfo {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Apideck SMS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolInfo[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apideck.com-sms-10.0.0-openapi";
const SERVER_VERSION = "10.0.0";

const consumerIdField = z
  .string()
  .min(1)
  .optional()
  .describe("Apideck consumer id header override (x-apideck-consumer-id)");
const appIdField = z
  .string()
  .min(1)
  .optional()
  .describe("Apideck application id header override (x-apideck-app-id)");
const serviceIdField = z
  .string()
  .min(1)
  .optional()
  .describe("Connector service id header (x-apideck-service-id)");
const rawField = z
  .boolean()
  .optional()
  .describe("Include raw upstream response payload for debugging");
const fieldsField = z
  .string()
  .min(1)
  .optional()
  .describe("Comma-separated response fields, dot notation allowed (e.g. id,body)");

const idField = z.string().min(1).describe("ID of the message you are acting upon");

const messagePayloadSchema = z
  .object({
    from: z.string().min(1).describe("Phone number that initiated the message"),
    to: z.string().min(1).describe("Phone number that receives the message"),
    body: z.string().min(1).max(1600).describe("Message text (max 1600 characters)"),
    subject: z.string().optional().describe("Message subject"),
    type: z.enum(["sms", "mms"]).optional().describe("sms for text, mms for media messages"),
    scheduled_at: z
      .string()
      .min(1)
      .optional()
      .describe("ISO-8601 timestamp for scheduled delivery"),
    webhook_url: z.string().min(1).optional().describe("Webhook receiving delivery notifications"),
    reference: z.string().optional().describe("Client reference for the message"),
    messaging_service_id: z
      .string()
      .optional()
      .describe("Messaging service (Powerpack) identifier"),
    custom_mappings: z
      .record(z.string(), z.unknown())
      .nullable()
      .optional()
      .describe("Custom mapping values configured on the resource"),
  })
  .strict();

const messagesAllSchema = z
  .object({
    cursor: z
      .string()
      .min(1)
      .optional()
      .describe("Cursor from meta.cursors to fetch the next or previous page"),
    limit: z.number().int().min(1).max(200).optional().describe("Page size, 1-200 (default 20)"),
    fields: fieldsField,
    raw: rawField,
    consumerId: consumerIdField,
    appId: appIdField,
    serviceId: serviceIdField,
  })
  .strict();

const messagesAddSchema = z
  .object({
    message: messagePayloadSchema,
    raw: rawField,
    consumerId: consumerIdField,
    appId: appIdField,
    serviceId: serviceIdField,
  })
  .strict();

const messagesOneSchema = z
  .object({
    id: idField,
    fields: fieldsField,
    raw: rawField,
    consumerId: consumerIdField,
    appId: appIdField,
    serviceId: serviceIdField,
  })
  .strict();

const messagesUpdateSchema = z
  .object({
    id: idField,
    message: messagePayloadSchema,
    raw: rawField,
    consumerId: consumerIdField,
    appId: appIdField,
    serviceId: serviceIdField,
  })
  .strict();

const messagesDeleteSchema = z
  .object({
    id: idField,
    raw: rawField,
    consumerId: consumerIdField,
    appId: appIdField,
    serviceId: serviceIdField,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const details = error instanceof z.ZodError ? ` ${error.issues.map((i) => i.message).join("; ")}` : "";
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}${details}` : `${message}${details}` }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SmsClient): readonly McpTool[] {
  return [
    {
      name: "messages_all",
      description: "List SMS messages with cursor pagination (GET /sms/messages).",
      method: "GET",
      path: "/sms/messages",
      operationId: "messagesAll",
      inputSchema: messagesAllSchema,
      handler: (input) =>
        run(messagesAllSchema, input, async (parsed) =>
          client.messagesAll({
            cursor: parsed.cursor,
            limit: parsed.limit,
            fields: parsed.fields,
            raw: parsed.raw,
            consumerId: parsed.consumerId,
            appId: parsed.appId,
            serviceId: parsed.serviceId,
          })
        ),
    },
    {
      name: "messages_add",
      description: "Create and send an SMS or MMS message (POST /sms/messages).",
      method: "POST",
      path: "/sms/messages",
      operationId: "messagesAdd",
      inputSchema: messagesAddSchema,
      handler: (input) =>
        run(messagesAddSchema, input, async (parsed) =>
          client.messagesAdd({
            message: parsed.message,
            raw: parsed.raw,
            consumerId: parsed.consumerId,
            appId: parsed.appId,
            serviceId: parsed.serviceId,
          })
        ),
    },
    {
      name: "messages_one",
      description: "Get a single SMS message by id (GET /sms/messages/{id}).",
      method: "GET",
      path: "/sms/messages/{id}",
      operationId: "messagesOne",
      inputSchema: messagesOneSchema,
      handler: (input) =>
        run(messagesOneSchema, input, async (parsed) =>
          client.messagesOne({
            id: parsed.id,
            fields: parsed.fields,
            raw: parsed.raw,
            consumerId: parsed.consumerId,
            appId: parsed.appId,
            serviceId: parsed.serviceId,
          })
        ),
    },
    {
      name: "messages_update",
      description: "Update an existing SMS message (PATCH /sms/messages/{id}).",
      method: "PATCH",
      path: "/sms/messages/{id}",
      operationId: "messagesUpdate",
      inputSchema: messagesUpdateSchema,
      handler: (input) =>
        run(messagesUpdateSchema, input, async (parsed) =>
          client.messagesUpdate({
            id: parsed.id,
            message: parsed.message,
            raw: parsed.raw,
            consumerId: parsed.consumerId,
            appId: parsed.appId,
            serviceId: parsed.serviceId,
          })
        ),
    },
    {
      name: "messages_delete",
      description: "Delete an SMS message by id (DELETE /sms/messages/{id}).",
      method: "DELETE",
      path: "/sms/messages/{id}",
      operationId: "messagesDelete",
      inputSchema: messagesDeleteSchema,
      handler: (input) =>
        run(messagesDeleteSchema, input, async (parsed) =>
          client.messagesDelete({
            id: parsed.id,
            raw: parsed.raw,
            consumerId: parsed.consumerId,
            appId: parsed.appId,
            serviceId: parsed.serviceId,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SmsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SmsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SmsClient());

export type { ClientOptions };
