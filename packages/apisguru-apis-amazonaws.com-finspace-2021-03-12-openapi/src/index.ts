export {
  FinSpaceClient,
  FinSpaceApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  DEFAULT_JSON_LIMITS,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export * from "./types";
export type { FinSpaceOperations } from "./operations";

export {
  appendQuery,
  assertSafeHeader,
  assertSafeValue,
  encodePathParam,
  fillPath,
  isUnsafeKey,
  resolveSameOrigin,
  safeAssign,
  splitTemplate,
} from "./url";

export {
  assertJsonDepth,
  parseJsonBounded,
  redactSecrets,
  safeJsonStringify,
  sanitizeInput,
  MAX_INPUT_DEPTH,
} from "./security";

export type { QueryParams, QueryValue, TemplateParts } from "./url";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { FinSpaceClientToken, FinSpaceTagMap, McpTool } from "./mcp";
