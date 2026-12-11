/**
 * Stateful mock HTTP server helpers for the chaotic SoundCloud SDK/MCP suites.
 *
 * The behaviour of the mock changes per request: a script of {@link Effect}
 * entries is consumed in order (the last entry repeats) so a test can force a
 * 429 with `Retry-After`, a 502/503/504 outage, a hang that trips the
 * `AbortController` timeout, malformed JSON or an empty 204 response.
 */
import { OrchidClient, type FetchLike } from "../src/client";

/** One scripted HTTP response (or misbehaviour) produced by the mock. */
export interface Effect {
  /** HTTP status, defaults to 200. */
  status?: number;
  /** Raw response body; `undefined` produces an empty body. */
  body?: string;
  /** Extra response headers (for example `Retry-After`). */
  headers?: Record<string, string>;
  /** Delay the response by this many milliseconds (used for timeout tests). */
  delayMs?: number;
}

/** Live handle on a running mock server. */
export interface MockServer {
  /** Origin of the mock, e.g. `http://localhost:41234`. */
  readonly url: string;
  /** Number of requests received so far. */
  readonly requests: number;
  /** Request lines (`METHOD path`) received so far. */
  readonly seen: readonly string[];
  /** Stop the server and release the port. */
  close(): Promise<void>;
}

const DEFAULT_EFFECT: Effect = { status: 200, body: "{}" };

/** Start a mock server replaying `effects` in order, then repeating the last one. */
export async function startMock(effects: readonly Effect[] = []): Promise<MockServer> {
  const seen: string[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      seen.push(`${request.method} ${url.pathname}`);
      const index = seen.length - 1;
      const effect = effects[index] ?? effects[effects.length - 1] ?? DEFAULT_EFFECT;
      if (effect.delayMs !== undefined && effect.delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, effect.delayMs));
      }
      const status = effect.status ?? 200;
      const headers = effect.headers ?? {};
      if (effect.body === undefined) {
        return new Response(null, { status, headers });
      }
      return new Response(effect.body, { status, headers });
    },
  });
  return {
    url: `http://localhost:${server.port}`,
    get requests(): number {
      return seen.length;
    },
    get seen(): readonly string[] {
      return seen;
    },
    async close(): Promise<void> {
      await server.stop(true);
    },
  };
}

/** A client pointed at `baseUrl` using the real global fetch. */
export function liveClient(baseUrl: string, extra: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}): OrchidClient {
  const fetchImpl: FetchLike = (input, init) => globalThis.fetch(input, init);
  return new OrchidClient({ baseUrl, fetch: fetchImpl, baseDelayMs: 5, ...extra });
}

/** JSON response body helper. */
export function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}
