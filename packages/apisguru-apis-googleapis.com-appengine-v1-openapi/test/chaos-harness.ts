/**
 * Stateful chaos harness for the App Engine SDK and MCP tests.
 *
 * A local `Bun.serve` instance replays a scripted sequence of responses so one
 * test can drive rate limits, transient outages, hangs, malformed payloads and
 * empty bodies through the real client stack. Every request is recorded so a
 * test can assert exactly how many attempts the client made.
 */
import type { FetchLike } from "../src/client";

/** One scripted server behaviour. The last step repeats forever. */
export type ChaosStep =
  | { readonly kind: "json"; readonly status?: number; readonly body?: unknown; readonly headers?: Record<string, string> }
  | { readonly kind: "text"; readonly status: number; readonly body: string }
  | { readonly kind: "malformed"; readonly status?: number }
  | { readonly kind: "empty"; readonly status?: number }
  | { readonly kind: "hang"; readonly ms: number };

/** One request observed by the chaos server. */
export interface ChaosHit {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

/** Running chaos server handle. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly hits: readonly ChaosHit[];
  stop(): void;
}

/** Optional per-path scripts so concurrent requests stay deterministic. */
export type ChaosScript = Readonly<Record<string, readonly ChaosStep[]>>;

/** Expand one step into a sequence, e.g. six identical 401 responses. */
export function repeat(step: ChaosStep, times: number): ChaosStep[] {
  return Array.from({ length: times }, () => step);
}

function stepAt(steps: readonly ChaosStep[], index: number): ChaosStep {
  return steps[Math.min(index, steps.length - 1)] ?? { kind: "json", body: {} };
}

/** Start a scripted server on an ephemeral port. */
export function startChaos(steps: readonly ChaosStep[], script: ChaosScript = {}): ChaosServer {
  const hits: ChaosHit[] = [];
  const counters = new Map<string, number>();
  let index = 0;
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const pathname = new URL(request.url).pathname;
      const perPath = script[pathname];
      let step: ChaosStep;
      if (perPath) {
        const next = counters.get(pathname) ?? 0;
        counters.set(pathname, next + 1);
        step = stepAt(perPath, next);
      } else {
        step = stepAt(steps, index);
        index += 1;
      }
      const hasBody = request.method !== "GET" && request.method !== "HEAD";
      const body = hasBody ? await request.text() : null;
      hits.push({
        url: request.url,
        method: request.method,
        headers: new Headers(request.headers),
        body,
      });
      switch (step.kind) {
        case "hang":
          return new Promise<Response>((resolve) => {
            const timer = setTimeout(() => {
              resolve(Response.json({ late: true }));
            }, step.ms);
            request.signal.addEventListener("abort", () => {
              clearTimeout(timer);
              resolve(new Response(null, { status: 499 }));
            });
          });
        case "malformed":
          return new Response("{broken", {
            status: step.status ?? 200,
            headers: { "Content-Type": "application/json" },
          });
        case "empty":
          return new Response(null, { status: step.status ?? 204 });
        case "text":
          return new Response(step.body, { status: step.status });
        default:
          return Response.json(step.body ?? {}, { status: step.status ?? 200, headers: step.headers });
      }
    },
  });
  return {
    baseUrl: `http://localhost:${server.port}`,
    hits,
    stop: () => {
      void server.stop(true);
    },
  };
}

/** Run a test body against a scripted server, always stopping the server. */
export async function withChaos<T>(
  steps: readonly ChaosStep[],
  run: (chaos: ChaosServer) => Promise<T>,
  script: ChaosScript = {}
): Promise<T> {
  const chaos = startChaos(steps, script);
  try {
    return await run(chaos);
  } finally {
    chaos.stop();
  }
}

/**
 * Single-flight OAuth token holder: concurrent callers share one in-flight
 * refresh and every caller observes the same rotated token.
 */
export class SingleFlightToken {
  private value: string;
  private pending: Promise<string> | null = null;
  refreshes = 0;

  constructor(initial: string) {
    this.value = initial;
  }

  get token(): string {
    return this.value;
  }

  refresh(produce: () => Promise<string>): Promise<string> {
    if (this.pending) {
      return this.pending;
    }
    const run = (async (): Promise<string> => {
      this.refreshes += 1;
      try {
        const next = await produce();
        this.value = next;
        return next;
      } finally {
        this.pending = null;
      }
    })();
    this.pending = run;
    return run;
  }
}

/** Fetch wrapper that rotates the bearer token once per 401 storm. */
export function refreshingFetch(tokens: SingleFlightToken, produce: () => Promise<string>): FetchLike {
  return async (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${tokens.token}`);
    const first = await globalThis.fetch(input, { ...init, headers });
    if (first.status !== 401) {
      return first;
    }
    await tokens.refresh(produce);
    const retryHeaders = new Headers(init?.headers);
    retryHeaders.set("Authorization", `Bearer ${tokens.token}`);
    return globalThis.fetch(input, { ...init, headers: retryHeaders });
  };
}
