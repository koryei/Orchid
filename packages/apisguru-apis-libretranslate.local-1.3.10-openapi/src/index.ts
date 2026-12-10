/**
 * Public entry point for the LibreTranslate SDK and MCP server package.
 */
export {
  LibreTranslateApiError,
  LibreTranslateClient,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type {
  Detection,
  Detections,
  ErrorResponse,
  FrontendSettings,
  Language,
  LanguagePairEntry,
  Languages,
  LibreTranslateClientOptions,
  SdkEndpoint,
  SuggestInput,
  SuggestResponse,
  TranslateFileInput,
  TranslateFileResponse,
  TranslateInput,
  TranslateResponse,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
