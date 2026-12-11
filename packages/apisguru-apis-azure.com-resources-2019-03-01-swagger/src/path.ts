/**
 * Path and query helpers shared by the SDK client.
 */

/** Path parameters the specification marks with `x-ms-skip-url-encoding`. */
const RAW_PATH_KEYS = new Set(["parentResourcePath", "resourceType", "resourceId"]);
const CONTROL = /[\u0000-\u001f\u007f]/;

function noControls(value: string, label: string): void {
  if (CONTROL.test(value)) {
    throw new Error(`Invalid control character in ${label}`);
  }
}

/** Reject traversal after decoding up to three times, so double encoding is caught. */
export function safePath(name: string, value: string): void {
  const label = `path parameter ${name}`;
  noControls(value, label);
  let decoded = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error("Malformed percent-encoding in path parameter");
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  noControls(decoded, label);
  if (decoded.includes("\\") || decoded.split("/").some((part) => part === "." || part === "..")) {
    throw new Error(`Path traversal blocked in ${name}`);
  }
}

/** Expand a path template, validating and encoding every parameter. */
export function fillPath(template: string, params: Record<string, unknown>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (typeof value !== "string") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    safePath(key, value);
    return RAW_PATH_KEYS.has(key) ? value : encodeURIComponent(value);
  });
}
