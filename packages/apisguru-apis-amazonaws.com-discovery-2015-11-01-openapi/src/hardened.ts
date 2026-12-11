/**
 * Defence-in-depth wrapper around {@link DiscoveryClient}.
 *
 * The base client already locks every request to the configured origin and
 * sanitises query parameters. This factory additionally inspects the final
 * request before it leaves the process: header values are checked for CRLF
 * injection and forbidden overrides, and JSON bodies are checked for
 * prototype-polluting keys, cycles and runaway nesting.
 */
import { DiscoveryClient, type DiscoveryClientConfig } from "./client";
import { assertSafeJson, setSafeHeader } from "./security";

/** Validates one outbound request, throwing before any network call. */
function assertSafeRequest(input: RequestInfo | URL, init?: RequestInit): RequestInit {
  const raw =
    typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error("Refusing to send a request to a URL with control characters");
  }

  const incoming = new Headers(init?.headers);
  const safe = new Headers();
  for (const [name, value] of incoming) {
    setSafeHeader(safe, name, value);
  }

  const body = init?.body;
  if (typeof body === "string" && body.length > 0) {
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(body) as unknown;
    } catch {
      parsed = null;
    }
    if (parsed !== null) {
      assertSafeJson(parsed);
    }
  }

  return { ...init, headers: safe };
}

/**
 * Creates a {@link DiscoveryClient} whose fetch implementation validates every
 * request before delegating to the configured transport.
 */
export function createHardenedClient(config: DiscoveryClientConfig = {}): DiscoveryClient {
  const inner = config.fetch ?? globalThis.fetch;
  const guarded = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const safeInit = assertSafeRequest(input, init);
    return inner(input, safeInit);
  };
  return new DiscoveryClient({
    ...config,
    fetch: guarded as unknown as typeof globalThis.fetch,
  });
}
