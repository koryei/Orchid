/**
 * Defaults re-exported for consumers that only need the service coordinates
 * or the operation table, without pulling in the client or the MCP server.
 */
export { DEFAULT_BASE_URL, DEFAULT_REGION } from "./client";

export { ROWS } from "./rows";

export type { OperationNames, Row } from "./rows";
