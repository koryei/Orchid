/**
 * Public entry point of the Azure Resource Management SDK and MCP server.
 *
 * The request engine, the hostile-input guards and the Zod schema builders are
 * re-exported from the shared kit so callers see one flat surface.
 */
export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  linkAbort,
  pathNames,
  safePath,
  type EndpointSpec,
  type OrchidClientOptions,
  type QueryValue,
  type RequestSettings,
} from "./client";

export type * from "./types";

export { GROUPS, type Group, type Op } from "./endpoints";
export { MOVE_GROUPS } from "./groups-patch";

export {
  MCP_SERVER,
  MCP_TOOLS,
  PAYLOAD_LIMITS,
  createMcpServer,
  createMcpTools,
  isBoundedJsonValue,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";

export {
  DEFAULT_LIMITS,
  boundedString,
  isBoundedJson,
  isSafePathValue,
  jsonObjectSchema,
  pathParamSchema,
  sanitizeText,
  statusOfError,
  type McpLimits,
} from "@factory/core/kits/apisguru-apis-azure.com-resources-2019-03-01-swagger/mcp-kit";

export {
  headerName,
  headerValue,
  noControls,
  redact,
  safePayload,
  safeQuery,
  sleep,
} from "@factory/core/kits/apisguru-apis-azure.com-resources-2019-03-01-swagger/guards";
