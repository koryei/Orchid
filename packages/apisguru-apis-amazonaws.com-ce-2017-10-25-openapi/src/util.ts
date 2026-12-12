/**
 * Package-local helpers that the SDK and the MCP server share.
 *
 * Both surfaces address operations by id, so the runtime method lookup lives
 * here instead of being repeated in each of them.
 */
export { operationMethod } from "./methods";
