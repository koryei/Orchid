/** Encode a resource name as a URL path, keeping `/` separators and blocking traversal. */
export function encodeSegment(value: string): string {
  const segments = value.split("/");
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error("Path traversal segment rejected");
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}
