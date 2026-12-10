import { z } from "zod";
import { IvschatClient } from "./client";
import {
  errorResult,
  textResult,
  type McpServer,
  type McpTool,
  type McpToolResult,
} from "./mcp-tail";
import { sendEventSchema } from "./send-event-tool";

const SERVER_NAME = "apisguru-apis-amazonaws.com-ivschat-2020-07-14-openapi";
const SERVER_VERSION = "2020-07-14";

const roomArnSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^arn:aws:ivschat:[a-z0-9-]+:[0-9]+:room\/[a-zA-Z0-9-]+$/)
  .describe("ARN of the target chat room");

const loggingConfigurationArnSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^arn:aws:ivschat:[a-z0-9-]+:[0-9]+:logging-configuration\/[a-zA-Z0-9-]+$/)
  .describe("ARN of the target logging configuration");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^arn:aws:ivschat:[a-z0-9-]+:[0-9]+:[a-z-]\/[a-zA-Z0-9-]+$/)
  .describe("ARN of the tagged resource (URL-encoded when placed in the path)");

const userIdSchema = z.string().min(1).max(128).describe("Application-provided user identifier");

const tagsSchema = z
  .record(z.string().max(128), z.string().max(256))
  .describe("Map of tag keys to tag values")
  .refine((value) => Object.keys(value).length <= 50, "at most 50 tags are allowed");

