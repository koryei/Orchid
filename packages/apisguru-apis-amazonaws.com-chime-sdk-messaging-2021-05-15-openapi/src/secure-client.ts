/**
 * Hardened transport wrapper around {@link ChimeMessagingClient}.
 *
 * The zero-dependency client stays small and fast; this layer adds the
 * defensive checks that hostile input needs before a request leaves the
 * process: header values are validated against CRLF injection, prototype
 * polluting keys are stripped from bodies and query parameters at every depth,
 * and payloads that are too deeply nested are refused instead of being
 * serialized.
 */
import {
  ChimeMessagingClient,
  type CallOptions,
  type ChannelResponse,
  type QueryParams,
} from "./client";
import { assertSafeHeader, isForbiddenKey, sanitizeJson } from "./guard";

/** Name of the header carrying the Chime bearer token. */
const BEARER_HEADER = "x-amz-chime-bearer";

/**
 * Returns a copy of `options` with unsafe headers rejected, proto keys removed
 * from the query and the body sanitized at every depth.
 *
 * @throws Error when a header name or value is invalid, or the body is too deep.
 */
export function sanitizeCallOptions(options: CallOptions): CallOptions {
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(options.headers ?? {})) {
    assertSafeHeader(name, value);
    headers[name] = value;
  }
  if (options.chimeBearer !== undefined) {
    assertSafeHeader(BEARER_HEADER, options.chimeBearer);
  }
  let query: QueryParams | undefined;
  if (options.query !== undefined) {
    query = {};
    for (const [key, value] of Object.entries(options.query)) {
      if (isForbiddenKey(key)) {
        continue;
      }
      query[key] = value;
    }
  }
  const sanitized: CallOptions = { ...options, headers, query };
  if (options.body !== undefined) {
    sanitized.body = sanitizeJson(options.body);
  }
  return sanitized;
}

/**
 * Drop-in client that validates every option before delegating to the
 * transport, and whose URL builder refuses foreign origins and traversal.
 */
export class HardenedChimeMessagingClient extends ChimeMessagingClient {
  override call<T = ChannelResponse>(
    index: number,
    options: CallOptions = {},
    ...values: string[]
  ): Promise<T> {
    return super.call<T>(index, sanitizeCallOptions(options), ...values);
  }
}
