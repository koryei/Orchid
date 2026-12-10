/**
 * Public entry point for the Botschaft API SDK and MCP server.
 */
export { BotschaftClient, BotschaftApiError, SDK_ENDPOINTS, buildUrl } from "./client";
export type { BotschaftClientOptions, QueryParams, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type {
  Config,
  DiscordMessageRequest,
  HttpValidationError,
  JsonObject,
  JsonPrimitive,
  JsonValue,
  SlackMessageRequest,
  SnsMessageRequest,
  TwilioMessageRequest,
  ValidationError,
} from "./types";
