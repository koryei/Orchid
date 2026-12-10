/**
 * JSON-RPC 2.0 transport facade for the MCP server.
 *
 * Re-exports the protocol surface implemented in `mcp.ts` under a stable
 * module path so embedders can import the wire layer without pulling in the
 * tool definitions.
 */

export {
  JSON_RPC_INVALID_PARAMS,
  JSON_RPC_INVALID_REQUEST,
  JSON_RPC_METHOD_NOT_FOUND,
  MCP_PROTOCOL_VERSION,
  handleJsonRpc,
  listMcpTools,
  type JsonRpcError,
  type JsonRpcRequest,
  type JsonRpcResponse,
} from "./mcp.js";
