/**
 * Semantic MCP (Model Context Protocol) server surface for the Telegram Bot API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link TelegramClient}.
 *
 * Hardening (red-team round 1): free-form JSON arguments are validated against
 * a depth-, node- and length-bounded Zod schema, and every handler enforces an
 * iterative payload budget before parsing, so deeply nested or oversized
 * hostile payloads are rejected without recursion or ReDoS.
 */
import { z } from "zod";
import { TelegramClient } from "./client";

/** A single MCP tool exposing one Bot API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: TelegramClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: TelegramClient) => Promise<unknown>;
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
const boundedObject: z.ZodType<Record<string, unknown>> = z.record(z.string().max(128), jsonValue4);

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: "POST",
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: TelegramClient): Promise<unknown> => {
      assertPayloadBudget(args);
      return config.handler(config.inputSchema.parse(args), client);
    },
  };
}

// ---- shared parameter schemas ---------------------------------------------

const chatId = z.union([z.number().int(), z.string().min(1).max(256)]).describe("Target chat id or @channelusername");
const userId = z.number().int().describe("Telegram user identifier");
const messageId = z.number().int().describe("Message identifier inside the chat");
const fileRef = z.string().min(1).max(MAX_PAYLOAD_STRING).describe("file_id, HTTP URL, or attach:// reference");
const fileBlob = z.instanceof(Blob).describe("Binary file payload uploaded via multipart/form-data");
const inputFile = z.union([fileRef, fileBlob]).describe("File id/URL string or uploaded binary file");
const parseMode = z.enum(["Markdown", "MarkdownV2", "HTML"]).optional().describe("Entity parsing mode");
const replyMarkup = z
  .record(z.string(), z.unknown())
  .describe("JSON-serialized inline keyboard, reply keyboard, remove or force reply");
const messageEntity = z
  .object({
    type: z.string().min(1),
    offset: z.number().int().nonnegative(),
    length: z.number().int().nonnegative(),
    url: z.string().optional(),
    language: z.string().optional(),
  })
  .describe("Special entity inside message text");
const entities = z.array(messageEntity).describe("Explicit message entities");
const jsonObject: z.ZodType<Record<string, unknown>> = boundedObject.describe(
  "Bounded JSON object (depth, node and string length limited)"
);
const safeUrl = z.string().max(2048).refine((value) => /^https?:\/\//i.test(value), {
  message: "URL must use the http or https scheme",
});
const webhookUrl = z
  .string()
  .max(2048)
  .refine((value) => value === "" || /^https:\/\//i.test(value), {
    message: "Webhook URL must be empty or use the https scheme",
  });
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

/** Optional delivery controls shared by every sending method. */
const delivery = {
  disable_notification: z.boolean().optional().describe("Send the message silently"),
  reply_to_message_id: z.number().int().optional().describe("Reply to this message id"),
  allow_sending_without_reply: z.boolean().optional().describe("Deliver even if the reply target is missing"),
  reply_markup: replyMarkup.optional(),
};

/** Optional caption controls shared by media sending methods. */
const caption = {
  caption: z.string().optional().describe("Media caption, 0-1024 characters"),
  caption_entities: entities.optional(),
  parse_mode: parseMode,
};

/** Optional `chat_id`/`message_id`/`inline_message_id` addressing for edits. */
const editTarget = {
  chat_id: chatId.optional(),
  message_id: messageId.optional(),
  inline_message_id: z.string().optional().describe("Identifier of an inline message"),
};

