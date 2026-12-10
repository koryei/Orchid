/**
 * Fill a path template such as `/v1/{parent}/lakes` with encoded parameter values.
 * Every placeholder must be provided. Slashes are preserved (resource names are
 * hierarchical) but `.`/`..` segments and CRLF sequences are rejected.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (/[\r\n]/.test(value)) {
      throw new Error(`Invalid CRLF sequence in path parameter: ${key}`);
    }
    const segments = value.split("/");
    if (segments.some((segment) => segment === "." || segment === "..")) {
      throw new Error(`Invalid path parameter (traversal blocked): ${key}`);
    }
    return segments.map((segment) => encodeURIComponent(segment)).join("/");
  });
}
