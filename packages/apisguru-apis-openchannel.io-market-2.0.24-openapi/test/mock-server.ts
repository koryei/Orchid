/**
 * Stateful `Bun.serve` mock used by the chaos suites.
 *
 * Each incoming request consumes the next scripted step, so a single server can
 * answer 429, then 503, then 200 for successive attempts of the same SDK call.
 * A function source is supported for auth-driven scenarios where the response
 * depends on the request headers instead of the attempt number.
 */

/** One scripted response. */
export interface MockStep {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
  delayMs?: number;
}

/** One recorded request. */
export interface MockHit {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly authorization: string | null;
  readonly contentType: string | null;
}

/** Running mock server handle. */
export interface MockServer {
  readonly baseUrl: string;
  readonly hits: MockHit[];
  stop(): void;
}

/** Scripted steps or a per-request function. */
export type MockSource = MockStep[] | ((hit: MockHit) => MockStep);

const running: MockServer[] = [];

function pickFrom(steps: MockStep[]): (hit: MockHit) => MockStep {
  const queue = steps.map((step) => ({ ...step }));
  return () => {
    const step = queue.length > 1 ? queue.shift() : queue[0];
    return step ?? { status: 200, body: "{}" };
  };
}

/** Start a mock server on a random port; stop it with {@link stopAllMocks}. */
export function startMock(source: MockSource): MockServer {
  const hits: MockHit[] = [];
  const pick: (hit: MockHit) => MockStep = typeof source === "function" ? source : pickFrom(source);
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const hit: MockHit = {
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
      };
      hits.push(hit);
      const step = pick(hit);
      if (step.delayMs !== undefined && step.delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, step.delayMs));
      }
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      for (const [key, value] of Object.entries(step.headers ?? {})) {
        headers[key] = value;
      }
      return new Response(step.body ?? null, { status: step.status ?? 200, headers });
    },
  });
  const mock: MockServer = {
    baseUrl: `http://127.0.0.1:${server.port}/v2`,
    hits,
    stop: () => {
      server.stop(true);
    },
  };
  running.push(mock);
  return mock;
}

/** Stop every mock server started by this module. */
export function stopAllMocks(): void {
  while (running.length > 0) {
    running.pop()?.stop();
  }
}