const chatTarget = { chat_id: chatId };

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "add_sticker_to_set",
    description: "Adds a new sticker to a sticker set created by the bot.",
    path: "/addStickerToSet",
    inputSchema: z
      .object({
        user_id: userId,
        name: z.string().min(1).describe("Sticker set name"),
        emojis: z.string().min(1).describe("One or more emoji for the sticker"),
        png_sticker: inputFile.optional(),
        tgs_sticker: inputFile.optional(),
        mask_position: jsonObject.optional(),
      })
      .strict(),
    handler: (input, client) => client.addStickerToSet(input),
  }),
  defineTool({
    name: "answer_callback_query",
    description: "Sends an answer to a callback query from an inline keyboard.",
    path: "/answerCallbackQuery",
    inputSchema: z
      .object({
        callback_query_id: z.string().min(1).describe("Unique identifier of the query to answer"),
        text: z.string().optional().describe("Notification text, 0-200 characters"),
        show_alert: z.boolean().optional().describe("Show an alert instead of a notification"),
        url: safeUrl.optional().describe("Game URL opened by the client"),
        cache_time: z.number().int().nonnegative().optional(),
      })
      .strict(),
    handler: (input, client) => client.answerCallbackQuery(input),
  }),
  defineTool({
    name: "answer_inline_query",
    description: "Sends answers to an inline query, at most 50 results.",
    path: "/answerInlineQuery",
    inputSchema: z
      .object({
        inline_query_id: z.string().min(1),
        results: z.array(jsonObject).max(50),
        cache_time: z.number().int().nonnegative().optional(),
        is_personal: z.boolean().optional(),
        next_offset: z.string().max(64).optional(),
        switch_pm_text: z.string().optional(),
        switch_pm_parameter: z.string().optional(),
      })
      .strict(),
    handler: (input, client) => client.answerInlineQuery(input),
  }),
  defineTool({
    name: "answer_pre_checkout_query",
    description: "Replies to a pre-checkout query within 10 seconds.",
    path: "/answerPreCheckoutQuery",
    inputSchema: z
      .object({
        pre_checkout_query_id: z.string().min(1),
        ok: z.boolean().describe("True if the order may proceed"),
        error_message: z.string().optional().describe("Required when ok is false"),
      })
      .strict(),
    handler: (input, client) => client.answerPreCheckoutQuery(input),
  }),
  defineTool({
    name: "answer_shipping_query",
    description: "Replies to a shipping query with available options.",
    path: "/answerShippingQuery",
    inputSchema: z
      .object({
        shipping_query_id: z.string().min(1),
        ok: z.boolean().describe("True if delivery is possible"),
        shipping_options: z.array(jsonObject).optional(),
        error_message: z.string().optional().describe("Required when ok is false"),
      })
      .strict(),
    handler: (input, client) => client.answerShippingQuery(input),
  }),
  defineTool({
    name: "close",
    description: "Closes the bot instance before moving it to another server.",
    path: "/close",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.close(),
  }),
  defineTool({
    name: "copy_message",
    description: "Copies a message of any kind without a link to the original.",
    path: "/copyMessage",
    inputSchema: z
      .object({
        chat_id: chatId,
        from_chat_id: chatId,
        message_id: messageId,
        caption: z.string().optional(),
        caption_entities: entities.optional(),
        parse_mode: parseMode,
        ...delivery,
      })
      .strict(),
    handler: (input, client) => client.copyMessage(input),
  }),
  defineTool({
    name: "create_new_sticker_set",
    description: "Creates a sticker set owned by a user.",
    path: "/createNewStickerSet",
    inputSchema: z
      .object({
        user_id: userId,
        name: z.string().min(1),
        title: z.string().min(1).max(64),
        emojis: z.string().min(1),
        png_sticker: inputFile.optional(),
        tgs_sticker: inputFile.optional(),
        contains_masks: z.boolean().optional(),
        mask_position: jsonObject.optional(),
      })
      .strict(),
    handler: (input, client) => client.createNewStickerSet(input),
  }),
  defineTool({
    name: "delete_chat_photo",
    description: "Deletes the profile photo of a chat.",
    path: "/deleteChatPhoto",
    inputSchema: z.object(chatTarget).strict(),
    handler: (input, client) => client.deleteChatPhoto(input),
  }),
  defineTool({
    name: "delete_chat_sticker_set",
    description: "Removes the group sticker set from a supergroup.",
    path: "/deleteChatStickerSet",
    inputSchema: z.object(chatTarget).strict(),
    handler: (input, client) => client.deleteChatStickerSet(input),
  }),
  defineTool({
    name: "delete_message",
    description: "Deletes a message, including service messages.",
    path: "/deleteMessage",
    inputSchema: z.object({ chat_id: chatId, message_id: messageId }).strict(),
    handler: (input, client) => client.deleteMessage(input),
  }),
  defineTool({
    name: "delete_sticker_from_set",
    description: "Deletes a sticker from a set created by the bot.",
    path: "/deleteStickerFromSet",
    inputSchema: z.object({ sticker: fileRef }).strict(),
    handler: (input, client) => client.deleteStickerFromSet(input),
  }),
  defineTool({
    name: "delete_webhook",
    description: "Removes the webhook integration.",
    path: "/deleteWebhook",
    inputSchema: z.object({ drop_pending_updates: z.boolean().optional() }).strict(),
    handler: (input, client) => client.deleteWebhook(input),
  }),
  defineTool({
    name: "edit_message_caption",
    description: "Edits the caption of a message.",
    path: "/editMessageCaption",
    inputSchema: z
      .object({
        ...editTarget,
        caption: z.string().optional(),
        caption_entities: entities.optional(),
        parse_mode: parseMode,
        reply_markup: replyMarkup.optional(),
      })
      .strict(),
    handler: (input, client) => client.editMessageCaption(input),
  }),
  defineTool({
    name: "edit_message_live_location",
    description: "Edits a live location message before its live period expires.",
    path: "/editMessageLiveLocation",
    inputSchema: z
      .object({
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        ...editTarget,
        horizontal_accuracy: z.number().optional(),
        heading: z.number().int().min(1).max(360).optional(),
        proximity_alert_radius: z.number().int().min(1).max(100000).optional(),
        reply_markup: replyMarkup.optional(),
      })
      .strict(),
    handler: (input, client) => client.editMessageLiveLocation(input),
  }),
  defineTool({
    name: "edit_message_media",
    description: "Edits an animation, audio, document, photo or video message.",
    path: "/editMessageMedia",
    inputSchema: z
      .object({
        media: jsonObject.describe("JSON-serialized InputMedia object"),
        ...editTarget,
        reply_markup: replyMarkup.optional(),
      })
      .strict(),
    handler: (input, client) => client.editMessageMedia(input),
  }),
  defineTool({
    name: "edit_message_reply_markup",
    description: "Edits only the reply markup of a message.",
    path: "/editMessageReplyMarkup",
    inputSchema: z.object({ ...editTarget, reply_markup: replyMarkup.optional() }).strict(),
    handler: (input, client) => client.editMessageReplyMarkup(input),
  }),
  defineTool({
    name: "edit_message_text",
    description: "Edits the text of a message or a game message.",
    path: "/editMessageText",
    inputSchema: z
      .object({
        text: z.string().min(1).max(4096),
        ...editTarget,
        parse_mode: parseMode,
        entities: entities.optional(),
        disable_web_page_preview: z.boolean().optional(),
        reply_markup: replyMarkup.optional(),
      })
      .strict(),
    handler: (input, client) => client.editMessageText(input),
  }),
  defineTool({
    name: "export_chat_invite_link",
    description: "Generates a new invite link for a chat, revoking the previous one.",
    path: "/exportChatInviteLink",
    inputSchema: z.object(chatTarget).strict(),
    handler: (input, client) => client.exportChatInviteLink(input),
  }),
  defineTool({
    name: "forward_message",
    description: "Forwards a message of any kind to another chat.",
    path: "/forwardMessage",
    inputSchema: z
      .object({ chat_id: chatId, from_chat_id: chatId, message_id: messageId, ...delivery })
      .strict(),
    handler: (input, client) => client.forwardMessage(input),
  }),
  defineTool({
    name: "get_chat",
    description: "Returns up-to-date information about a chat.",
    path: "/getChat",
    inputSchema: z.object(chatTarget).strict(),
    handler: (input, client) => client.getChat(input),
  }),
  defineTool({
    name: "get_chat_administrators",
    description: "Lists the administrators of a chat.",
    path: "/getChatAdministrators",
    inputSchema: z.object(chatTarget).strict(),
    handler: (input, client) => client.getChatAdministrators(input),
  }),
  defineTool({
    name: "get_chat_member",
    description: "Returns information about a member of a chat.",
    path: "/getChatMember",
    inputSchema: z.object({ chat_id: chatId, user_id: userId }).strict(),
    handler: (input, client) => client.getChatMember(input),
  }),
  defineTool({
    name: "get_chat_members_count",
    description: "Returns the number of members in a chat.",
    path: "/getChatMembersCount",
    inputSchema: z.object(chatTarget).strict(),
    handler: (input, client) => client.getChatMembersCount(input),
  }),
  defineTool({
    name: "get_file",
    description: "Returns basic info about a file and prepares it for download.",
    path: "/getFile",
    inputSchema: z.object({ file_id: z.string().min(1) }).strict(),
    handler: (input, client) => client.getFile(input),
  }),
  defineTool({
    name: "get_game_high_scores",
    description: "Returns high score table data for a user and their neighbors.",
    path: "/getGameHighScores",
    inputSchema: z
      .object({
        user_id: userId,
        chat_id: z.number().int().optional(),
        message_id: messageId.optional(),
        inline_message_id: z.string().optional(),
      })
      .strict(),
    handler: (input, client) => client.getGameHighScores(input),
  }),
  defineTool({
    name: "get_me",
    description: "Tests the bot auth token and returns basic bot information.",
    path: "/getMe",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getMe(),
  }),
  defineTool({
    name: "get_my_commands",
    description: "Returns the current list of the bot's commands.",
    path: "/getMyCommands",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getMyCommands(),
  }),
  defineTool({
    name: "get_sticker_set",
    description: "Returns a sticker set by name.",
    path: "/getStickerSet",
    inputSchema: z.object({ name: z.string().min(1) }).strict(),
    handler: (input, client) => client.getStickerSet(input),
  }),
  defineTool({
    name: "get_updates",
    description: "Receives incoming updates using long polling.",
    path: "/getUpdates",
    inputSchema: z
      .object({
        offset: z.number().int().optional(),
        limit: z.number().int().min(1).max(100).optional(),
        timeout: z.number().int().nonnegative().optional(),
        allowed_updates: z.array(z.string()).optional(),
      })
      .strict(),
    handler: (input, client) => client.getUpdates(input),
  }),
  defineTool({
    name: "get_user_profile_photos",
    description: "Returns the profile photos of a user.",
    path: "/getUserProfilePhotos",
    inputSchema: z
      .object({
        user_id: userId,
        offset: z.number().int().optional(),
        limit: z.number().int().min(1).max(100).optional(),
      })
      .strict(),
    handler: (input, client) => client.getUserProfilePhotos(input),
  }),
  defineTool({
    name: "get_webhook_info",
    description: "Returns the current webhook status.",
    path: "/getWebhookInfo",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getWebhookInfo(),
  }),
  defineTool({
    name: "kick_chat_member",
    description: "Kicks a user from a group, supergroup or channel.",
    path: "/kickChatMember",
    inputSchema: z
      .object({ chat_id: chatId, user_id: userId, until_date: z.number().int().optional() })
      .strict(),
    handler: (input, client) => client.kickChatMember(input),
  }),
  defineTool({
    name: "leave_chat",
    description: "Leaves a group, supergroup or channel.",
    path: "/leaveChat",
    inputSchema: z.object(chatTarget).strict(),
    handler: (input, client) => client.leaveChat(input),
  }),
  defineTool({
    name: "log_out",
    description: "Logs out from the cloud Bot API server before running locally.",
    path: "/logOut",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.logOut(),
  }),
  defineTool({
    name: "pin_chat_message",
    description: "Pins a message in a chat.",
    path: "/pinChatMessage",
    inputSchema: z
      .object({ chat_id: chatId, message_id: messageId, disable_notification: z.boolean().optional() })
      .strict(),
    handler: (input, client) => client.pinChatMessage(input),
  }),
  defineTool({
    name: "promote_chat_member",
    description: "Promotes or demotes a user in a supergroup or channel.",
    path: "/promoteChatMember",
    inputSchema: z
      .object({
        chat_id: chatId,
        user_id: userId,
        can_change_info: z.boolean().optional(),
        can_post_messages: z.boolean().optional(),
        can_edit_messages: z.boolean().optional(),
        can_delete_messages: z.boolean().optional(),
        can_invite_users: z.boolean().optional(),
        can_restrict_members: z.boolean().optional(),
        can_pin_messages: z.boolean().optional(),
        can_promote_members: z.boolean().optional(),
        is_anonymous: z.boolean().optional(),
      })
      .strict(),
    handler: (input, client) => client.promoteChatMember(input),
  }),
  defineTool({
    name: "restrict_chat_member",
    description: "Restricts a user in a supergroup.",
    path: "/restrictChatMember",
    inputSchema: z
      .object({ chat_id: chatId, user_id: userId, permissions, until_date: z.number().int().optional() })
      .strict(),
    handler: (input, client) => client.restrictChatMember(input),
  }),
  defineTool({
    name: "send_animation",
    description: "Sends an animation file (GIF or silent MP4).",
    path: "/sendAnimation",
    inputSchema: z
      .object({
        chat_id: chatId,
        animation: inputFile,
        duration: z.number().int().optional(),
        width: z.number().int().optional(),
        height: z.number().int().optional(),
        thumb: inputFile.optional(),
        ...caption,
        ...delivery,
      })
      .strict(),
    handler: (input, client) => client.sendAnimation(input),
  }),
  defineTool({
    name: "send_audio",
    description: "Sends an audio file displayed in the music player.",
    path: "/sendAudio",
    inputSchema: z
      .object({
        chat_id: chatId,
        audio: inputFile,
        duration: z.number().int().optional(),
        performer: z.string().optional(),
        title: z.string().optional(),
        thumb: inputFile.optional(),
        ...caption,
        ...delivery,
      })
      .strict(),
    handler: (input, client) => client.sendAudio(input),
  }),
  defineTool({
    name: "send_chat_action",
    description: "Tells the user that something is happening on the bot side.",
    path: "/sendChatAction",
    inputSchema: z
      .object({
        chat_id: chatId,
        action: z
          .enum([
            "typing",
            "upload_photo",
            "record_video",
            "upload_video",
            "record_voice",
            "upload_voice",
            "upload_document",
            "find_location",
            "record_video_note",
            "upload_video_note",
          ])
          .describe("Type of action to broadcast"),
      })
      .strict(),
    handler: (input, client) => client.sendChatAction(input),
  }),
  defineTool({
    name: "send_contact",
    description: "Sends a phone contact.",
    path: "/sendContact",
    inputSchema: z
      .object({
        chat_id: chatId,
        phone_number: z.string().min(1),
        first_name: z.string().min(1),
        last_name: z.string().optional(),
        vcard: z.string().max(2048).optional(),
        ...delivery,
      })
      .strict(),
    handler: (input, client) => client.sendContact(input),
  }),
  defineTool({
    name: "send_dice",
    description: "Sends an animated emoji that displays a random value.",
    path: "/sendDice",
    inputSchema: z
      .object({
        chat_id: chatId,
        emoji: z.enum(["🎲", "🎯", "🏀", "⚽", "🎰"]).optional(),
        ...delivery,
      })
      .strict(),
    handler: (input, client) => client.sendDice(input),
  }),
  defineTool({
    name: "send_document",
    description: "Sends a general file.",
    path: "/sendDocument",
    inputSchema: z
      .object({
        chat_id: chatId,
        document: inputFile,
        thumb: inputFile.optional(),
        disable_content_type_detection: z.boolean().optional(),
        ...caption,
        ...delivery,
      })
      .strict(),
    handler: (input, client) => client.sendDocument(input),
  }),
  defineTool({
    name: "send_game",
    description: "Sends a game message.",
    path: "/sendGame",
    inputSchema: z
      .object({
        chat_id: z.number().int(),
        game_short_name: z.string().min(1),
        disable_notification: delivery.disable_notification,
        reply_to_message_id: delivery.reply_to_message_id,
        allow_sending_without_reply: delivery.allow_sending_without_reply,
        reply_markup: delivery.reply_markup,
      })
      .strict(),
    handler: (input, client) => client.sendGame(input),
  }),
  defineTool({
    name: "send_invoice",
    description: "Sends a payment invoice to a private chat.",
    path: "/sendInvoice",
    inputSchema: z
      .object({
        chat_id: z.number().int(),
        title: z.string().min(1).max(32),
        description: z.string().min(1).max(255),
        payload: z.string().min(1).max(128),
        provider_token: z.string().min(1),
        start_parameter: z.string().min(1),
        currency: z.string().length(3),
        prices: z.array(jsonObject).min(1),
        provider_data: z.string().optional(),
        photo_url: safeUrl.optional(),
        photo_size: z.number().int().optional(),
        photo_width: z.number().int().optional(),
        photo_height: z.number().int().optional(),
        need_name: z.boolean().optional(),
        need_phone_number: z.boolean().optional(),
        need_email: z.boolean().optional(),
        need_shipping_address: z.boolean().optional(),
        is_flexible: z.boolean().optional(),
        disable_notification: delivery.disable_notification,
        reply_to_message_id: delivery.reply_to_message_id,
        allow_sending_without_reply: delivery.allow_sending_without_reply,
        reply_markup: delivery.reply_markup,
        send_phone_number_to_provider: z.boolean().optional(),
        send_email_to_provider: z.boolean().optional(),
      })
      .strict(),
    handler: (input, client) => client.sendInvoice(input),
  }),
  defineTool({
    name: "send_location",
    description: "Sends a point on the map.",
    path: "/sendLocation",
    inputSchema: z
      .object({
        chat_id: chatId,
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        horizontal_accuracy: z.number().optional(),
        live_period: z.number().int().min(60).max(86400).optional(),
        heading: z.number().int().min(1).max(360).optional(),
        proximity_alert_radius: z.number().int().min(1).max(100000).optional(),
        ...delivery,
      })
      .strict(),
    handler: (input, client) => client.sendLocation(input),
  }),
  defineTool({
    name: "send_media_group",
    description: "Sends a group of photos, videos, documents or audios as an album.",
    path: "/sendMediaGroup",
    inputSchema: z
      .object({
        chat_id: chatId,
        media: z.array(jsonObject).min(2).max(10),
        disable_notification: delivery.disable_notification,
        reply_to_message_id: delivery.reply_to_message_id,
        allow_sending_without_reply: delivery.allow_sending_without_reply,
      })
      .strict(),
    handler: (input, client) => client.sendMediaGroup(input),
  }),
  defineTool({
    name: "send_message",
    description: "Sends a text message.",
    path: "/sendMessage",
    inputSchema: z
      .object({
        chat_id: chatId,
        text: z.string().min(1).max(4096),
        parse_mode: parseMode,
        entities: entities.optional(),
        disable_web_page_preview: z.boolean().optional(),
        ...delivery,
      })
      .strict(),
    handler: (input, client) => client.sendMessage(input),
  }),
  defineTool({
    name: "send_photo",
    description: "Sends a photo.",
    path: "/sendPhoto",
    inputSchema: z
      .object({ chat_id: chatId, photo: inputFile, ...caption, ...delivery })
      .strict(),
    handler: (input, client) => client.sendPhoto(input),
  }),
  defineTool({
    name: "send_poll",
    description: "Sends a native poll.",
    path: "/sendPoll",
    inputSchema: z
      .object({
        chat_id: chatId,
        question: z.string().min(1).max(300),
        options: z.array(z.string().min(1).max(100)).min(2).max(10),
        is_anonymous: z.boolean().optional(),
        type: z.enum(["quiz", "regular"]).optional(),
        allows_multiple_answers: z.boolean().optional(),
        correct_option_id: z.number().int().nonnegative().optional(),
        explanation: z.string().max(200).optional(),
        explanation_parse_mode: parseMode,
        explanation_entities: entities.optional(),
        open_period: z.number().int().min(5).max(600).optional(),
        close_date: z.number().int().optional(),
        is_closed: z.boolean().optional(),
        ...delivery,
      })
      .strict(),
    handler: (input, client) => client.sendPoll(input),
  }),
  defineTool({
    name: "send_sticker",
    description: "Sends a static WEBP or animated TGS sticker.",
    path: "/sendSticker",
    inputSchema: z.object({ chat_id: chatId, sticker: inputFile, ...delivery }).strict(),
    handler: (input, client) => client.sendSticker(input),
  }),
  defineTool({
    name: "send_venue",
    description: "Sends information about a venue.",
    path: "/sendVenue",
    inputSchema: z
      .object({
        chat_id: chatId,
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        title: z.string().min(1),
        address: z.string().min(1),
        foursquare_id: z.string().optional(),
        foursquare_type: z.string().optional(),
        google_place_id: z.string().optional(),
        google_place_type: z.string().optional(),
        ...delivery,
      })
      .strict(),
    handler: (input, client) => client.sendVenue(input),
  }),
  defineTool({
    name: "send_video",
    description: "Sends a video file.",
    path: "/sendVideo",
    inputSchema: z
      .object({
        chat_id: chatId,
        video: inputFile,
        duration: z.number().int().optional(),
        width: z.number().int().optional(),
        height: z.number().int().optional(),
        thumb: inputFile.optional(),
        supports_streaming: z.boolean().optional(),
        ...caption,
        ...delivery,
      })
      .strict(),
    handler: (input, client) => client.sendVideo(input),
  }),
  defineTool({
    name: "send_video_note",
    description: "Sends a rounded square video message.",
    path: "/sendVideoNote",
    inputSchema: z
      .object({
        chat_id: chatId,
        video_note: inputFile,
        duration: z.number().int().optional(),
        length: z.number().int().optional(),
        thumb: inputFile.optional(),
        ...delivery,
      })
      .strict(),
    handler: (input, client) => client.sendVideoNote(input),
  }),
  defineTool({
    name: "send_voice",
    description: "Sends a voice message.",
    path: "/sendVoice",
    inputSchema: z
      .object({
        chat_id: chatId,
        voice: inputFile,
        duration: z.number().int().optional(),
        ...caption,
        ...delivery,
      })
      .strict(),
    handler: (input, client) => client.sendVoice(input),
  }),
  defineTool({
    name: "set_chat_administrator_custom_title",
    description: "Sets a custom title for an administrator promoted by the bot.",
    path: "/setChatAdministratorCustomTitle",
    inputSchema: z
      .object({
        chat_id: chatId,
        user_id: userId,
        custom_title: z.string().max(16).describe("New custom title, 0-16 characters"),
      })
      .strict(),
    handler: (input, client) => client.setChatAdministratorCustomTitle(input),
  }),
  defineTool({
    name: "set_chat_description",
    description: "Changes the description of a group, supergroup or channel.",
    path: "/setChatDescription",
    inputSchema: z
      .object({ chat_id: chatId, description: z.string().max(255).optional() })
      .strict(),
    handler: (input, client) => client.setChatDescription(input),
  }),
  defineTool({
    name: "set_chat_permissions",
    description: "Sets default chat permissions for all members.",
    path: "/setChatPermissions",
    inputSchema: z.object({ chat_id: chatId, permissions }).strict(),
    handler: (input, client) => client.setChatPermissions(input),
  }),
  defineTool({
    name: "set_chat_photo",
    description: "Sets a new profile photo for a chat.",
    path: "/setChatPhoto",
    inputSchema: z.object({ chat_id: chatId, photo: inputFile }).strict(),
    handler: (input, client) => client.setChatPhoto(input),
  }),
  defineTool({
    name: "set_chat_sticker_set",
    description: "Sets a new group sticker set for a supergroup.",
    path: "/setChatStickerSet",
    inputSchema: z.object({ chat_id: chatId, sticker_set_name: z.string().min(1) }).strict(),
    handler: (input, client) => client.setChatStickerSet(input),
  }),
  defineTool({
    name: "set_chat_title",
    description: "Changes the title of a chat.",
    path: "/setChatTitle",
    inputSchema: z.object({ chat_id: chatId, title: z.string().min(1).max(255) }).strict(),
    handler: (input, client) => client.setChatTitle(input),
  }),
  defineTool({
    name: "set_game_score",
    description: "Sets the score of a user in a game.",
    path: "/setGameScore",
    inputSchema: z
      .object({
        user_id: userId,
        score: z.number().int().nonnegative(),
        force: z.boolean().optional(),
        disable_edit_message: z.boolean().optional(),
        chat_id: z.number().int().optional(),
        message_id: messageId.optional(),
        inline_message_id: z.string().optional(),
      })
      .strict(),
    handler: (input, client) => client.setGameScore(input),
  }),
  defineTool({
    name: "set_my_commands",
    description: "Replaces the list of the bot's commands.",
    path: "/setMyCommands",
    inputSchema: z
      .object({
        commands: z
          .array(z.object({ command: z.string().min(1).max(32), description: z.string().min(3).max(256) }).strict())
          .max(100),
      })
      .strict(),
    handler: (input, client) => client.setMyCommands(input),
  }),
  defineTool({
    name: "set_passport_data_errors",
    description: "Informs a user that Telegram Passport elements contain errors.",
    path: "/setPassportDataErrors",
    inputSchema: z.object({ user_id: userId, errors: z.array(jsonObject).min(1) }).strict(),
    handler: (input, client) => client.setPassportDataErrors(input),
  }),
  defineTool({
    name: "set_sticker_position_in_set",
    description: "Moves a sticker to a specific position in a set.",
    path: "/setStickerPositionInSet",
    inputSchema: z.object({ sticker: fileRef, position: z.number().int().nonnegative() }).strict(),
    handler: (input, client) => client.setStickerPositionInSet(input),
  }),
  defineTool({
    name: "set_sticker_set_thumb",
    description: "Sets the thumbnail of a sticker set.",
    path: "/setStickerSetThumb",
    inputSchema: z.object({ name: z.string().min(1), user_id: userId, thumb: inputFile.optional() }).strict(),
    handler: (input, client) => client.setStickerSetThumb(input),
  }),
  defineTool({
    name: "set_webhook",
    description: "Specifies a webhook URL for incoming updates.",
    path: "/setWebhook",
    inputSchema: z
      .object({
        url: webhookUrl.describe("HTTPS url to send updates to, empty string removes the webhook"),
        certificate: inputFile.optional(),
        ip_address: z.string().optional(),
        max_connections: z.number().int().min(1).max(100).optional(),
        allowed_updates: z.array(z.string()).optional(),
        drop_pending_updates: z.boolean().optional(),
      })
      .strict(),
    handler: (input, client) => client.setWebhook(input),
  }),
  defineTool({
    name: "stop_message_live_location",
    description: "Stops updating a live location message before its live period expires.",
    path: "/stopMessageLiveLocation",
    inputSchema: z.object({ ...editTarget, reply_markup: replyMarkup.optional() }).strict(),
    handler: (input, client) => client.stopMessageLiveLocation(input),
  }),
  defineTool({
    name: "stop_poll",
    description: "Stops a poll sent by the bot and returns the final results.",
    path: "/stopPoll",
    inputSchema: z
      .object({ chat_id: chatId, message_id: messageId, reply_markup: replyMarkup.optional() })
      .strict(),
    handler: (input, client) => client.stopPoll(input),
  }),
  defineTool({
    name: "unban_chat_member",
    description: "Unbans a previously kicked user in a supergroup or channel.",
    path: "/unbanChatMember",
    inputSchema: z
      .object({ chat_id: chatId, user_id: userId, only_if_banned: z.boolean().optional() })
      .strict(),
    handler: (input, client) => client.unbanChatMember(input),
  }),
  defineTool({
    name: "unpin_all_chat_messages",
    description: "Clears the list of pinned messages in a chat.",
    path: "/unpinAllChatMessages",
    inputSchema: z.object(chatTarget).strict(),
    handler: (input, client) => client.unpinAllChatMessages(input),
  }),
  defineTool({
    name: "unpin_chat_message",
    description: "Removes a message from the list of pinned messages in a chat.",
    path: "/unpinChatMessage",
    inputSchema: z.object({ chat_id: chatId, message_id: messageId }).strict(),
    handler: (input, client) => client.unpinChatMessage(input),
  }),
  defineTool({
    name: "upload_sticker_file",
    description: "Uploads a PNG sticker file for later use in sticker set methods.",
    path: "/uploadStickerFile",
    inputSchema: z.object({ user_id: userId, png_sticker: inputFile }).strict(),
    handler: (input, client) => client.uploadStickerFile(input),
  }),
];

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
