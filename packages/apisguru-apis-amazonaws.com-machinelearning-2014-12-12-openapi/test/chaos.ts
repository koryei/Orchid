/**
 * Stateful chaos mock HTTP server shared by the chaos and OAuth race suites.
 *
 * Every request advances one scripted plan step, so a test can describe a
 * sequence such as `throttle(1) -> outage(503) -> ok` and assert on the exact
 * number of wire calls the SDK made, on the `Retry-After` it honoured, and on
 * the payload it finally accepted.
 */
import { MachineLearningClient } from "../src/client";
import { SingleFlight } from "../src/security";

/** One scripted server behaviour. */
export type Step =
  | { kind: "ok"; body: unknown; status?: number }
  | { kind: "status"; status: number; body: string; retryAfter?: string }
  | { kind: "raw"; status: number; body: string; contentType?: string }
  | { kind: "empty"; status: number }
  | { kind: "hang"; ms: number }
  | { kind: "network"; message: string };

/** One request as the mock server observed it on the wire. */
export interface WireCall {
  url: string;
  method: string;
  target: string;
  body: string | undefined;
  authorization: string | null;
  at: number;
}

/** Stateful mock server: a queue of steps plus everything it recorded. */
export interface ChaosServer {
  readonly fetch: typeof globalThis.fetch;
  readonly origin: string;
  readonly calls: WireCall[];
  readonly steps: Step[];
  push(...steps: Step[]): void;
  close(): Promise<void>;
}

/** A 200 response carrying `body` as JSON. */
export const ok = (body: unknown, status?: number): Step => ({ kind: "ok", body, status });

/** A bare status response, optionally advertising `Retry-After` seconds. */
export const status = (code: number, retryAfter?: number): Step => ({
  kind: "status",
  status: code,
  body: JSON.stringify({ __type: `Chaos${code}Exception`, message: `chaos ${code}` }),
  retryAfter: retryAfter === undefined ? undefined : String(retryAfter),
});

/** A 429 throttling response. */
export const throttle = (retryAfter?: number): Step => status(429, retryAfter);

/** A 502, 503 or 504 transient outage. */
export const outage = (code: 502 | 503 | 504, retryAfter?: number): Step => status(code, retryAfter);

/** A response whose body is not valid JSON. */
export const malformed = (text = '{"Results": [', code = 200): Step => ({
  kind: "raw",
  status: code,
  body: text,
  contentType: "application/x-amz-json-1.1",
});

/** A bodyless response such as a 204. */
export const empty = (code = 204): Step => ({ kind: "empty", status: code });

/** A response that never arrives, forcing the client timeout to fire. */
export const hang = (ms = 5000): Step => ({ kind: "hang", ms });

/** A transport failure that rejects the fetch promise. */
export const networkError = (message = "socket hang up"): Step => ({
  kind: "network",
  message,
});

/**
 * Starts a real Bun HTTP server on an ephemeral port and returns the stateful
 * chaos handle. Each request consumes one step; once the plan is drained the
 * last served step repeats, which models a server stuck in one state.
 */
export function startChaosServer(...plan: Step[]): ChaosServer {
  const steps = [...plan];
  const calls: WireCall[] = [];
  const started = Date.now();
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let last: Step | undefined;

  const take = (): Step | undefined => {
    const next = steps.shift() ?? last;
    last = next;
    return next;
  };

  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const body = request.method === "POST" ? await request.text() : undefined;
      calls.push({
        url: request.url,
        method: request.method,
        target: request.headers.get("X-Amz-Target") ?? url.hash.replace("#X-Amz-Target=", ""),
        body,
        authorization: request.headers.get("Authorization"),
        at: Date.now() - started,
      });
      const step = take();
      if (step === undefined) {
        return new Response(JSON.stringify({}), {
          status: 200,
          headers: { "Content-Type": "application/x-amz-json-1.1" },
        });
      }
      switch (step.kind) {
        case "ok":
          return new Response(JSON.stringify(step.body), {
            status: step.status ?? 200,
            headers: { "Content-Type": "application/x-amz-json-1.1" },
          });
        case "status": {
          const headers: Record<string, string> = { "Content-Type": "application/json" };
          if (step.retryAfter !== undefined) headers["Retry-After"] = step.retryAfter;
          return new Response(step.body, { status: step.status, headers });
        }
        case "raw":
          return new Response(step.body, {
            status: step.status,
            headers: { "Content-Type": step.contentType ?? "text/plain" },
          });
        case "empty":
          return new Response(null, { status: step.status });
        case "hang":
          return new Promise<Response>((resolve) => {
            const timer = setTimeout(() => {
              timers.delete(timer);
              resolve(new Response("late", { status: 200 }));
            }, step.ms);
            timers.add(timer);
          });
        case "network":
          return new Response(JSON.stringify({ message: step.message }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
      }
    },
  });

  const port = server.port;
  if (port === undefined) {
    throw new Error("chaos server did not bind a port");
  }

  return {
    fetch: globalThis.fetch,
    origin: `http://127.0.0.1:${port}`,
    calls,
    steps,
    push: (...next: Step[]): void => {
      steps.push(...next);
    },
    close: async (): Promise<void> => {
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
      await server.stop(true);
    },
  };
}

/** Builds a client bound to a running chaos server. */
export function chaosClient(
  chaos: ChaosServer,
  options: { maxRetries?: number; timeoutMs?: number; headers?: Record<string, string> } = {}
): MachineLearningClient {
  return new MachineLearningClient({
    baseUrl: chaos.origin,
    fetch: chaos.fetch,
    maxRetries: options.maxRetries ?? 2,
    timeoutMs: options.timeoutMs ?? 2000,
    headers: options.headers,
  });
}

/**
 * Fetch implementation that rejects `failures` times with a transport error
 * before delegating to `next`, so retry behaviour is deterministic.
 */
export function flakyFetch(
  failures: number,
  next: typeof globalThis.fetch
): { fetch: typeof globalThis.fetch; attempts: () => number } {
  let attempts = 0;
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    attempts += 1;
    if (attempts <= failures) {
      throw new TypeError("socket hang up");
    }
    return next(input, init);
  };
  return { fetch: impl as typeof globalThis.fetch, attempts: () => attempts };
}

/** Waits until `predicate` holds or `timeoutMs` elapses. */
export async function waitFor(predicate: () => boolean, timeoutMs = 2000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error("timed out waiting for condition");
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
}

/** Deterministic LCG used to interleave the token-refresh race tasks. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

/** Counts how many times an OAuth refresh actually executed. */
export interface RefreshStats {
  runs: number;
  issued: string[];
}

/**
 * Single-flight OAuth token refresh with a deterministic, mildly slow issuer,
 * so concurrent callers genuinely overlap in time.
 */
export function oauthRefresh(stats: RefreshStats, delayMs = 5): SingleFlight<string> {
  return new SingleFlight<string>(async () => {
    stats.runs += 1;
    const token = `token-${stats.runs}`;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    stats.issued.push(token);
    return token;
  });
}
