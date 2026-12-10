import type { PathValue } from "./client";

/**
 * Validates a path parameter that may itself be a hierarchical Google
 * resource name such as `projects/p/tenants/t1`. Each segment is validated
 * and encoded independently so traversal and injection stay impossible.
 */
export function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\u0000-\u001f\u007f\\]/.test(raw) || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const encoded: string[] = [];
  for (const segment of raw.split("/")) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}
