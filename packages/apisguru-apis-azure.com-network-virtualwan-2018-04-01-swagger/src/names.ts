/**
 * Operation-id → method/tool name conversion, shared by the SDK client and the
 * MCP server so both derive names from the same endpoint table row.
 */

/** Lower-cased words of an operation id, split on `_` and camel humps. */
function words(operationId: string): string[] {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[\s_]+/)
    .filter((word) => word.length > 0)
    .map((word) => word.toLowerCase());
}

/** `VirtualHubs_List` → `virtualHubsList`; acronyms collapse (`VirtualWANs` → `virtualWans`). */
export function camel(operationId: string): string {
  return words(operationId)
    .map((word, index) => (index === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join("");
}

/** `VirtualHubs_List` → `virtual_hubs_list` (MCP tool name). */
export function snake(operationId: string): string {
  return words(operationId).join("_");
}
