/**
 * Origin-locked, header-sanitising fetch wrapper.
 *
 * Every request leaving the SDK passes through here, so an SSRF attempt, a
 * CRLF header injection or a prototype-polluting JSON body is refused at the
 * transport boundary even if it bypasses the higher level helpers.
 */
import { redactSecrets, sanitizeHeaders, sanitizePayload } from "./security";

/** Signature of the fetch implementation accepted by the SDK. */
export type FetchLike = typeof globalThis.fetch;

/** Limits applied by {@link createGuardedFetch}. */
export interface GuardedFetchOptions {
  /** When set, requests to any other origin are refused. */
  allowedOrigin?: string;
  /** Largest serialised request body accepted, in characters. */
  maxBodyBytes?: number;
}

/** Default request body ceiling (256 KiB). */
export const MAX_BODY_BYTES = 262144;

type HeaderInput = HeadersInit | undefined;

function toHeaderRecord(headers: HeaderInput): Record<string, string> {
  const out: Record<string, string> = {};
  if (headers === undefined) {
    return out;
  }
  if (headers instanceof Headers) {
    headers.forEach((value, key) => {
      out[key] = value;
    });
    return out;
  }
  if (Array.isArray(headers)) {
    for (const pair of headers) {
      const name = pair[0];
      const value = pair[1];
      if (name !== undefined && value !== undefined) {
        out[name] = value;
      }
    }
    return out;
  }
  for (const [name, value] of Object.entries(headers)) {
    out[name] = value;
  }
  return out;
}

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === "string") {
    return input;
  }
  if (input instanceof URL) {
    return input.toString();
  }
  return input.url;
}

/**
 * Wraps `inner` with origin locking, header sanitisation and JSON body
 * sanitisation.
 *
 * @throws Error on a foreign origin, a header with control characters, an
 * oversized body or a body that pollutes object prototypes.
 */
export function createGuardedFetch(inner: FetchLike, options: GuardedFetchOptions = {}): FetchLike {
  const allowedOrigin = options.allowedOrigin;
  const maxBodyBytes = options.maxBodyBytes ?? MAX_BODY_BYTES;
  const guarded = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(urlOf(input));
    if (allowedOrigin !== undefined && url.origin !== allowedOrigin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    const headers = sanitizeHeaders(toHeaderRecord(init?.headers));
    let body: BodyInit | null | undefined = init?.body;
    if (typeof body === "string") {
      if (body.length > maxBodyBytes) {
        throw new Error("Rejected oversized request body");
      }
      let parsed: unknown;
      let valid = true;
      try {
        parsed = JSON.parse(body) as unknown;
      } catch {
        valid = false;
      }
      if (valid) {
        body = JSON.stringify(sanitizePayload(parsed));
      }
    }
    try {
      return await inner(input, { ...init, headers, body });
    } catch (error) {
      const message = error instanceof Error ? error.message : "request failed";
      throw new Error(redactSecrets(message));
    }
  };
  return guarded as FetchLike;
}
