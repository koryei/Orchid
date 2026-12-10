/**
 * Path templating helpers for the SDK.
 *
 * Google resource names are hierarchical (`projects/p/locations/l/memberships/m`),
 * so each placeholder is expanded segment by segment: every segment is
 * percent-encoded while the `/` separators are preserved. This keeps traversal
 * payloads (`..`, encoded slashes, backslashes) inside a single segment instead
 * of letting them rewrite the request path.
 */

/** Encodes one path segment, neutralising dot-segments that URL parsing would collapse. */
function encodeSegment(segment: string): string {
  if (segment === "." || segment === "..") {
    return segment.replace(/\./g, "%2E");
  }
  return encodeURIComponent(segment);
}

/** Encodes one path value, preserving `/` as a hierarchical separator. */
export function encodePathValue(value: string): string {
  return value.split("/").map(encodeSegment).join("/");
}

/** Substitutes `{placeholder}` occurrences in `template` with encoded values. */
export function fillPath(template: string, params: Record<string, string>): string {
  let out = template;
  for (const [key, value] of Object.entries(params)) {
    out = out.split(`{${key}}`).join(encodePathValue(value));
  }
  return out;
}
