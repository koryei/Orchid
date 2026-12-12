/**
 * Stateful chaos mock HTTP server for the AEM SDK tests.
 *
 * The behaviour of a path changes with each request it receives, so a test can
 * script a 429 with `Retry-After`, then a 502, then a healthy 200, or a hang
 * long enough to trip the client's per-attempt timeout.
 */

/** One scripted HTTP reply. */
export interface Reply {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Readonly<Record<string, string>>;
  /** Artificial latency before replying (a hang when it exceeds the timeout). */
  readonly delayMs?: number;
}

/** One request observed by the mock. */
export interface Hit {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly headers: Headers;
  readonly body: string | null;
}

/** A running mock server and its request log. */
export interface MockServer {
  readonly baseUrl: string;
  readonly hits: readonly Hit[];
  /** Number of requests received on a path. */
  count(path: string): number;
  stop(): void;
}

/** Starts a mock whose reply depends on the path and on how often it was hit. */
export function startMockServer(behaviour: (path: string, hit: number) => Reply): MockServer {
  const hits: Hit[] = [];
  const perPath = new Map<string, number>();
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const hit = perPath.get(url.pathname) ?? 0;
      perPath.set(url.pathname, hit + 1);
      hits.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        headers: request.headers,
        body: request.body === null ? null : await new Response(request.body).text(),
      });
      const reply = behaviour(url.pathname, hit);
      if (reply.delayMs !== undefined) {
        await Bun.sleep(reply.delayMs);
      }
      const headers: Record<string, string> = { ...reply.headers };
      const status = reply.status ?? 200;
      if (status === 204) {
        return new Response(null, { status, headers });
      }
      return new Response(reply.body ?? "", { status, headers });
    },
  });
  return {
    baseUrl: server.url.toString().replace(/\/$/, ""),
    hits,
    count: (path: string) => perPath.get(path) ?? 0,
    stop: () => {
      server.stop(true);
    },
  };
}
