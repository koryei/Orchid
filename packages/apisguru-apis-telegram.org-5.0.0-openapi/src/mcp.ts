/**
 * Semantic MCP (Model Context Protocol) server surface for the Telegram Bot API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link TelegramClient}.
 * The tool table is generated from {@link SDK_ENDPOINTS}: each row derives its
 * tool name, path and a strict schema from the operation itself, plus a small
 * per-operation field table, so parity is structural rather than hand-copied.
 *
 * Hardening: free-form JSON arguments are validated against a depth-, node- and
 * length-bounded Zod schema, and every handler enforces an iterative payload
 * budget before parsing, so deeply nested or oversized hostile payloads are
 * rejected without recursion or ReDoS.
 */
import { z } from "zod";
import { SDK_ENDPOINTS, TelegramClient } from "./client";
import type { Params } from "./client";

/** A single MCP tool exposing one Bot API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: TelegramClient) => Promise<unknown>;
}

/** Maximum nesting depth accepted for any MCP argument payload. */
export const MAX_PAYLOAD_DEPTH = 12;
/** Maximum total node count accepted for any MCP argument payload. */
export const MAX_PAYLOAD_NODES = 4096;
/** Maximum string length accepted for any free-form JSON string. */
export const MAX_PAYLOAD_STRING = 8192;

/**
 * Iterative (non-recursive) budget check over an untrusted argument tree.
 * Throws before any Zod parsing happens, bounding work on hostile input.
 */
export function assertPayloadBudget(value: unknown): void {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new Error(`MCP payload exceeds the ${MAX_PAYLOAD_NODES} node budget`);
    }
    if (item.depth > MAX_PAYLOAD_DEPTH) {
      throw new Error(`MCP payload exceeds the ${MAX_PAYLOAD_DEPTH} level depth budget`);
    }
    if (typeof item.node === "string" && item.node.length > MAX_PAYLOAD_STRING) {
      throw new Error(`MCP payload string exceeds the ${MAX_PAYLOAD_STRING} character budget`);
    }
    if (Array.isArray(item.node)) {
      for (const child of item.node) {
        stack.push({ node: child, depth: item.depth + 1 });
      }
    } else if (typeof item.node === "object" && item.node !== null) {
      for (const child of Object.values(item.node)) {
        stack.push({ node: child, depth: item.depth + 1 });
      }
    }
  }
}

const jsonScalar = z.union([z.string().max(MAX_PAYLOAD_STRING), z.number(), z.boolean(), z.null()]);

const jsonValue1: z.ZodType<unknown> = z.union([jsonScalar, z.array(jsonScalar).max(64)]);
const jsonValue2: z.ZodType<unknown> = z.union([
  jsonScalar,
  z.array(jsonValue1).max(64),
  z.record(z.string().max(128), jsonValue1),
]);
const jsonValue3: z.ZodType<unknown> = z.union([
  jsonScalar,
  z.array(jsonValue2).max(64),
  z.record(z.string().max(128), jsonValue2),
]);
const jsonValue4: z.ZodType<unknown> = z.union([
  jsonScalar,
  z.array(jsonValue3).max(64),
  z.record(z.string().max(128), jsonValue3),
]);

/** Bounded JSON object: depth, node count and string length are all capped. */
export const jsonObject: z.ZodType<Record<string, unknown>> = z
  .record(z.string().max(128), jsonValue4)
  .describe("Bounded JSON object (depth, node and string length limited)");

const chatId = z.union([z.number().int(), z.string().min(1).max(256)]).describe("Target chat id or @channelusername");
const userId = z.number().int().describe("Telegram user identifier");
const messageId = z.number().int().describe("Message identifier inside the chat");
const fileRef = z.string().min(1).max(MAX_PAYLOAD_STRING).describe("file_id, HTTP URL, or attach:// reference");
const inputFile = z.union([fileRef, z.instanceof(Blob)]).describe("File id/URL string or uploaded binary file");
const safeUrl = z.string().max(2048).refine((value) => /^https?:\/\//i.test(value), {
  message: "URL must use the http or https scheme",
});
const webhookUrl = z
  .string()
  .max(2048)
  .refine((value) => value === "" || /^https:\/\//i.test(value), {
    message: "Webhook URL must be empty or use the https scheme",
  });
