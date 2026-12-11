/**
 * Hardened variant of {@link GlacierClient}.
 *
 * It keeps the exact endpoint surface of the base client while adding the
 * defensive checks of `./security` on the request path: base URL validation,
 * origin pinning (anti-SSRF), path/query validation, header and body
 * validation, and secret scrubbing of transport errors.
 */
import {
  DEFAULT_REGION,
  GlacierClient,
  SERVICE_NAME,
  type GlacierClientConfig,
  type QueryParams,
} from "./client";
import {
  UnsafeInputError,
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafeJson,
  assertSafePathParam,
  assertSafeQueryKey,
  assertSafeQueryValue,
  assertSameOrigin,
  collectSecrets,
  sanitizeTransportError,
} from "./security";

/**
 * Wraps a fetch implementation so that every outgoing request is validated
 * before it leaves the process and every transport error is scrubbed of
 * credential material.
 */
export function guardedFetch(
  impl: typeof globalThis.fetch,
  secrets: readonly string[]
): typeof globalThis.fetch {
  const guarded = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    let headers: Headers;
    try {
      headers = new Headers(init?.headers);
    } catch {
      throw new UnsafeInputError("Header injection rejected: invalid header name or value");
    }
    headers.forEach((value, name) => {
      assertSafeHeader(name, value);
    });
    if (typeof init?.body === "string" && init.body.length > 0) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(init.body);
      } catch {
        throw new UnsafeInputError("Request body rejected: not valid JSON");
      }
      assertSafeJson(parsed, "Request body");
    }
    try {
      return await impl(input, init);
    } catch (error) {
      throw sanitizeTransportError(error, secrets);
    }
  };
  return guarded as unknown as typeof globalThis.fetch;
}

/** Configuration accepted by {@link HardenedGlacierClient}. */
export type HardenedClientConfig = GlacierClientConfig;

/**
 * A {@link GlacierClient} that refuses unsafe origins, path parameters, query
 * parameters, headers and bodies, and never echoes a credential in an error.
 */
export class HardenedGlacierClient extends GlacierClient {
  private readonly origin: string;

  constructor(config: HardenedClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    const base = assertSafeBaseUrl(
      config.baseUrl ?? `https://${SERVICE_NAME}.${region}.amazonaws.com`
    );
    const secrets = collectSecrets([config.headers]);
    super({ ...config, fetch: guardedFetch(config.fetch ?? globalThis.fetch, secrets) });
    this.origin = new URL(base).origin;
  }

  /** Origin every request of this client must stay inside. */
  get pinnedOrigin(): string {
    return this.origin;
  }

  override buildUrl(
    template: string,
    pathParams: Readonly<Record<string, string>> = {},
    query: QueryParams = {}
  ): string {
    for (const [name, value] of Object.entries(pathParams)) {
      assertSafePathParam(name, value);
    }
    for (const [key, value] of Object.entries(query)) {
      assertSafeQueryKey(key);
      if (value !== undefined) {
        assertSafeQueryValue(key, String(value));
      }
    }
    return assertSameOrigin(this.origin, super.buildUrl(template, pathParams, query));
  }
}

/** Creates a hardened client for the given configuration. */
export function createHardenedClient(config: HardenedClientConfig = {}): HardenedGlacierClient {
  return new HardenedGlacierClient(config);
}
