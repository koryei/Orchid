import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Channel,
  type ClientOptions,
  type SendMessageResponse,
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

/** Semantic MCP server exposing every operation of the Messages API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nexmo.com-messages-olympus-1.4.0-openapi";
const SERVER_VERSION = "1.4.0";

const mediaSchema = z
  .object({
    url: z.string().min(1).describe("Publicly accessible URL of the attachment"),
    caption: z.string().min(1).max(3000).optional().describe("Caption to accompany the attachment"),
  })
  .strict();

const videoSchema = z
  .object({
    url: z.string().min(1).describe("Publicly accessible URL of the video attachment"),
    caption: z.string().min(1).optional().describe("Caption to accompany the video"),
    thumb_url: z.string().min(1).optional().describe("URL of a thumbnail preview image"),
    duration: z.string().min(1).optional().describe("Duration of the video in seconds"),
    file_size: z.string().min(1).optional().describe("Size of the video file in MB"),
  })
  .strict();

const fileSchema = z
  .object({
    url: z.string().min(1).describe("URL or path of the file attachment"),
    name: z.string().min(1).max(25).optional().describe("Name and extension of the file"),
    caption: z.string().min(1).optional().describe("Caption to accompany the file"),
  })
  .strict();

const locationSchema = z
  .object({
    lat: z.number().describe("Latitude of the location"),
    long: z.number().describe("Longitude of the location"),
    name: z.string().min(1).optional().describe("Name of the location"),
    address: z.string().min(1).optional().describe("Address, displayed when name is present"),
  })
  .strict();

const templateSchema = z
  .object({
    name: z.string().min(1).describe("Namespaced template name, e.g. namespace:template"),
    parameters: z
      .array(z.string())
      .optional()
      .describe("Positional template parameters, indexed from the first placeholder onward"),
  })
  .strict();

const replySchema = z
  .object({
    id: z.string().min(1).describe("Identifier of the interactive option"),
    title: z.string().min(1).describe("Title displayed on the interactive option"),
    description: z.string().min(1).optional().describe("Longer description of the option"),
  })
  .strict();

const orderSchema = z
  .object({
    catalog_id: z.string().min(1).describe("ID of the catalog containing the ordered products"),
    product_items: z
      .array(
        z
          .object({
            product_retailer_id: z.string().min(1).optional(),
            quantity: z.string().min(1).optional(),
            item_price: z.string().min(1).optional(),
            currency: z.string().min(1).optional(),
          })
          .strict()
      )
      .describe("Products being ordered"),
  })
  .strict();

const whatsappSchema = z
  .object({
    locale: z.string().min(1).optional().describe("BCP 47 language of the template"),
    policy: z.literal("deterministic").optional().describe("Template language resolution policy"),
  })
  .strict();

const messengerSchema = z
  .object({
    category: z
      .enum(["response", "update", "message_tag"])
      .optional()
      .describe("Messaging type mapped onto Facebook's messaging_type"),
    tag: z
      .string()
      .min(1)
      .optional()
      .describe("Message tag, required for the message_tag category"),
  })
  .strict();

const viberSchema = z
  .object({
    category: z.enum(["transaction", "promotion"]).optional(),
    ttl: z.number().int().min(30).max(259_200).optional().describe("Time-to-live in seconds"),
    type: z.string().min(1).optional().describe("Viber-specific template type"),
    action: z
      .object({ text: z.string().max(30).optional(), url: z.string().min(1).optional() })
      .strict()
      .optional()
      .describe("Action button rendered in the message"),
    duration: z.string().min(1).optional().describe("Duration of the video in seconds"),
    file_size: z.string().min(1).optional().describe("Size of the video file in MB"),
  })
  .strict();

const smsSchema = z
  .object({
    encoding_type: z.number().int().optional(),
    content_id: z.string().min(1).optional(),
    entity_id: z.string().min(1).optional(),
  })
  .strict();

const sendMessageSchema = z
  .object({
    from: z.string().min(1).max(50).describe("Sender number or ID in E.164 or alphanumeric form"),
    to: z.string().min(1).max(50).describe("Recipient number or ID"),
    channel: z
      .enum(["sms", "mms", "whatsapp", "messenger", "viber_service"])
      .describe("Channel used to deliver the message"),
    message_type: z
      .enum([
        "text",
        "image",
        "audio",
        "video",
        "file",
        "vcard",
        "location",
        "template",
        "custom",
        "reply",
        "order",
        "unsupported",
      ])
      .describe("Content type of the message"),
    client_ref: z
      .string()
      .min(1)
      .max(100)
      .optional()
      .describe("Client reference echoed in every message status"),
    text: z.string().min(1).optional().describe("Text body of the message"),
    image: mediaSchema.optional(),
    audio: mediaSchema.optional(),
    video: videoSchema.optional(),
    file: fileSchema.optional(),
    vcard: mediaSchema.optional(),
    location: locationSchema.optional(),
    template: templateSchema.optional(),
    custom: z.record(z.unknown()).optional().describe("Raw channel-specific payload"),
    reply: replySchema.optional(),
    order: orderSchema.optional(),
    whatsapp: whatsappSchema.optional(),
    messenger: messengerSchema.optional(),
    viber_service: viberSchema.optional(),
    sms: smsSchema.optional(),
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "send_message",
      description:
        "Send a message to any supported channel (SMS, MMS, WhatsApp, Messenger, Viber) via POST / " +
        "and return the accepted message UUID.",
      method: "POST",
      path: "/",
      operationId: "SendMessage",
      inputSchema: sendMessageSchema,
      handler: (input) =>
        run(sendMessageSchema, input, async (parsed): Promise<SendMessageResponse> =>
          client.sendMessage({
            ...parsed,
            channel: parsed.channel as Channel,
          })
        ),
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
