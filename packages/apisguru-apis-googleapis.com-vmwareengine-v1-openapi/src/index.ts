/**
 * Public surface of the Google VMware Engine API v1 package.
 *
 * Re-exports the zero-dependency SDK client, its error type and endpoint
 * manifest, the hardening guards, the semantic MCP server tools, and every
 * shared type.
 */
export {
  VmwareEngineClient,
  VmwareEngineApiError,
  SDK_ENDPOINTS,
  buildUrl,
  pathParamNames,
} from "./client";
export type {
  SdkEndpoint,
  CommonQuery,
  PageQuery,
  ListQuery,
  MutationQuery,
  RequestOptions,
  VmwareEngineClientOptions,
} from "./client";
export {
  UNSAFE_KEYS,
  SENSITIVE_QUERY_PARAMS,
  MAX_INPUT_DEPTH,
  MAX_INPUT_NODES,
  MAX_INPUT_STRING,
  MAX_PATH_PARAM,
  assertSafeInput,
  decodePathSegment,
  encodePathValue,
  guardHeaderName,
  guardHeaderValue,
  redactUrl,
  resolveBaseUrl,
} from "./security";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
