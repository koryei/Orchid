/**
 * Naming helpers for generated MCP tool surfaces: an operation id such as
 * `PeerAsns_CreateOrUpdate` becomes the tool name `peer_asns_create_or_update`.
 */

/** Splits camelCase boundaries and lowercases the result. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}
