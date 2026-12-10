/** Encode one path segment, rejecting traversal segments. */
function encodeSegment(segment: string): string {
  if (segment === "." || segment === "..") {
    throw new Error(`Unsafe path segment: ${segment}`);
  }
  return encodeURIComponent(segment);
}

/**
 * Substitute `{param}` placeholders with path values.
 *
 * Resource names (for example `operations/abc`) keep their `/` separators so
 * Google API routes stay addressable, while every segment is percent-encoded
 * and `.`/`..` segments are rejected to block path traversal.
 */
export function fillPath(template: string, params: Record<string, string> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value.split("/").map(encodeSegment).join("/");
  });
}
