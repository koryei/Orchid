/**
 * Envelope limits applied to every MCP tool input on top of the per-field Zod
 * bounds, so a hostile caller cannot smuggle unbounded strings, huge arrays,
 * prototype keys or pathologically deep objects past a schema.
 */
export const MCP_MAX_STRING = 4096;
export const MCP_MAX_ARRAY = 256;
export const MCP_MAX_DEPTH = 12;
export const MCP_UNSAFE = "Unsafe input refused";

/** Returns `true` when `value` breaks an envelope limit at any depth. */
export function exceedsEnvelope(value: unknown, depth = 0): boolean {
  if (depth > MCP_MAX_DEPTH) {
    return true;
  }
  if (typeof value === "string") {
    return value.length > MCP_MAX_STRING;
  }
  if (Array.isArray(value)) {
    if (value.length > MCP_MAX_ARRAY) {
      return true;
    }
    return value.some((item) => exceedsEnvelope(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        return true;
      }
      if (exceedsEnvelope((value as Record<string, unknown>)[key], depth + 1)) {
        return true;
      }
    }
  }
  return false;
}
