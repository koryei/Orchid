/**
 * Path helpers for the MediaStore Data Plane.
 *
 * The `Path` parameter of every object operation is itself a slash-separated
 * key such as `premium/canada/mlaw.avi`. Encoding therefore happens per
 * segment: each segment is validated against the OpenAPI pattern and
 * percent-encoded, while the `/` separators are preserved. Dot-segments are
 * refused so a hostile value can never climb out of the container.
 */
const SEGMENT_PATTERN = /^[A-Za-z0-9_.\-~]+$/;

/** Maximum number of folder segments allowed by the specification. */
export const MAX_PATH_DEPTH = 10;

/** Maximum length of the whole path, in characters. */
export const MAX_PATH_LENGTH = 900;

/** Percent-encodes one path segment, refusing traversal and separators. */
export function encodePathSegment(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw === "." || raw === ".." || raw.includes("..") || /%2e/i.test(raw) || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function splitSafe(value: string | number): string[] {
  const raw = String(value);
  if (raw.length > MAX_PATH_LENGTH) {
    throw new Error(`Path parameter longer than ${MAX_PATH_LENGTH} characters`);
  }
  if (raw.includes("\\") || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/").filter((segment) => segment.length > 0);
  if (segments.length > MAX_PATH_DEPTH + 1) {
    throw new Error(`Path parameter deeper than ${MAX_PATH_DEPTH} folders`);
  }
  for (const segment of segments) {
    if (segment === "." || segment === ".." || !SEGMENT_PATTERN.test(segment)) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return segments;
}

/** Normalises and encodes a MediaStore object path such as `premium/canada/mlaw.avi`. */
export function encodeObjectPath(value: string | number): string {
  const segments = splitSafe(value);
  if (segments.length === 0) {
    throw new Error("Empty path parameter");
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

/**
 * Encodes a `ListItems` path query value, preserving its optional leading and
 * trailing slashes. The empty path addresses the container root and encodes
 * as `/`.
 */
export function encodeListPath(value: string | number): string {
  const raw = String(value);
  const segments = splitSafe(raw);
  if (segments.length === 0) {
    return "/";
  }
  const body = segments.map((segment) => encodeURIComponent(segment)).join("/");
  const leading = raw.startsWith("/") ? "/" : "";
  const trailing = raw.endsWith("/") ? "/" : "";
  return `${leading}${body}${trailing}`;
}
