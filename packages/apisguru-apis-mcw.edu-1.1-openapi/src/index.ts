/**
 * Public entry point for the RGD SDK and MCP server.
 */
export {
  ApiError,
  buildUrl,
  parseBase,
  pathParamNames,
  safeHeaders,
  DEFAULT_BASE_URL,
} from "./core.js";

export type {
  ClientConfig,
  EndpointSpec,
  FetchLike,
  HttpMethod,
  Json,
  OperationSpec,
  Params,
  RequestOptions,
} from "./core.js";

export { ALL_OPERATIONS, SDK_ENDPOINTS, XDB_SOURCES, getOperation } from "./endpoints/operations.js";
export { SDK_METHODS, SDK_METHOD_NAMES } from "./endpoints/methods.js";
export { RgdClient, createClient } from "./client-impl.js";
export type { AuthConfig, RgdClientOptions } from "./client-impl.js";
export { SingleFlight } from "./single-flight.js";
export {
  assertBounded,
  assertLinearInput,
  assertSafeHeader,
  encodePathSegment,
  fullyDecode,
  isPollutingKey,
  isSensitiveHeader,
  redactSecrets,
  sanitizeRecord,
} from "./security.js";

export {
  MCP_TOOLS,
  callTool,
  createToolContext,
  defineTool,
  listTools,
} from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
