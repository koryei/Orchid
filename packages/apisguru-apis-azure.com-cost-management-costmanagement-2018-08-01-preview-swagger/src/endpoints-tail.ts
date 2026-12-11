/**
 * Path helpers shared by the endpoint table and the SDK client.
 */

/** Percent-encode one path segment, preventing path traversal via ids. */
export function seg(value: string | number): string {
  if (typeof value === "number") {
    return String(value);
  }
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("/") || value.includes("\\")) {
    throw new Error(`Path parameter must not contain a slash: ${value}`);
  }
  return encodeURIComponent(value);
}

/** Fill every `{parameter}` placeholder of a path template from `scope`. */
export function fill(template: string, scope: object): string {
  const bag = scope as Record<string, unknown>;
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = bag[key];
    if (typeof value !== "string" && typeof value !== "number") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return seg(value);
  });
}
