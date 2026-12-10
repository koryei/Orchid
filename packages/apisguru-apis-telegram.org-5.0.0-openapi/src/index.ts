/**
 * Public entry point for the Telegram Bot API 5.0.0 SDK and MCP server.
 *
 * Re-exports the zero-dependency client, the shared types and the semantic MCP
 * tool surface.
 */
export { TelegramClient, TelegramApiError, SDK_ENDPOINTS, buildUrl } from "./client";
export type { Params, SdkEndpoint, TelegramClientOptions } from "./client";

export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";

export type {
  BotCommand,
  Chat,
  ChatId,
  ChatMember,
  ChatPermissions,
  FileInfo,
  GameHighScore,
  InputFile,
  JsonObject,
  JsonPrimitive,
  JsonValue,
  MaskPosition,
  Message,
  MessageEntity,
  MessageId,
  Poll,
  StickerSet,
  TelegramErrorResponse,
  TelegramResponse,
  Update,
  User,
  UserProfilePhotos,
  WebhookInfo,
} from "./types";
