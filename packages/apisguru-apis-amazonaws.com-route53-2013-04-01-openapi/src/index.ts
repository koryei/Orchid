/** Public surface of the Amazon Route 53 SDK and MCP server. */
export * from "./client";

export {
  appendQuery,
  decodeFully,
  encodePathParam,
  fillPath,
  resolveSameOrigin,
  splitTemplate,
} from "./url";

export type { QueryParams, QueryValue, TemplateParts } from "./url";

export {
  SingleFlight,
  assertSafeHeader,
  assertSafeHeaders,
  assertSafeKey,
  assertSafeStructure,
  describeError,
  isUnsafeKey,
  redactSecrets,
} from "./security";

export type { StructureLimits } from "./security";

export { HardenedRoute53Client, createHardenedClient, guardedFetch } from "./hardened";

export { SAFE_MCP_TOOLS, callToolSafely, collectInputStrings, findSafeTool, hardenTool } from "./safe-mcp";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, Route53RecordType } from "./mcp";
