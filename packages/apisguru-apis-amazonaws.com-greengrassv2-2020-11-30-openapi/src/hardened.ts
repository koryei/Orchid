/**
 * Hardened request pipeline for the Greengrass V2 SDK client.
 *
 * The client delegates every outbound request to these helpers, which enforce
 * the red-team invariants in one place:
 *
 * - origin lock + traversal refusal (SSRF, `../`, `%2e%2e`, encoded slashes),
 * - header name/value validation (CRLF injection),
 * - payload size / depth / node budget (denial of service),
 * - prototype-pollution key refusal before JSON serialisation,
 * - single-flight token refresh so concurrent callers cannot race,
 * - secret redaction of every error body and message.
 */
import { assertSafeHeaders, assertSafeInput, redactSecrets, UnsafeInputError } from "./guard";
import { appendQuery, resolveSameOrigin, type QueryValue } from "./url";

/** Hard cap on the serialised request body. */
export const MAX_BODY_BYTES = 2_097_152;

/** Headers that must never be echoed back in an error message. */
const SENSITIVE_HEADERS =
  /^(authorization|proxy-authorization|cookie|x-api-key|x-amz-security-token)$/i;

/** Serialises `body`, refusing oversized or unsafe payloads. */
export function serializeBody(body: unknown): string | undefined {
  if (body === undefined) {
    return undefined;
  }
  assertSafeInput(body, "request body");
  const text = JSON.stringify(body);
  if (text === undefined) {
    return undefined;
  }
  if (text.length > MAX_BODY_BYTES) {
    throw new UnsafeInputError("Request body exceeds the maximum size");
  }
  return text;
}

/** Validates caller-supplied headers before they reach the transport. */
export function sanitizeHeaders(
  headers: Record<string, string> | undefined
): Record<string, string> {
  if (headers === undefined) {
    return {};
  }
  assertSafeHeaders(headers);
  return headers;
}

/** Builds the final request URL, locked to the configured origin. */
export function buildRequestUrl(
  baseUrl: string,
  path: string,
  query: Record<string, QueryValue>
): string {
  return resolveSameOrigin(baseUrl, appendQuery(path, query));
}

/** Replaces secret header values inside a message with a placeholder. */
export function redactHeaderSecrets(message: string, headers: Record<string, string>): string {
  let out = message;
  for (const [name, value] of Object.entries(headers)) {
    if (value.length > 0 && SENSITIVE_HEADERS.test(name)) {
      out = out.split(value).join("[redacted]");
    }
  }
  return out;
}

const TOKEN_PATTERNS: readonly RegExp[] = [
  /\b(bearer)\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
];

/** Scrubs token-shaped substrings from any text that may reach a log. */
export function scrubSecrets(text: string): string {
  let out = text;
  for (const pattern of TOKEN_PATTERNS) {
    out = out.replace(pattern, (match: string, kind?: string) =>
      typeof kind === "string" && match.toLowerCase().startsWith(kind.toLowerCase())
        ? `${kind} [redacted]`
        : "[redacted]"
    );
  }
  return out;
}

function scrubDeep(value: unknown): unknown {
  if (typeof value === "string") {
    return scrubSecrets(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => scrubDeep(item));
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    out[key] = scrubDeep(entry);
  }
  return out;
}

/** Redacts secret-bearing keys and token shapes from an error payload. */
export function sanitizeErrorPayload(value: unknown): unknown {
  return scrubDeep(redactSecrets(value));
}

/** Result of a single-flight refresh. */
export interface RefreshState {
  inflight: Promise<string> | null;
  token: string | null;
}

/** Creates the shared state used to serialise concurrent token refreshes. */
export function createRefreshState(): RefreshState {
  return { inflight: null, token: null };
}

/**
 * Refreshes the access token at most once for any number of concurrent
 * callers: the first call starts the work, every other call awaits the very
 * same promise, so a burst of 401s cannot open a refresh race.
 */
export function refreshTokenOnce(
  state: RefreshState,
  produce: () => Promise<string>
): Promise<string> {
  if (state.inflight !== null) {
    return state.inflight;
  }
  const pending = produce()
    .then((token) => {
      state.token = token;
      return token;
    })
    .finally(() => {
      state.inflight = null;
    });
  state.inflight = pending;
  return pending;
}
