/**
 * Stateful chaos mock HTTP server for the Service Fabric Mesh SDK test suites.
 *
 * Every incoming request advances a scripted state machine, so a test can
 * model a flapping upstream (429 with `Retry-After`, then 502, then a healthy
 * response) instead of a single fixed response. Requests are recorded with the
 * headers and query string the SDK actually produced.
 */

/** One scripted response of the mock upstream. */
export type Step =
  | {
      readonly kind: "json";
      readonly status?: number;
      readonly body?: unknown;
      readonly headers?: Record<string, string>;
    }
  | { readonly kind: "text"; readonly status: number; readonly text: string; readonly headers?: Record<string, string> }
  | { readonly kind: "empty"; readonly status: number }
  | { readonly kind: "hang"; readonly ms: number };

/** One captured inbound request. */
export interface Hit {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly authorization: string | null;
  readonly apiVersion: string | null;
}

/** A running chaos server. The last scripted step repeats forever. */
export interface ChaosServer {
  readonly url: string;
  readonly hits: Hit[];
  stop(): void;
}

/** Start a local stateful mock upstream on an ephemeral port. */
export function startChaosServer(steps: readonly Step[]): ChaosServer {
  const hits: Hit[] = [];
  let served = 0;

  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      hits.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("authorization"),
        apiVersion: url.searchParams.get("api-version"),
      });
      const step = steps[Math.min(served, steps.length - 1)];
      served += 1;
      if (!step) {
        return new Response("{}", { status: 200 });
      }
      switch (step.kind) {
        case "hang": {
          await new Promise<void>((resolve) => {
            const timer = setTimeout(resolve, step.ms);
            request.signal.addEventListener(
              "abort",
              () => {
                clearTimeout(timer);
                resolve();
              },
              { once: true }
            );
          });
          return new Response(JSON.stringify({ ok: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        case "empty":
          return new Response(null, { status: step.status });
        case "text":
          return new Response(step.text, { status: step.status, headers: step.headers ?? {} });
        case "json": {
          const text = typeof step.body === "string" ? step.body : JSON.stringify(step.body ?? {});
          return new Response(text, {
            status: step.status ?? 200,
            headers: { "Content-Type": "application/json", ...(step.headers ?? {}) },
          });
        }
        default:
          return new Response("{}", { status: 200 });
      }
    },
  });

  return {
    url: `http://127.0.0.1:${server.port}`,
    hits,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Run `body` and report how long it took in milliseconds. */
export async function timed<T>(body: () => Promise<T>): Promise<{ value: T; ms: number }> {
  const started = performance.now();
  const value = await body();
  return { value, ms: performance.now() - started };
}

/** Run `body`, return the rejection reason and the elapsed milliseconds. */
export async function timedError(body: () => Promise<unknown>): Promise<{ error: unknown; ms: number }> {
  const started = performance.now();
  try {
    await body();
  } catch (error) {
    return { error, ms: performance.now() - started };
  }
  throw new Error("expected the call to reject");
}
