/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path can never redirect a request to a foreign host (SSRF guard). The same
 * module owns the key/character validation shared by the body, query and
 * header builders, so prototype pollution and CRLF injection are refused in
 * one place.
 */

/** Object keys that would mutate a prototype when assigned. */
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** C0/C1 control characters used for CRLF header and URL injection. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;

/** Header names allowed by RFC 7230 token syntax. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** True when `key` is a prototype-mutating key. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/** Rejects prototype-mutating keys (`__proto__`, `constructor`, `prototype`). */
export function assertSafeKey(key: string): void {
  if (DANGEROUS_KEYS.has(key)) {
    throw new Error(`Refusing unsafe object key: ${key}`);
  }
}

/** True when `value` contains a control character (CR, LF, NUL, ...). */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHARS.test(value);
}

/**
 * Assigns `key` on `target` as an own data property.
 *
 * Plain assignment would run the `__proto__` setter and pollute the prototype
 * chain; `defineProperty` always creates an own property instead.
 */
export function safeSet(target: Record<string, unknown>, key: string, value: unknown): void {
  assertSafeKey(key);
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  });
}

/**
 * Sets one request header after validating the name and the value.
 *
 * The thrown messages never echo the value, so a smuggled credential cannot
 * leak through an error message or a log line.
 */
export function setSafeHeader(headers: Headers, name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Refusing invalid header name");
  }
  if (hasControlChars(value)) {
    throw new Error(`Refusing invalid value for header ${name}`);
  }
  headers.set(name, value);
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\") || hasControlChars(relative)) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Expands `{name}` placeholders with URL-encoded values, rejecting values that
 * would smuggle a path separator, a traversal sequence or a control character.
 */
export function expandPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const raw = String(value);
    if (
      raw.length === 0 ||
      raw === "." ||
      raw === ".." ||
      raw.includes("..") ||
      raw.includes("/") ||
      raw.includes("\\") ||
      hasControlChars(raw)
    ) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return encodeURIComponent(raw);
  });
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped, prototype-mutating keys and control characters
 * are refused.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    assertSafeKey(key);
    const text = String(value);
    if (hasControlChars(key) || hasControlChars(text)) {
      throw new Error(`Invalid query parameter: ${key}`);
    }
    entries.push([key, text]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}
