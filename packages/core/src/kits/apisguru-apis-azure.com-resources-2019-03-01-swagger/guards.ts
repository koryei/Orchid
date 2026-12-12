/**
 * Hostile-input guards shared by the Azure Resource Management transport.
 *
 * Every helper treats its argument as untrusted: a path parameter may not climb
 * out of its segment (even double-encoded), a query or header value may not
 * carry a control character, a JSON payload may not rewrite a prototype or nest
 * without bound, and a bearer token is scrubbed from anything that can reach an
 * error message.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

const CONTROL = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,128}$/;
const MAX_HEADER_LENGTH = 8192;
const MAX_PAYLOAD_DEPTH = 64;
/** Keys that can pollute object prototypes when merged. */
const BAD_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
/** Path parameters the specification marks with `x-ms-skip-url-encoding`. */
const RAW_PATH_KEYS: ReadonlySet<string> = new Set(["parentResourcePath", "resourceType", "resourceId"]);
const PATH_PARAM = /\{(\w+)\}/g;

/** Throws when a value carries a control character. */
export function noControls(value: string, label: string): void {
  if (CONTROL.test(value)) {
    throw new Error(`Invalid control character in ${label}`);
  }
}

/** Validates a header name and returns it unchanged. */
export function headerName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validates a header value (single line, bounded) and returns it unchanged. */
export function headerValue(value: string): string {
  noControls(value, "header value");
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Rejects prototype-polluting keys and control characters in a query pair. */
export function safeQuery(name: string, value: string): void {
  if (BAD_KEYS.has(name)) {
    throw new Error(`Unsafe query parameter: ${name}`);
  }
  noControls(name, "query parameter name");
  noControls(value, `query parameter ${name}`);
}

/** Reject prototype-polluting keys and unbounded nesting before serialisation. */
export function safePayload(value: unknown, depth: number): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      safePayload(item, depth + 1);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (BAD_KEYS.has(key)) {
      throw new Error(`Unsafe object key: ${key}`);
    }
    safePayload(record[key], depth + 1);
  }
}

/** Removes a known secret from a message before it reaches a caller or a log. */
export function redact(message: string, secret: string | undefined): string {
  return secret === undefined || secret.length === 0 ? message : message.split(secret).join("[redacted]");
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
  return template.replace(PATH_PARAM, (_match: string, key: string): string => {
    const value = params[key];
    if (typeof value !== "string") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    safePath(key, value);
    return RAW_PATH_KEYS.has(key) ? value : encodeURIComponent(value);
  });
}

/** Path parameter names of a template, in declaration order. */
export function pathNames(template: string): readonly string[] {
  return [...template.matchAll(PATH_PARAM)]
    .map((match) => match[1] ?? "")
    .filter((name) => name.length > 0);
}

/**
 * Bridge a caller signal onto a per-attempt controller.
 *
 * An already-aborted signal must abort the controller immediately: adding a
 * listener to a settled `AbortSignal` never fires, which would let the request
 * run to completion even though the caller already gave up.
 *
 * Returns a detach function that removes the listener again.
 */
export function linkAbort(signal: AbortSignal | undefined, controller: AbortController): () => void {
  if (signal === undefined) {
    return () => undefined;
  }
  if (signal.aborted) {
    controller.abort();
    return () => undefined;
  }
  const forward = (): void => controller.abort();
  signal.addEventListener("abort", forward, { once: true });
  return () => signal.removeEventListener("abort", forward);
}

/** Resolve after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
