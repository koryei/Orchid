const DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const SECRET_ASSIGNMENT =
  /((?:^|[?&\s"'[,{])(?:token|api_key|apikey|password|passwd|secret|authorization|access_token|refresh_token)["']?\s*[:=]\s*["']?)[^&\s"',}]+/gi;

/** True when a decoded path contains a `.` or `..` segment. */
function hasTraversal(value: string): boolean {
  return value.split(/[\\/]/).some((segment) => segment === "." || segment === "..");
}

/** Fully decode (up to 3 layers) and reject any traversal segment. */
export function assertNoTraversal(value: string, message = "Path traversal blocked"): void {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    if (hasTraversal(current)) {
      throw new Error(message);
    }
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return;
    }
    if (next === current) {
      return;
    }
    current = next;
  }
  if (hasTraversal(current)) {
    throw new Error(message);
  }
}

/** Validate one path parameter before it is encoded into the URL. */
export function assertSafeSegment(name: string, raw: string): string {
  const value = String(raw);
  if (/[\r\n\0]/.test(value)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  assertNoTraversal(value, `Path traversal blocked: ${name}`);
  return value;
}

/** Expand `{name}` placeholders with validated, URL-encoded path parameters. */
export function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafeSegment(key, String(value)));
  });
}

/** Reject CRLF / control characters in header names and values. */
export function assertSafeHeader(name: string, value: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (/[\r\n\0]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value for ${name}`);
  }
  return value;
}

/** True when a key could pollute an object prototype. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/** Object.entries that skips prototype-polluting keys. */
export function safeEntries(record: Record<string, unknown> | undefined): [string, unknown][] {
  const source = record ?? {};
  const out: [string, unknown][] = [];
  for (const key of Object.keys(source)) {
    if (isDangerousKey(key)) continue;
    out.push([key, source[key]]);
  }
  return out;
}

/** Redact credentials from an arbitrary value so they never reach logs or errors. */
export function redact(value: unknown): string {
  let text: string;
  if (typeof value === "string") {
    text = value;
  } else {
    try {
      text = JSON.stringify(value) ?? String(value);
    } catch {
      text = String(value);
    }
  }
  return text
    .replace(/(Basic|Bearer|Digest|Token)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [REDACTED]")
    .replace(SECRET_ASSIGNMENT, "$1[REDACTED]");
}
