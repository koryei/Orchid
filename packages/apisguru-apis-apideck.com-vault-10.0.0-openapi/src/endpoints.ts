/**
 * The single source of truth for the Apideck Vault surface.
 *
 * Every OpenAPI operation is one compact row `[method, path, operationId]`.
 * The SDK client, the endpoint manifest and the MCP server are all derived
 * from this table, so an operation can never drift between them.
 */
export const ROWS = [
  ["GET", "/vault/authorize/{service_id}/{application_id}", "connectionsAuthorize"],
  ["GET", "/vault/callback", "connectionsCallback"],
  ["GET", "/vault/connections", "connectionsAll"],
  ["DELETE", "/vault/connections/{unified_api}/{service_id}", "connectionsDelete"],
  ["GET", "/vault/connections/{unified_api}/{service_id}", "connectionsOne"],
  ["PATCH", "/vault/connections/{unified_api}/{service_id}", "connectionsUpdate"],
  ["POST", "/vault/connections/{unified_api}/{service_id}", "connectionsAdd"],
  ["POST", "/vault/connections/{unified_api}/{service_id}/import", "connectionsImport"],
  ["POST", "/vault/connections/{unified_api}/{service_id}/token", "connectionsToken"],
  ["GET", "/vault/connections/{unified_api}/{service_id}/{resource}/config", "connectionSettingsAll"],
  ["PATCH", "/vault/connections/{unified_api}/{service_id}/{resource}/config", "connectionSettingsUpdate"],
  ["GET", "/vault/connections/{unified_api}/{service_id}/{resource}/custom-fields", "customFieldsAll"],
  ["GET", "/vault/connections/{unified_api}/{service_id}/{resource}/example", "connectionsExample"],
  ["GET", "/vault/connections/{unified_api}/{service_id}/{resource}/schema", "connectionsSchema"],
  ["GET", "/vault/consumers", "consumersAll"],
  ["POST", "/vault/consumers", "consumersAdd"],
  ["DELETE", "/vault/consumers/{consumer_id}", "consumersDelete"],
  ["GET", "/vault/consumers/{consumer_id}", "consumersOne"],
  ["PATCH", "/vault/consumers/{consumer_id}", "consumersUpdate"],
  ["GET", "/vault/consumers/{consumer_id}/stats", "consumerRequestCountsAll"],
  ["DELETE", "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}", "customMappingsDelete"],
  ["GET", "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}", "customMappingsOne"],
  ["PATCH", "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}", "customMappingsUpdate"],
  ["POST", "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}", "customMappingsAdd"],
  ["GET", "/vault/logs", "logsAll"],
  ["GET", "/vault/revoke/{service_id}/{application_id}", "connectionsRevoke"],
  ["POST", "/vault/sessions", "sessionsCreate"],
] as const;

/** One row of the operation table. */
export type Row = (typeof ROWS)[number];

/** Every operation id declared by the table. */
export type OperationId = Row[2];

/** `unifiedApi` -> `unified_api` (OpenAPI parameter names are snake_case). */
export function snake(name: string): string {
  return name.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`);
}

/** `unified_api` -> `unifiedApi` (TypeScript callers use camelCase). */
export function camel(name: string): string {
  return name.replace(/_([a-z])/g, (_match, char: string) => char.toUpperCase());
}
