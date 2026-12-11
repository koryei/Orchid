/**
 * Stateful chaos HTTP mock built on `Bun.serve`.
 *
 * The script decides the response for every hit, so a single server can model
 * rate limiting, transient outages, hangs, truncated bodies and token races.
 */
export type ChaosScript = (hit: number, request: Request) => Response | Promise<Response>;

/** Handle over a running chaos server. */
export interface ChaosHandle {
  readonly origin: string;
  hitCount(): number;
  requests(): readonly { method: string; path: string; headers: Headers }[];
  stop(): void;
}

/** Start a chaos server on an ephemeral port. */
export function startChaos(script: ChaosScript): ChaosHandle {
  let hits = 0;
  const seen: { method: string; path: string; headers: Headers }[] = [];
  const server = Bun.serve({
    port: 0,
    fetch(request: Request): Response | Promise<Response> {
      hits += 1;
      const url = new URL(request.url);
      seen.push({ method: request.method, path: url.pathname, headers: new Headers(request.headers) });
      return script(hits, request);
    },
  });
  return {
    origin: `http://127.0.0.1:${server.port}`,
    hitCount: () => hits,
    requests: () => seen,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Script that never answers, used to exercise client timeouts. */
export const hang: ChaosScript = () => new Promise<Response>(() => undefined);

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Raw body response helper (malformed JSON, truncated streams). */
export function raw(text: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(text, { status, headers });
}

/** Empty-body response helper (204 style). */
export function empty(status = 204): Response {
  return new Response(null, { status });
}

/** Script that answers with the given responses in order, repeating the last one. */
export function sequence(steps: readonly (() => Response)[]): ChaosScript {
  return (hit) => {
    const index = Math.min(hit - 1, steps.length - 1);
    const step = steps[index];
    if (!step) {
      return json({ message: "exhausted" }, 500);
    }
    return step();
  };
}

/** Run a promise and return how long it took in milliseconds. */
export async function timed<T>(task: () => Promise<T>): Promise<{ value: T; elapsedMs: number }> {
  const started = performance.now();
  const value = await task();
  return { value, elapsedMs: performance.now() - started };
}
