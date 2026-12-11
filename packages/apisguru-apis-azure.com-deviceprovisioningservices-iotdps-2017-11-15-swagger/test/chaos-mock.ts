import { IotDpsClient, type ClientOptions, type FetchLike } from "../src/client";

/** One request observed by the local chaos server. */
export interface CapturedRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** Stateful behaviour: `hit` is the 1-based count for this exact path. */
export type ChaosHandler = (req: Request, hit: number) => Response | Promise<Response>;

/** A client wired to one isolated mock route tree. */
export interface Scenario {
  readonly client: IotDpsClient;
  /** Local `http://127.0.0.1:<port>/scenario-<n>` root used by token endpoints. */
  readonly localBase: string;
  hits(path?: string): number;
  requests(): readonly CapturedRequest[];
}

export interface ChaosServer {
  scenario(handler: ChaosHandler, options?: ClientOptions): Scenario;
  stop(): void;
}

const OPERATIONS_PATH = "/providers/Microsoft.Devices/operations";

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Timer helper used by the hanging and slow-refresh routes. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Longest scenario prefix whose path segment boundary matches the request path. */
function routeFor(pathname: string, prefixes: readonly string[]): string | undefined {
  let best: string | undefined;
  for (const prefix of prefixes) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      if (best === undefined || prefix.length > best.length) {
        best = prefix;
      }
    }
  }
  return best;
}

/**
 * Start a real `Bun.serve` instance whose behaviour changes per request.
 *
 * The SDK keeps talking to `https://management.azure.com` (so its SSRF guard
 * is exercised exactly as in production) while a transport shim forwards each
 * request to the local server, preserving path, query, headers and signal.
 */
export function createChaosServer(): ChaosServer {
  const handlers = new Map<string, ChaosHandler>();
  const counts = new Map<string, number>();
  const captured: { base: string; entry: CapturedRequest }[] = [];
  let nextId = 0;

  const server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      const url = new URL(req.url);
      const base = routeFor(url.pathname, [...handlers.keys()]);
      if (base === undefined) {
        return new Response("unrouted", { status: 404 });
      }
      const hasBody = req.method !== "GET" && req.method !== "HEAD";
      captured.push({
        base,
        entry: {
          method: req.method,
          path: url.pathname,
          search: url.search,
          headers: new Headers(req.headers),
          body: hasBody ? await req.text() : undefined,
        },
      });
      const hit = (counts.get(url.pathname) ?? 0) + 1;
      counts.set(url.pathname, hit);
      const handler = handlers.get(base) as ChaosHandler;
      return handler(req, hit);
    },
  });

  const origin = `http://127.0.0.1:${server.port}`;

  return {
    scenario(handler, options = {}) {
      nextId += 1;
      const base = `/scenario-${nextId}`;
      handlers.set(base, handler);
      const shim: FetchLike = (input, init) => {
        const target = new URL(
          typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url
        );
        return fetch(`${origin}${target.pathname}${target.search}`, init);
      };
      const client = new IotDpsClient({
        ...options,
        baseUrl: `https://management.azure.com${base}`,
        fetch: shim,
      });
      return {
        client,
        localBase: `${origin}${base}`,
        hits: (path = `${base}${OPERATIONS_PATH}`) => counts.get(path) ?? 0,
        requests: () => captured.filter((item) => item.base === base).map((item) => item.entry),
      };
    },
    stop() {
      server.stop(true);
    },
  };
}