const destinationConfigurationSchema = z
  .object({
    cloudWatchLogs: z
      .object({
        logGroupName: z
          .string()
          .min(1)
          .max(512)
          .regex(/^[.\-_/#A-Za-z0-9]+$/)
          .describe("CloudWatch log group that receives chat activity"),
      })
      .strict()
      .optional(),
    firehose: z
      .object({
        deliveryStreamName: z
          .string()
          .min(1)
          .max(64)
          .regex(/^[a-zA-Z0-9_.-]+$/)
          .describe("Kinesis Firehose delivery stream that receives chat activity"),
      })
      .strict()
      .optional(),
    s3: z
      .object({
        bucketName: z
          .string()
          .min(3)
          .max(63)
          .regex(/^[a-z0-9-.]+$/)
          .describe("S3 bucket that receives chat activity"),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Where chat logs are stored (exactly one destination is used)");

const messageReviewHandlerSchema = z
  .object({
    uri: z
      .string()
      .min(0)
      .max(170)
      .regex(/^$|^arn:aws:lambda:[a-z0-9-]+:[0-9]{12}:function:.+/)
      .describe("ARN of the message review lambda function")
      .optional(),
    fallbackResult: z
      .enum(["ALLOW", "DENY"])
      .describe("Behaviour when the handler errors or times out")
      .optional(),
  })
  .strict();

const paginationShape = {
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .describe("Maximum number of results to return"),
  nextToken: z.string().min(0).max(1024).optional().describe("Token from a previous response"),
};

const chatTokenCapabilitySchema = z.enum(["SEND_MESSAGE", "DISCONNECT_USER", "DELETE_MESSAGE"]);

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
          new Error(
            parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")
          )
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
export function createMcpTools(client: IvschatClient): readonly McpTool[] {
  return [
    define({
      name: "create_chat_token",
      description: "Create an encrypted token used to open a chat WebSocket connection.",
      method: "POST",
      path: "/CreateChatToken",
      operationId: "CreateChatToken",
      schema: z
        .object({
          roomIdentifier: roomArnSchema,
          userId: userIdSchema,
          attributes: z
            .record(z.string(), z.string())
            .optional()
            .describe("Metadata attached to the session"),
          capabilities: z.array(chatTokenCapabilitySchema).optional(),
          sessionDurationInMinutes: z.number().int().min(1).max(180).optional(),
        })
        .strict(),
      execute: (p) => client.createChatToken(p),
    }),
    define({
      name: "create_logging_configuration",
      description: "Create a logging configuration that records sent chat messages.",
      method: "POST",
      path: "/CreateLoggingConfiguration",
      operationId: "CreateLoggingConfiguration",
      schema: z
        .object({
          destinationConfiguration: destinationConfigurationSchema,
          name: z.string().max(128).optional(),
          tags: tagsSchema.optional(),
        })
        .strict(),
      execute: (p) => client.createLoggingConfiguration(p),
    }),
    define({
      name: "create_room",
      description: "Create a chat room that clients can connect to.",
      method: "POST",
      path: "/CreateRoom",
      operationId: "CreateRoom",
      schema: z
        .object({
          name: z.string().max(128).optional(),
          maximumMessageLength: z.number().int().min(1).max(500).optional(),
          maximumMessageRatePerSecond: z.number().int().min(1).max(100).optional(),
          messageReviewHandler: messageReviewHandlerSchema.optional(),
          tags: tagsSchema.optional(),
          loggingConfigurationIdentifiers: z.array(loggingConfigurationArnSchema).max(3).optional(),
        })
        .strict(),
      execute: (p) => client.createRoom(p),
    }),
    define({
      name: "delete_logging_configuration",
      description: "Delete the specified logging configuration.",
      method: "POST",
      path: "/DeleteLoggingConfiguration",
      operationId: "DeleteLoggingConfiguration",
      schema: z.object({ identifier: loggingConfigurationArnSchema }).strict(),
      execute: (p) => client.deleteLoggingConfiguration(p),
    }),
    define({
      name: "delete_message",
      description: "Send an event that removes a message from a room's chat history.",
      method: "POST",
      path: "/DeleteMessage",
      operationId: "DeleteMessage",
      schema: z
        .object({
          id: z
            .string()
            .length(12)
            .regex(/^[a-zA-Z0-9]+$/)
            .describe("ID of the message to delete"),
          roomIdentifier: roomArnSchema,
          reason: z.string().min(1).max(256).optional(),
        })
        .strict(),
      execute: (p) => client.deleteMessage(p),
    }),
    define({
      name: "delete_room",
      description: "Delete the specified chat room.",
      method: "POST",
      path: "/DeleteRoom",
      operationId: "DeleteRoom",
      schema: z.object({ identifier: roomArnSchema }).strict(),
      execute: (p) => client.deleteRoom(p),
    }),
    define({
      name: "disconnect_user",
      description: "Disconnect every connection of a user from a room.",
      method: "POST",
      path: "/DisconnectUser",
      operationId: "DisconnectUser",
      schema: z
        .object({
          roomIdentifier: roomArnSchema,
          userId: userIdSchema,
          reason: z.string().min(1).max(256).optional(),
        })
        .strict(),
      execute: (p) => client.disconnectUser(p),
    }),
    define({
      name: "get_logging_configuration",
      description: "Return the specified logging configuration.",
      method: "POST",
      path: "/GetLoggingConfiguration",
      operationId: "GetLoggingConfiguration",
      schema: z.object({ identifier: loggingConfigurationArnSchema }).strict(),
      execute: (p) => client.getLoggingConfiguration(p),
    }),
    define({
      name: "get_room",
      description: "Return the specified chat room.",
      method: "POST",
      path: "/GetRoom",
      operationId: "GetRoom",
      schema: z.object({ identifier: roomArnSchema }).strict(),
      execute: (p) => client.getRoom(p),
    }),
    define({
      name: "list_logging_configurations",
      description: "List summary information about all logging configurations in the region.",
      method: "POST",
      path: "/ListLoggingConfigurations",
      operationId: "ListLoggingConfigurations",
      schema: z.object(paginationShape).strict(),
      execute: (p) => client.listLoggingConfigurations(p),
    }),
    define({
      name: "list_rooms",
      description: "List summary information about all rooms in the region.",
      method: "POST",
      path: "/ListRooms",
      operationId: "ListRooms",
      schema: z
        .object({
          ...paginationShape,
          name: z.string().max(128).optional().describe("Filter by room name"),
          loggingConfigurationIdentifier: loggingConfigurationArnSchema.optional(),
          messageReviewHandlerUri: z.string().max(170).optional(),
        })
        .strict(),
      execute: (p) => client.listRooms(p),
    }),
    define({
      name: "list_tags_for_resource",
      description: "List the tags attached to a resource ARN.",
      method: "GET",
      path: "/tags/{resourceArn}",
      operationId: "ListTagsForResource",
      schema: z.object({ resourceArn: resourceArnSchema }).strict(),
      execute: (p) => client.listTagsForResource(p),
    }),
    define({
      name: "tag_resource",
      description: "Add or update tags on the resource with the specified ARN.",
      method: "POST",
      path: "/tags/{resourceArn}",
      operationId: "TagResource",
      schema: z.object({ resourceArn: resourceArnSchema, tags: tagsSchema }).strict(),
      execute: (p) => client.tagResource(p),
    }),
    define({
      name: "untag_resource",
      description: "Remove tags from the resource with the specified ARN.",
      method: "DELETE",
      path: "/tags/{resourceArn}#tagKeys",
      operationId: "UntagResource",
      schema: z
        .object({
          resourceArn: resourceArnSchema,
          tagKeys: z.array(z.string().min(1).max(128)).max(50).describe("Tag keys to remove"),
        })
        .strict(),
      execute: (p) => client.untagResource(p),
    }),
    define({
      name: "send_event",
      description: "Send an application-defined event to every client of a room.",
      method: "POST",
      path: "/SendEvent",
      operationId: "SendEvent",
      schema: sendEventSchema,
      execute: (p) => client.sendEvent(p),
    }),
    define({
      name: "update_logging_configuration",
      description: "Update the specified logging configuration.",
      method: "POST",
      path: "/UpdateLoggingConfiguration",
      operationId: "UpdateLoggingConfiguration",
      schema: z
        .object({
          identifier: loggingConfigurationArnSchema,
          name: z.string().max(128).optional(),
          destinationConfiguration: destinationConfigurationSchema.optional(),
        })
        .strict(),
      execute: (p) => client.updateLoggingConfiguration(p),
    }),
    define({
      name: "update_room",
      description: "Update a room's configuration.",
      method: "POST",
      path: "/UpdateRoom",
      operationId: "UpdateRoom",
      schema: z
        .object({
          identifier: roomArnSchema,
          name: z.string().max(128).optional(),
          maximumMessageLength: z.number().int().min(1).max(500).optional(),
          maximumMessageRatePerSecond: z.number().int().min(1).max(100).optional(),
          messageReviewHandler: messageReviewHandlerSchema.optional(),
          loggingConfigurationIdentifiers: z.array(loggingConfigurationArnSchema).max(3).optional(),
        })
        .strict(),
      execute: (p) => client.updateRoom(p),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IvschatClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IvschatClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IvschatClient());

export type { McpServer, McpTextContent, McpTool, McpToolResult } from "./mcp-tail";
