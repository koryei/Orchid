import { DecodeError } from "./errors";

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Parse a `Retry-After` header into milliseconds.
 *
 * Accepts delta-seconds (`"2"`, `"0"`) and HTTP-dates only. Signed numbers,
 * negative values, empty strings and unparseable text are ignored, and the
 * result is capped so a hostile server cannot stall a request indefinitely.
 */
export function parseRetryAfter(value: string | null, capMs: number): number | null {
  if (value === null) return null;
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const deltaSeconds = /^(\d+(?:\.\d+)?)$/.exec(trimmed);
  if (deltaSeconds !== null) {
    const seconds = Number(deltaSeconds[1]);
    if (!Number.isFinite(seconds) || seconds < 0) return null;
    return Math.min(seconds * 1000, capMs);
  }
  if (/^[+-]?\d/.test(trimmed) || !/[A-Za-z]/.test(trimmed)) return null;
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return null;
  const delta = date - Date.now();
  if (delta <= 0) return 0;
  return Math.min(delta, capMs);
}

/** Exponential backoff, doubled per attempt and capped at `maxDelayMs`. */
export function backoffDelay(baseDelayMs: number, attempt: number, maxDelayMs: number): number {
  const exponential = baseDelayMs * 2 ** attempt;
  return Math.min(Math.max(exponential, baseDelayMs), maxDelayMs);
}

/** Validate JSON text against size and nesting caps before parsing. */
export function assertBoundedJson(text: string, maxBytes: number, maxDepth: number): unknown {
  if (text.length > maxBytes) {
    throw new DecodeError(`Response payload exceeds ${maxBytes} bytes`);
  }
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (const char of text) {
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
    } else if (char === "{" || char === "[") {
      depth += 1;
      if (depth > maxDepth) {
        throw new DecodeError(`Response payload nesting exceeds ${maxDepth}`);
      }
    } else if (char === "}" || char === "]") {
      depth -= 1;
    }
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new DecodeError("Malformed JSON response body");
  }
}

/** True for statuses that carry no representation at all. */
function isNoContent(status: number): boolean {
  return status === 204 || status === 205 || status === 304;
}

/** Read a response body as text, tolerating an already consumed stream. */
export async function readText(response: Response): Promise<string> {
  if (response.bodyUsed) return "";
  try {
    return await response.text();
  } catch {
    throw new DecodeError("Truncated or unreadable response body", response.status);
  }
}

/**
 * Decode a response body.
 *
 * `204`, `205` and `304` responses carry no representation: they decode to
 * `null` (or `""` when text was explicitly requested) instead of throwing, and
 * an empty body with a JSON content type decodes to `null` rather than a parse
 * error.
 */
export async function decodeBody(
  response: Response,
  as: "auto" | "json" | "text" | "blob" | "arrayBuffer",
  maxBytes: number,
  maxDepth: number
): Promise<unknown> {
  if (as === "blob" || as === "arrayBuffer") {
    if (response.bodyUsed) return as === "blob" ? new Blob([]) : new ArrayBuffer(0);
    return as === "blob" ? await response.blob() : await response.arrayBuffer();
  }
  const noContent = isNoContent(response.status);
  const text = noContent ? "" : await readText(response);
  if (as === "text") return text;
  if (noContent) return null;
  const contentType = response.headers.get("content-type") ?? "";
  const wantsJson = as === "json" || (as === "auto" && contentType.includes("json"));
  if (!wantsJson) return text;
  if (text.trim() === "") return null;
  return assertBoundedJson(text, maxBytes, maxDepth);
}
