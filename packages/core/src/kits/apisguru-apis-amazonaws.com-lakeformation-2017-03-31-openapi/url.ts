/** Origin-locked URL construction and key/header validation shared by the SDK. */

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

export function assertSafeKey(key: string): void {
  if (DANGEROUS_KEYS.has(key)) {
    throw new Error(`Refusing unsafe object key: ${key}`);
  }
}

export function hasControlChars(value: string): boolean {
  return CONTROL_CHARS.test(value);
}

export function safeSet(target: Record<string, unknown>, key: string, value: unknown): void {
  assertSafeKey(key);
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  });
}

export function setSafeHeader(headers: Headers, name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Refusing invalid header name");
  }
  if (hasControlChars(value)) {
    throw new Error(`Refusing invalid value for header ${name}`);
  }
  headers.set(name, value);
}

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
