/**
 * Hardened facade over the SDK client.
 *
 * `SecureComputeClient` is a drop-in replacement for `ComputeClient` that
 * additionally refuses SSRF origin overrides, path traversal, CRLF/header
 * injection, prototype-polluting payloads and oversized/deeply nested bodies.
 * `createTokenRefresher` collapses concurrent OAuth refreshes into one request.
 */
import {
  ComputeClient,
  type ClientOptions,
  type Json,
  type OperationInput,
  type QueryValue,
  type RequestOptions,
} from "./client";
import {
  assertSafeKey,
  createSingleFlight,
  safeBaseUrl,
  safeHeaderName,
  safeHeaderValue,
  safePathParameter,
  safeQueryEntry,
  sanitizePayload,
} from "./security";

function secureHeaders(headers: Record<string, string> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers ?? {})) {
    out[safeHeaderName(name)] = safeHeaderValue(value);
  }
  return out;
}

function securePath(params: Record<string, string | number> | undefined): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(params ?? {})) {
    out[assertSafeKey(name)] = safePathParameter(name, value);
  }
  return out;
}

function secureQuery(query: Record<string, QueryValue> | undefined): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [name, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") {
      out[assertSafeKey(name)] = value;
      continue;
    }
    const [key, text] = safeQueryEntry(name, String(value));
    out[key] = text;
  }
  return out;
}

/** SDK client that validates every value before it reaches the network. */
export class SecureComputeClient extends ComputeClient {
  /** Sanitised default headers (never mutated after construction). */
  readonly safeHeaders: Readonly<Record<string, string>>;

  constructor(options: ClientOptions = {}) {
    const headers = secureHeaders(options.headers);
    const init: ClientOptions = { ...options, headers };
    if (options.baseUrl !== undefined) {
      init.baseUrl = safeBaseUrl(options.baseUrl);
    }
    super(init);
    this.safeHeaders = Object.freeze(headers);
  }

  override buildUrl(
    pathTemplate: string,
    params?: Record<string, string | number>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = safeBaseUrl(this.baseUrl);
    const url = super.buildUrl(pathTemplate, securePath(params), secureQuery(query));
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  override async request(
    method: string,
    pathTemplate: string,
    input: OperationInput = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    const safeInput: OperationInput = { ...input };
    if (input.body !== undefined) {
      safeInput.body = sanitizePayload(input.body);
    }
    return super.request(method, pathTemplate, safeInput, options);
  }
}

/** Convenience factory mirroring `new SecureComputeClient(options)`. */
export function createSecureClient(options: ClientOptions = {}): SecureComputeClient {
  return new SecureComputeClient(options);
}

/** Source of OAuth access tokens. */
export interface TokenProvider {
  readonly getToken: () => Promise<string>;
}

/** Refresh coordinator that never runs two refreshes at the same time. */
export interface TokenRefresher {
  readonly refresh: () => Promise<string>;
  readonly refreshCount: () => number;
}

/**
 * Build a refresher that de-duplicates concurrent refreshes: a burst of 401
 * responses shares one token request instead of racing N requests.
 */
export function createTokenRefresher(provider: TokenProvider): TokenRefresher {
  let count = 0;
  const single = createSingleFlight(async (): Promise<string> => {
    count += 1;
    return provider.getToken();
  });
  return { refresh: single, refreshCount: () => count };
}
