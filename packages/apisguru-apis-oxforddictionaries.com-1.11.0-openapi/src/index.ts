export {
  ApiError,
  OxfordDictionariesClient,
  SDK_ENDPOINTS,
  createClient,
  parseRetryAfter,
} from "./impl";
export * from "./types";
export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
export { RefreshingAuth, tokenProvider, type RefreshingAuthOptions, type TokenSet } from "./auth";
export {
  HardenedClient,
  createHardenedClient,
  createHardenedMcpServer,
  safeErrorMessage,
  safeTokenProvider,
  type SecretList,
} from "./guard";
export {
  MAX_INPUT_DEPTH,
  MAX_INPUT_NODES,
  MAX_INPUT_STRING,
  MAX_PATH_PARAM_LENGTH,
  MAX_QUERY_VALUE_LENGTH,
  MAX_TOKEN_LENGTH,
  appendQuery,
  assertBoundedInput,
  assertSafeBaseUrl,
  assertSafeKey,
  encodePathValue,
  sanitizeAccessToken,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  scrubMessage,
} from "./security";
