/**
 * Strict Zod input schemas and the hostile-input guard of the MCP server.
 *
 * The schemas live in `@factory/core` with the rest of the shared Azure code.
 */
export {
  MAX_MCP_ARRAY_LENGTH,
  MAX_MCP_INPUT_BYTES,
  MAX_MCP_INPUT_DEPTH,
  MAX_MCP_STRING_LENGTH,
  UnsafeMcpInputError,
  assertSafeInput,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-04-01-swagger/mcp-schemas";
