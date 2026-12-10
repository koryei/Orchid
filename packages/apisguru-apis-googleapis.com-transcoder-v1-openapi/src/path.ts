/**
 * Path safety helpers shared by the SDK client and the MCP tools.
 * Every resource name is encoded per segment so that traversal segments and
 * control characters can never escape the configured API base URL.
 */

export function encodeResource(value: string): string {
  if (value.length === 0) {
    throw new Error("Resource name must not be empty");
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal segment rejected");
      }
      if (/[\u0000-\u001f\u007f]/.test(segment)) {
        throw new Error("Control characters rejected in resource name");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/** Substitutes `{param}` placeholders in an OpenAPI path template. */
export function renderPath(template: string, vars: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = vars[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeResource(value);
  });
}
