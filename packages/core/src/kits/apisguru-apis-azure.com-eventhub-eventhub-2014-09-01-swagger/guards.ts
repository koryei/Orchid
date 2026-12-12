import type { PathValue } from "./types";

/** Keys that would reach an object prototype through a merge or index write. */
export const UNSAFE = /^(?:__proto__|constructor|prototype)$/;
const BAD_SEG = /\.\.|\/|\\|[\u0000-\u001f\u007f]/;
export const ABS = /^(?:\/\/|[a-zA-Z][a-zA-Z0-9+.-]*:)/;
const HNAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const CRLF = /[\r\n\u0000]/;
export const SSRF = "URL origin mismatch (SSRF blocked)";
export const UNSAFE_SEG = "Unsafe path parameter: ";
export const UNSAFE_BODY = "Unsafe payload";

/** Throws the given message; typed `never` so callers narrow after it. */
export function fail(message: string): never {
  throw new Error(message);
}

/** Validate a header name/value pair and return the value. */
export function hdr(name: string, value: string): string {
  if (!HNAME.test(name)) {
    fail("Invalid header name");
  }
  if (CRLF.test(value)) {
    fail("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode one path parameter, rejecting traversal and control characters. */
export function seg(value: PathValue): string {
  const raw = String(value);
  let cur = raw;
  for (let round = 0; round < 4; round += 1) {
    if (BAD_SEG.test(cur)) {
      fail(UNSAFE_SEG + raw);
    }
    try {
      const decoded = decodeURIComponent(cur);
      if (decoded === cur) {
        return encodeURIComponent(raw);
      }
      cur = decoded;
    } catch {
      fail(UNSAFE_SEG + raw);
    }
  }
  return fail(UNSAFE_SEG + raw);
}

/** Reject prototype-polluting keys and excessive nesting in a JSON payload. */
export function safe(value: unknown, depth = 0): void {
  if (depth > 32) {
    fail(`${UNSAFE_BODY}: nesting too deep`);
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      safe(item, depth + 1);
    }
  } else if (value !== null && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      fail(`${UNSAFE_BODY}: unexpected prototype`);
    }
    for (const key of Object.keys(value)) {
      if (UNSAFE.test(key)) {
        fail(`${UNSAFE_BODY} key: ${key}`);
      }
      safe((value as Record<string, unknown>)[key], depth + 1);
    }
  }
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
