/** Path-template expansion with traversal-safe parameter encoding. */

/**
 * Expands `{name}` placeholders with URL-encoded values, rejecting values that
 * are empty or would smuggle a path separator or traversal sequence.
 */
export function expandPath(template: string, params: Record<string, unknown>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const raw = String(value);
    if (raw.length === 0 || raw === "." || raw === ".." || raw.includes("/") || raw.includes("\\")) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return encodeURIComponent(raw);
  });
}