const parseMode = z.enum(["Markdown", "MarkdownV2", "HTML"]).optional().describe("Entity parsing mode");
const replyMarkup = jsonObject.describe("Inline keyboard, reply keyboard, remove or force reply");
const entities = z.array(jsonObject).max(100).describe("Explicit message entities");
const permissions = z
  .object({
    can_send_messages: z.boolean().optional(),
    can_send_media_messages: z.boolean().optional(),
    can_send_polls: z.boolean().optional(),
    can_send_other_messages: z.boolean().optional(),
    can_add_web_page_previews: z.boolean().optional(),
    can_change_info: z.boolean().optional(),
    can_invite_users: z.boolean().optional(),
    can_pin_messages: z.boolean().optional(),
  })
  .describe("Actions a non-administrator member is allowed to take");

/** Delivery controls shared by every sending method. */
const delivery = {
  disable_notification: z.boolean().optional().describe("Send the message silently"),
  reply_to_message_id: messageId.optional(),
  allow_sending_without_reply: z.boolean().optional(),
  reply_markup: replyMarkup.optional(),
};

/** Optional `chat_id`/`message_id`/`inline_message_id` addressing for edits. */
const editTarget = {
  chat_id: chatId.optional(),
  message_id: messageId.optional(),
  inline_message_id: z.string().optional().describe("Identifier of an inline message"),
};

/**
 * Generic field pool: every tool starts from these optional Bot API parameters
 * and adds its own required or specialised fields below. Unknown keys are
 * always rejected because every object schema is `.strict()`.
 */
const GENERIC = {
  chat_id: chatId.optional(),
  message_id: messageId.optional(),
  user_id: userId.optional(),
  inline_message_id: z.string().optional(),
  text: z.string().max(4096).optional(),
  caption: z.string().max(1024).optional(),
  url: safeUrl.optional(),
  name: z.string().min(1).optional(),
  title: z.string().min(1).max(255).optional(),
  media: jsonObject.optional(),
  sticker: fileRef.optional(),
  position: z.number().int().nonnegative().optional(),
  parse_mode: parseMode,
  entities: entities.optional(),
  reply_markup: replyMarkup.optional(),
  drop_pending_updates: z.boolean().optional(),
};

