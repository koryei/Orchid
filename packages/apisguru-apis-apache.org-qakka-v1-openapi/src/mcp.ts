import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiResponse,
  type ClientOptions,
  type MessagePayload,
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

/** Semantic MCP server exposing every operation of the Qakka API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apache.org-qakka-v1-openapi";
const SERVER_VERSION = "0.0.1";

const queueNameSchema = z.string().min(1).describe("Name of the Queue");
const queueMessageIdSchema = z.string().min(1).describe("ID of the Queue Message");
const queueSchema = z
  .object({ name: z.string().min(1).describe("Name of queue, must be unique") })
  .strict()
  .describe("Configuration for a Queue");

const listQueuesSchema = z.object({}).strict();

const createQueueSchema = z.object({ queue: queueSchema }).strict();

const deleteQueueSchema = z
  .object({
    queueName: queueNameSchema,
    confirm: z.boolean().optional().describe("Must be true to actually delete the Queue"),
  })
  .strict();

const queueConfigSchema = z.object({ queueName: queueNameSchema }).strict();

const updateQueueConfigSchema = z
  .object({ queueName: queueNameSchema, queue: queueSchema })
  .strict();

const messageDataSchema = z
  .object({ queueName: queueNameSchema, queueMessageId: queueMessageIdSchema })
  .strict();

const nextMessagesSchema = z
  .object({
    queueName: queueNameSchema,
    count: z
      .string()
      .regex(/^\d+$/, "count must be a non-negative integer string")
      .optional()
      .describe("Number of messages to get (default 1)"),
  })
  .strict();

const sendMessageSchema = z
  .object({
    queueName: queueNameSchema,
    data: z.string().min(1).describe("Data to be sent with the Queue Message"),
    contentType: z.string().min(1).describe("Content type of the data to be sent"),
    regions: z.string().min(1).optional().describe("Regions to which the message is to be sent"),
    delay: z.string().min(1).optional().describe("Delivery delay"),
    expiration: z.string().min(1).optional().describe("Message expiration"),
  })
  .strict();

const ackMessageSchema = z
  .object({ queueName: queueNameSchema, queueMessageId: queueMessageIdSchema })
  .strict();

const statusSchema = z.object({}).strict();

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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_list_of_queues",
      description: "Get the list of every Queue known to the Qakka server (GET /queues).",
      method: "GET",
      path: "/queues",
      operationId: "getListOfQueues",
      inputSchema: listQueuesSchema,
      handler: (input) =>
        run(listQueuesSchema, input, async (): Promise<ApiResponse> => client.getListOfQueues()),
    },
    {
      name: "create_queue",
      description: "Create a new Queue with a unique name (POST /queues).",
      method: "POST",
      path: "/queues",
      operationId: "createQueue",
      inputSchema: createQueueSchema,
      handler: (input) =>
        run(createQueueSchema, input, async (parsed): Promise<ApiResponse> =>
          client.createQueue(parsed.queue)
        ),
    },
    {
      name: "delete_queue",
      description: "Delete a Queue, requires the confirm flag (DELETE /queues/{queueName}).",
      method: "DELETE",
      path: "/queues/{queueName}",
      operationId: "deleteQueue",
      inputSchema: deleteQueueSchema,
      handler: (input) =>
        run(deleteQueueSchema, input, async (parsed): Promise<ApiResponse> =>
          client.deleteQueue(parsed.queueName, { confirm: parsed.confirm })
        ),
    },
    {
      name: "get_queue_config",
      description: "Read the configuration of one Queue (GET /queues/{queueName}/config).",
      method: "GET",
      path: "/queues/{queueName}/config",
      operationId: "getQueueConfig",
      inputSchema: queueConfigSchema,
      handler: (input) =>
        run(queueConfigSchema, input, async (parsed): Promise<ApiResponse> =>
          client.getQueueConfig(parsed.queueName)
        ),
    },
    {
      name: "update_queue_config",
      description: "Update the configuration of one Queue (PUT /queues/{queueName}/config).",
      method: "PUT",
      path: "/queues/{queueName}/config",
      operationId: "updateQueueConfig",
      inputSchema: updateQueueConfigSchema,
      handler: (input) =>
        run(updateQueueConfigSchema, input, async (parsed): Promise<ApiResponse> =>
          client.updateQueueConfig(parsed.queueName, parsed.queue)
        ),
    },
    {
      name: "get_message_data",
      description: "Get the data associated with a Queue Message (GET /queues/{queueName}/data/{queueMessageId}).",
      method: "GET",
      path: "/queues/{queueName}/data/{queueMessageId}",
      operationId: "getMessageData",
      inputSchema: messageDataSchema,
      handler: (input) =>
        run(messageDataSchema, input, async (parsed): Promise<ApiResponse> =>
          client.getMessageData(parsed.queueName, parsed.queueMessageId)
        ),
    },
    {
      name: "get_next_messages",
      description: "Get the next Queue Messages from a Queue (GET /queues/{queueName}/messages).",
      method: "GET",
      path: "/queues/{queueName}/messages",
      operationId: "getNextMessages",
      inputSchema: nextMessagesSchema,
      handler: (input) =>
        run(nextMessagesSchema, input, async (parsed): Promise<ApiResponse> =>
          client.getNextMessages(parsed.queueName, { count: parsed.count })
        ),
    },
    {
      name: "send_message_binary",
      description: "Send a Queue Message carrying binary data (POST /queues/{queueName}/messages).",
      method: "POST",
      path: "/queues/{queueName}/messages",
      operationId: "sendMessageBinary",
      inputSchema: sendMessageSchema,
      handler: (input) =>
        run(sendMessageSchema, input, async (parsed): Promise<ApiResponse> => {
          const payload: MessagePayload = parsed.data;
          return client.sendMessageBinary(parsed.queueName, payload, {
            contentType: parsed.contentType,
            regions: parsed.regions,
            delay: parsed.delay,
            expiration: parsed.expiration,
          });
        }),
    },
    {
      name: "ack_message",
      description: "Acknowledge a processed Queue Message (DELETE /queues/{queueName}/messages/{queueMessageId}).",
      method: "DELETE",
      path: "/queues/{queueName}/messages/{queueMessageId}",
      operationId: "ackMessage",
      inputSchema: ackMessageSchema,
      handler: (input) =>
        run(ackMessageSchema, input, async (parsed): Promise<ApiResponse> =>
          client.ackMessage(parsed.queueName, parsed.queueMessageId)
        ),
    },
    {
      name: "status",
      description: "Status of the Qakka webapp (GET /status).",
      method: "GET",
      path: "/status",
      operationId: "status",
      inputSchema: statusSchema,
      handler: (input) =>
        run(statusSchema, input, async (): Promise<Record<string, unknown>> => client.status()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
