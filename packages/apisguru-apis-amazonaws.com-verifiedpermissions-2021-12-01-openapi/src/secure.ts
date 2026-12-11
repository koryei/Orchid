/**
 * Hardened Verified Permissions client.
 *
 * Wraps the zero-dependency SDK with the hostile-input guards from
 * {@link ./security}: origin and traversal checks on every URL, header
 * validation, prototype-pollution-free JSON bodies and secret redaction in
 * errors returned by the transport.
 */
import { VerifiedPermissionsClient, type VerifiedPermissionsClientConfig } from "./client";
import {
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafePath,
  assertSafeRegion,
  redactText,
  sanitizeHeaders,
  sanitizeJson,
  toSafeError,
} from "./security";

/** Validates the scheme of a request URL and returns its path plus query. */
function checkedPath(input: string | URL | Request): string {
  const raw =
    typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("Refusing to send a request to an invalid URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Refusing to send a request over ${parsed.protocol}`);
  }
  return `${parsed.pathname}${parsed.search}`;
}

/** Parses a JSON request body, dropping prototype-polluting keys. */
function sanitizeBody(body: BodyInit | null | undefined): BodyInit | null | undefined {
  if (typeof body !== "string" || body.length === 0) {
    return body;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return body;
    }
    throw error;
  }
  return JSON.stringify(sanitizeJson(parsed));
}

/** Raw header pairs, read before the Headers constructor can normalise them. */
function headerEntries(headers: HeadersInit | undefined): Array<[string, string]> {
  if (headers === undefined) {
    return [];
  }
  if (headers instanceof Headers) {
    const out: Array<[string, string]> = [];
    headers.forEach((value: string, name: string) => {
      out.push([name, value]);
    });
    return out;
  }
  if (Array.isArray(headers)) {
    return headers;
  }
  return Object.entries(headers);
}

/** Copies the routing headers the SDK retry loop still needs. */
function forwardedHeaders(response: Response): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of ["Content-Type", "Retry-After"]) {
    const value = response.headers.get(name);
    if (value !== null) {
      out[name] = value;
    }
  }
  return out;
}

/**
 * Wraps a fetch implementation so every request leaves through the guards and
 * every transport error or error response is stripped of credentials.
 */
export function guardedFetch(inner: typeof globalThis.fetch): typeof globalThis.fetch {
  const guarded = async (
    input: string | URL | Request,
    init?: RequestInit
  ): Promise<Response> => {
    assertSafePath(checkedPath(input));
    for (const [name, value] of headerEntries(init?.headers)) {
      assertSafeHeader(name, value);
    }
    let response: Response;
    try {
      response = await inner(input, { ...init, body: sanitizeBody(init?.body) });
    } catch (error) {
      throw toSafeError(error);
    }
    if (response.ok) {
      return response;
    }
    const text = await response.text();
    return new Response(redactText(text), {
      status: response.status,
      statusText: response.statusText,
      headers: forwardedHeaders(response),
    });
  };
  return guarded as typeof globalThis.fetch;
}

/**
 * Verified Permissions client that validates its configuration, every request
 * URL and every header before anything reaches the network.
 */
export class SecureVerifiedPermissionsClient extends VerifiedPermissionsClient {
  constructor(config: VerifiedPermissionsClientConfig = {}) {
    super({
      ...config,
      baseUrl: config.baseUrl === undefined ? undefined : assertSafeBaseUrl(config.baseUrl),
      region: config.region === undefined ? undefined : assertSafeRegion(config.region),
      headers: sanitizeHeaders(config.headers),
      fetch: guardedFetch(config.fetch ?? globalThis.fetch),
    });
  }

  /** Rejects traversal, foreign origins and forbidden query keys. */
  override buildUrl(path: string): string {
    assertSafePath(path.startsWith("/") ? path : `/${path}`);
    return super.buildUrl(path);
  }
}

/** Creates a hardened client with the given configuration. */
export function createSecureClient(
  config: VerifiedPermissionsClientConfig = {}
): SecureVerifiedPermissionsClient {
  return new SecureVerifiedPermissionsClient(config);
}
