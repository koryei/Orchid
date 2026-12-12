/**
 * Barrel of the Azure Peering kit: the types, the endpoint table, the request
 * pipeline and the MCP surface shared by the package and its tests.
 */
export * from "./types";
export * from "./transport-types";
export * from "./hardening";
export * from "./naming";
export * from "./endpoints";
export * from "./transport";
export * from "./mcp-core";
export { META, type Meta, type QueryField } from "./meta";