/** Per-operation overrides: required fields and strongly typed extras. */
const OP_FIELDS: Record<string, z.ZodRawShape> = {
  addStickerToSet: { user_id: userId, name: z.string().min(1), emojis: z.string().min(1) },
  answerCallbackQuery: {
    callback_query_id: z.string().min(1),
    text: z.string().max(200).optional(),
    show_alert: z.boolean().optional(),
    url: safeUrl.optional().describe("Game URL opened by the client"),
    cache_time: z.number().int().nonnegative().optional(),
  },
  answerInlineQuery: {
    inline_query_id: z.string().min(1),
    results: z.array(jsonObject).max(50),
    cache_time: z.number().int().nonnegative().optional(),
    is_personal: z.boolean().optional(),
    next_offset: z.string().max(64).optional(),
  },
  answerPreCheckoutQuery: {
    pre_checkout_query_id: z.string().min(1),
    ok: z.boolean(),
    error_message: z.string().optional(),
  },
  answerShippingQuery: {
    shipping_query_id: z.string().min(1),
    ok: z.boolean(),
    shipping_options: z.array(jsonObject).optional(),
    error_message: z.string().optional(),
  },
  copyMessage: { chat_id: chatId, from_chat_id: chatId, message_id: messageId, ...delivery },
  createNewStickerSet: {
    user_id: userId,
    name: z.string().min(1),
    title: z.string().min(1).max(64),
    emojis: z.string().min(1),
  },
  deleteMessage: { chat_id: chatId, message_id: messageId },
  editMessageCaption: { ...editTarget, caption: z.string().optional(), parse_mode: parseMode },
  editMessageLiveLocation: {
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    ...editTarget,
  },
  editMessageMedia: { media: jsonObject.describe("JSON-serialized InputMedia object"), ...editTarget },
  editMessageReplyMarkup: { ...editTarget, reply_markup: replyMarkup.optional() },
  editMessageText: { text: z.string().min(1).max(4096), ...editTarget, parse_mode: parseMode },
  forwardMessage: { chat_id: chatId, from_chat_id: chatId, message_id: messageId, ...delivery },
  getChat: { chat_id: chatId },
  getChatAdministrators: { chat_id: chatId },
  getChatMember: { chat_id: chatId, user_id: userId },
  getChatMembersCount: { chat_id: chatId },
  getFile: { file_id: z.string().min(1) },
  getGameHighScores: { user_id: userId, chat_id: chatId.optional(), message_id: messageId.optional() },
  getStickerSet: { name: z.string().min(1) },
  getUpdates: {
    offset: z.number().int().optional(),
    limit: z.number().int().min(1).max(100).optional(),
    timeout: z.number().int().nonnegative().optional(),
    allowed_updates: z.array(z.string()).optional(),
  },
  getUserProfilePhotos: {
    user_id: userId,
    offset: z.number().int().optional(),
    limit: z.number().int().min(1).max(100).optional(),
  },
  kickChatMember: { chat_id: chatId, user_id: userId, until_date: z.number().int().optional() },
  leaveChat: { chat_id: chatId },
  pinChatMessage: { chat_id: chatId, message_id: messageId, disable_notification: z.boolean().optional() },
  promoteChatMember: { chat_id: chatId, user_id: userId },
  restrictChatMember: { chat_id: chatId, user_id: userId, permissions, until_date: z.number().int().optional() },
  sendAnimation: { chat_id: chatId, animation: inputFile, ...delivery },
  sendAudio: { chat_id: chatId, audio: inputFile, ...delivery },
  sendChatAction: {
    chat_id: chatId,
    action: z
      .enum(["typing", "upload_photo", "record_video", "upload_video", "record_voice", "upload_voice", "upload_document", "find_location"])
      .describe("Type of action to broadcast"),
  },
  sendContact: { chat_id: chatId, phone_number: z.string().min(1), first_name: z.string().min(1), ...delivery },
  sendDice: { chat_id: chatId, emoji: z.enum(["🎲", "🎯", "🏀", "⚽", "🎰"]).optional(), ...delivery },
  sendDocument: { chat_id: chatId, document: inputFile, ...delivery },
  sendGame: { chat_id: z.number().int(), game_short_name: z.string().min(1), ...delivery },
  sendInvoice: {
    chat_id: z.number().int(),
    title: z.string().min(1).max(32),
    description: z.string().min(1).max(255),
    payload: z.string().min(1).max(128),
    provider_token: z.string().min(1),
    start_parameter: z.string().min(1),
    currency: z.string().length(3),
    prices: z.array(jsonObject).min(1),
    ...delivery,
  },
  sendLocation: {
    chat_id: chatId,
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    ...delivery,
  },
  sendMediaGroup: { chat_id: chatId, media: z.array(jsonObject).min(2).max(10), ...delivery },
  sendMessage: { chat_id: chatId, text: z.string().min(1).max(4096), parse_mode: parseMode, ...delivery },
  sendPhoto: { chat_id: chatId, photo: inputFile, ...delivery },
  sendPoll: {
    chat_id: chatId,
    question: z.string().min(1).max(300),
    options: z.array(z.string().min(1).max(100)).min(2).max(10),
    is_anonymous: z.boolean().optional(),
    type: z.enum(["quiz", "regular"]).optional(),
    ...delivery,
  },
  sendSticker: { chat_id: chatId, sticker: inputFile, ...delivery },
  sendVenue: {
    chat_id: chatId,
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    title: z.string().min(1),
    address: z.string().min(1),
    ...delivery,
  },
  sendVideo: { chat_id: chatId, video: inputFile, ...delivery },
  sendVideoNote: { chat_id: chatId, video_note: inputFile, ...delivery },
  sendVoice: { chat_id: chatId, voice: inputFile, ...delivery },
  setChatAdministratorCustomTitle: { chat_id: chatId, user_id: userId, custom_title: z.string().max(16) },
  setChatDescription: { chat_id: chatId, description: z.string().max(255).optional() },
  setChatPermissions: { chat_id: chatId, permissions },
  setChatPhoto: { chat_id: chatId, photo: inputFile },
  setChatStickerSet: { chat_id: chatId, sticker_set_name: z.string().min(1) },
  setChatTitle: { chat_id: chatId, title: z.string().min(1).max(255) },
  setGameScore: { user_id: userId, score: z.number().int().nonnegative(), force: z.boolean().optional() },
  setMyCommands: {
    commands: z
      .array(z.object({ command: z.string().min(1).max(32), description: z.string().min(3).max(256) }).strict())
      .max(100),
  },
  setPassportDataErrors: { user_id: userId, errors: z.array(jsonObject).min(1) },
  setStickerPositionInSet: { sticker: fileRef, position: z.number().int().nonnegative() },
  setStickerSetThumb: { name: z.string().min(1), user_id: userId, thumb: inputFile.optional() },
  setWebhook: {
    url: webhookUrl.describe("HTTPS url to send updates to, empty string removes the webhook"),
    certificate: inputFile.optional(),
    ip_address: z.string().optional(),
    max_connections: z.number().int().min(1).max(100).optional(),
    allowed_updates: z.array(z.string()).optional(),
    drop_pending_updates: z.boolean().optional(),
  },
  stopMessageLiveLocation: { ...editTarget, reply_markup: replyMarkup.optional() },
  stopPoll: { chat_id: chatId, message_id: messageId, reply_markup: replyMarkup.optional() },
  unbanChatMember: { chat_id: chatId, user_id: userId, only_if_banned: z.boolean().optional() },
  unpinAllChatMessages: { chat_id: chatId },
  unpinChatMessage: { chat_id: chatId, message_id: messageId },
  uploadStickerFile: { user_id: userId, png_sticker: inputFile },
};

