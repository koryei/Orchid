/**
 * Origin-locked, injection-resistant URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path or path parameter can never redirect a request to a foreign host, and
 * every dynamic value is encoded before it reaches the wire so CRLF, traversal
 * and delimiter-smuggling payloads stay inert data.
 */

/** Query value types accepted by {@link appendQuery}. */
export type QueryValue =
  | string
  | number
  | boolean
  | undefined
  | null
  | ReadonlyArray<string | number>;

/** Query parameter bag accepted by {@link appendQuery}. */
export type QueryParams = Record<string, QueryValue>;

/** Result of splitting an OpenAPI path template on its `#` fragment marker. */
export interface TemplateParts {
  /** The concrete HTTP path portion of the template. */
  readonly path: string;
  /** Query parameter names encoded in the fragment, e.g. `#userArn&clusterName`. */
  readonly fragmentKeys: string[];
}

/** Control characters (including CR/LF/TAB/NUL) that enable header injection. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;
/** Backslashes are normalised to slashes by many URL parsers, so they are refused. */
const BACKSLASH = /\\/;
/** Dot segments (`.`/`..`, plain or percent-encoded) in any separator style. */
const DOT_SEGMENT = /(^|[/\\.%])(?:\.|%2e){1,2}([/\\.%]|$)/i;
/** Keys that would mutate an object's prototype when used as a plain property. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Returns true when `key` is a prototype-mutating property name. Every object
 * built from untrusted input must skip such keys.
 */
export function isUnsafeKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Assigns `value` to `target[key]` unless the key would pollute a prototype.
 * The target is treated as an own-property bag, never a prototype chain.
 */
export function safeAssign<T extends Record<string, unknown>>(
  target: T,
  key: string,
  value: unknown
): void {
  if (isUnsafeKey(key)) {
    return;
  }
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    configurable: true,
    writable: true,
  });
}

/**
 * Rejects values carrying control characters or backslashes, which are the
 * primitives of header/CRLF injection and origin confusion.
 *
 * @throws Error when the value is unsafe.
 */
export function assertSafeValue(raw: string, label: string): string {
  if (CONTROL_CHARS.test(raw)) {
    throw new Error(`Unsafe ${label}: control characters are not allowed`);
  }
  if (BACKSLASH.test(raw)) {
    throw new Error(`Unsafe ${label}: backslashes are not allowed`);
  }
  return raw;
}

/**
 * Splits an OpenAPI path template such as `/tags/{resourceArn}#tagKeys` into the
 * HTTP path and the query keys named by the fragment. The fragment documents
 * parameters that travel as query string values on the wire.
 */
export function splitTemplate(template: string): TemplateParts {
  const hashAt = template.indexOf("#");
  if (hashAt < 0) {
    return { path: template, fragmentKeys: [] };
  }
  const fragmentKeys = template
    .slice(hashAt + 1)
    .split("&")
    .map((key) => key.trim())
    .filter((key) => key.length > 0);
  return { path: template.slice(0, hashAt), fragmentKeys };
}

/**
 * Percent-encodes one path parameter, rejecting traversal, control-character
 * and backslash payloads. Slashes are encoded rather than rejected so ARNs
 * stay usable, and the result can never introduce a new path segment.
 *
 * @throws Error when the value is empty or unsafe.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  assertSafeValue(raw, "path parameter");
  if (DOT_SEGMENT.test(raw)) {
    throw new Error("Unsafe path parameter: traversal is not allowed");
  }
  return encodeURIComponent(raw);
}

/**
 * Substitutes `{name}` placeholders in a path template with encoded values.
 *
 * @throws Error when a placeholder has no value or a value is unsafe.
 */
export function fillPath(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = Object.prototype.hasOwnProperty.call(params, key) ? params[key] : undefined;
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

/**
 * Resolves `path` against the origin of `baseUrl`, refusing protocol-relative,
 * absolute, backslash-smuggled or credential-bearing paths that would escape
 * that origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error("Refusing to send a request with an unsupported protocol");
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Refusing to send a request with embedded credentials");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\") || CONTROL_CHARS.test(relative)) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Validates a header name/value pair, rejecting CRLF injection, control
 * characters and prototype-mutating names before it reaches `Headers`.
 *
 * @throws Error when the name or value is unsafe.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (name.length === 0 || !/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)) {
    throw new Error("Unsafe header name: only RFC 7230 token characters are allowed");
  }
  if (isUnsafeKey(name.toLowerCase())) {
    throw new Error("Unsafe header name: prototype keys are not allowed");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Unsafe header value for "${name}": control characters are not allowed`);
  }
}

/**
 * Appends query parameters to `path`, preserving any existing query and
 * fragment. `undefined`, `null` and empty string values are dropped; array
 * values are appended once per element. Keys and values are always encoded by
 * `URLSearchParams`, so CRLF and delimiter payloads cannot escape the query.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (isUnsafeKey(key)) {
      continue;
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}
