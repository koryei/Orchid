/**
 * Stateful chaos harness for the Key Vault SDK tests.
 *
 * `scriptedFetch` answers each call with the next step of a script (so the same
 * mock can return 429, then 503, then a malformed body), and `startServer`
 * exposes the same script over a real local `Bun.serve` socket for the cases
 * that must exercise the actual HTTP client stack.
 */
import type { FetchLike } from "../src/client";

/** One scripted response, applied to a single request. */
export interface Step {
  /** HTTP status, default 200. */
  status?: number;
  /** Response headers. */
  headers?: Record<string, string>;
  /** JSON body, serialised with `JSON.stringify`. */
  json?: unknown;
  /** Raw body text, wins over `json`. */
  text?: string;
  /** Delay before answering, in milliseconds. */
  delayMs?: number;
  /** Never answer; the request only settles when its signal aborts. */
  hang?: boolean;
  /** Reject the fetch promise itself instead of answering. */
  networkError?: string;
}

/** A recorded outgoing request. */
export interface RecordedCall {
  readonly method: string;
  readonly url: URL;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** A scripted mock plus the requests it received. */
export interface ScriptedMock {
  readonly fetch: FetchLike;
  readonly calls: RecordedCall[];
}

function abortFailure(): Error {
  return new DOMException("The operation was aborted.", "AbortError");
}

function buildResponse(step: Step): Response {
  const status = step.status ?? 200;
  const headers = new Headers(step.headers);
  let body: string | undefined;
  if (step.text !== undefined) {
    body = step.text;
  } else if (step.json !== undefined) {
    body = JSON.stringify(step.json);
    if (!headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
  }
  if (status === 204 || status === 205) {
    return new Response(null, { status, headers });
  }
  return new Response(body ?? null, { status, headers });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Answer each request with the next scripted step (the last step repeats). */
export function scriptedFetch(steps: readonly Step[]): ScriptedMock {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      method: init?.method ?? "GET",
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const step = steps[Math.min(calls.length - 1, steps.length - 1)] ?? {};
    if (step.delayMs !== undefined && step.delayMs > 0) {
      await delay(step.delayMs);
    }
    if (step.networkError !== undefined) {
      throw new TypeError(step.networkError);
    }
    if (step.hang) {
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) {
          return;
        }
        if (signal.aborted) {
          reject(abortFailure());
          return;
        }
        signal.addEventListener("abort", (): void => reject(abortFailure()), { once: true });
      });
    }
    return buildResponse(step);
  };
  return { fetch: fetchImpl, calls };
}

/** A real local HTTP server whose answer changes with every request. */
export interface LocalServer {
  readonly baseUrl: string;
  readonly requests: RecordedCall[];
  readonly count: () => number;
  readonly stop: () => Promise<void>;
}

/** Start a `Bun.serve` instance that plays a script over real sockets. */
export function startServer(steps: readonly Step[]): LocalServer {
  const requests: RecordedCall[] = [];
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      requests.push({
        method: request.method,
        url,
        headers: new Headers(request.headers),
        body: request.method === "GET" ? undefined : await request.text(),
      });
      const step = steps[Math.min(requests.length - 1, steps.length - 1)] ?? {};
      if (step.delayMs !== undefined && step.delayMs > 0) {
        await delay(step.delayMs);
      }
      return buildResponse(step);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    count: (): number => requests.length,
    stop: async (): Promise<void> => {
      await server.stop(true);
    },
  };
}
