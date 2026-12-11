export {
  DEFAULT_BASE_URL,
  LegalEntityClient,
  LegalEntityError,
  SDK_ENDPOINTS,
  SecurityError,
  createClient,
  type RequestOptions,
} from "./client";

export * from "./types";

export {
  DEFAULT_ALLOWED_HOSTS,
  MAX_BODY_CHARS,
  MAX_BODY_DEPTH,
  MAX_PARAM_CHARS,
  assertNoPrototypePollution,
  assertSafeBaseUrl,
  assertSafePayload,
  createSingleFlight,
  isHostAllowed,
  isInternalHost,
  redactSecrets,
  safeAssign,
  safeHeader,
  safeLogValue,
  safePathParam,
  scanPayload,
  type SecurityCode,
} from "./security";

export { MCP_TOOLS, createHardenedMcpTools, createMcpTools, findTool, type MCPTool } from "./mcp";