/** Snake-cased tool name derived from a camel-cased operation id. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Strict Zod schema for one operation: generic pool plus its own fields. */
function schemaFor(operationId: string): z.ZodTypeAny {
  const specific = OP_FIELDS[operationId] ?? {};
  const shape: z.ZodRawShape = {};
  for (const key of Object.keys(GENERIC)) {
    if (!(key in specific)) {
      shape[key] = GENERIC[key as keyof typeof GENERIC] as z.ZodTypeAny;
    }
  }
  return z.object({ ...shape, ...specific }).strict();
}

/** Drops `undefined` entries so only explicitly supplied arguments are sent. */
function prune(args: Record<string, unknown>): Params {
  const out: Params = {};
  for (const [key, value] of Object.entries(args)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

function defineTool(operationId: string, path: string): McpTool {
  const inputSchema = schemaFor(operationId);
  return {
    name: toolName(operationId),
    description: `Telegram Bot API \`${path}\` operation.`,
    method: "POST",
    path,
    inputSchema,
    handler: (args: unknown, client: TelegramClient): Promise<unknown> => {
      assertPayloadBudget(args);
      const parsed = inputSchema.parse(args) as Record<string, unknown>;
      return client.call(operationId, prune(parsed));
    },
  };
}

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map((endpoint) =>
  defineTool(endpoint.operationId, endpoint.path)
);

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown, the payload is over budget or the arguments
 * fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: TelegramClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
