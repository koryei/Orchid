/** Hostile-input screening for MCP tool calls of the Climate FieldView server. */
export {
  assertSafeMcpInput,
  createHardenedMcpServer,
  createHardenedMcpTools,
  hardenTool,
  safeRecord,
} from "@factory/core/kits/apisguru-apis-climate.com-4.0.11-openapi/guard";
export type { InputLimits } from "@factory/core/kits/apisguru-apis-climate.com-4.0.11-openapi/guard";
