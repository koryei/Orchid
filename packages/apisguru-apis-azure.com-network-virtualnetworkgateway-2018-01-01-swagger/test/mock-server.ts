/**
 * Stateful chaos mock HTTP server shared by the chaos test suites.
 *
 * The server answers each request from a scenario queue that can change per
 * request (429 with `Retry-After`, 502/503/504, a hang for the timeout,
 * malformed JSON, an empty 204). Every hit is recorded so a test can assert
 * how many attempts a client made and which headers it sent.
 */

export interface Scenario {
  readonly status: number;
  readonly body?: unknown;
  readonly raw?: string;
  readonly headers?: Record<string, string>;
  readonly delayMs?: number;
}

export interface Hit {
  readonly method: string;
  readonly path: string;
  readonly url: URL;
  readonly headers: Headers;
  readonly authorization: string | null;
}

export interface ChaosMock {
  readonly baseUrl: string;
  readonly hits: readonly Hit[];
  /** Replace the scenario queue. The last scenario repeats forever. */
  queue(scenarios: readonly Scenario[]): void;
  /** Number of requests received so far. */
  count(): number;
  /** Requests received for one path suffix. */
  countFor(suffix: string): number;
  stop(): void;
}

function toResponse(scenario: Scenario): Response {
  const headers = new Headers({ "Content-Type": "application/json", ...(scenario.headers ?? {}) });
  if (scenario.raw !== undefined) {
    return new Response(scenario.raw, { status: scenario.status, headers });
  }
  if (scenario.status === 204 || scenario.body === undefined) {
    return new Response(null, { status: scenario.status, headers });
  }
  return new Response(JSON.stringify(scenario.body), { status: scenario.status, headers });
}

/** Start a mock server on an ephemeral port. */
export function startChaosMock(initial: readonly Scenario[] = [{ status: 200, body: {} }]): ChaosMock {
  let scenarios: Scenario[] = [...initial];
  const hits: Hit[] = [];

  const server = Bun.serve({
    port: 0,
    idleTimeout: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      hits.push({
        method: request.method,
        path: url.pathname,
        url,
        headers: new Headers(request.headers),
        authorization: request.headers.get("Authorization"),
      });
      const next = scenarios.length > 1 ? scenarios.shift() : scenarios[0];
      const scenario = next ?? { status: 200, body: {} };
      if (scenario.delayMs !== undefined && scenario.delayMs > 0) {
        await Bun.sleep(scenario.delayMs);
      }
      return toResponse(scenario);
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    hits,
    queue(next: readonly Scenario[]): void {
      scenarios = [...next];
    },
    count(): number {
      return hits.length;
    },
    countFor(suffix: string): number {
      return hits.filter((hit) => hit.path.endsWith(suffix)).length;
    },
    stop(): void {
      server.stop(true);
    },
  };
}

/** A JSON response scenario. */
export function ok(body: unknown, status = 200): Scenario {
  return { status, body };
}

/** A rate-limit scenario carrying a `Retry-After` header. */
export function rateLimited(retryAfter = "0"): Scenario {
  return { status: 429, body: { message: "slow down" }, headers: { "Retry-After": retryAfter } };
}

/** An empty 204 scenario. */
export function noContent(): Scenario {
  return { status: 204 };
}

/** A malformed JSON scenario returned with a 2xx status. */
export function malformed(): Scenario {
  return { status: 200, raw: "{\"broken\": " };
}
