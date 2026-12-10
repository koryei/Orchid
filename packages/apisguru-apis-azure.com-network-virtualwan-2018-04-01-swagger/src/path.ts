/**
 * Path-template expansion shared by the VirtualWAN SDK client and MCP server.
 *
 * Every `{placeholder}` value is percent-encoded so caller-supplied input can
 * never escape its path segment (no path traversal) nor inject CRLF sequences
 * into the request line.
 */

/** Fill `{placeholder}` segments of an OpenAPI path template. */
export function buildPath(template: string, params: Readonly<Record<string, unknown>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const raw = params[key];
    if (raw === undefined || raw === null || String(raw).length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(String(raw));
  });
}
