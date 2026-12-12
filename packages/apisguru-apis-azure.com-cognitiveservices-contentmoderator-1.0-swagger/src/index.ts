/**
 * Public surface of the Azure Content Moderator SDK and its MCP server.
 *
 * The transport, the route table, the input guards and the domain models live
 * in the shared `@factory/core` kit for this API, so this entry point only
 * re-exports them.
 */
export * from "./client";
export * from "./mcp";
