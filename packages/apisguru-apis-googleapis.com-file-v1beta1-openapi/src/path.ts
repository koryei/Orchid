/** Value accepted as a path or query parameter. */
export type PathValue = string | number | boolean | null | undefined;

/**
 * Escape a path-parameter value while preserving the `/` hierarchy of Google
 * resource names (`projects/p/locations/l/instances/i`), escaping CRLF and
 * rejecting `.`/`..` traversal segments.
 */
export function encodePathValue(value: PathValue): string {
  if (value === undefined || value === null) {
    return "";
  }
  return String(value)
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal segment rejected in path parameter");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}
