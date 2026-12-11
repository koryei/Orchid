import type { FetchLike } from "../src/client";

/** One recorded outgoing request. */
export interface CallRecord {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** Produces the response for the n-th (1-based) request. */
export type Responder = (call: CallRecord, index: number) => Response | Promise<Response>;

/** Build a fetch double that records every call and answers via `responder`. */
export function statefulFetch(responder: Responder): { fetch: FetchLike; calls: CallRecord[] } {
  const calls: CallRecord[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const record: CallRecord = {
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(record);
    return responder(record, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Empty response helper (204/200 with no body). */
export function empty(status = 204): Response {
  return new Response(null, { status });
}

/** Plain-text response helper (malformed JSON payloads). */
export function rawText(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

/** Fetch double that never resolves until its AbortSignal fires. */
export function hangingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      const fail = (): void => reject(new Error("aborted by timeout"));
      if (signal?.aborted) {
        fail();
        return;
      }
      signal?.addEventListener("abort", fail, { once: true });
    });
}

/** Sleep helper for timing assertions. */
export function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** A minimal Bun.serve based stateful mock that cycles through a script. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly hits: number[];
  stop(): void;
}

/** Start a local HTTP server whose behaviour changes on every request. */
export function startChaosServer(script: Responder[]): ChaosServer {
  const hits: number[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const index = hits.length + 1;
      hits.push(index);
      const url = new URL(request.url);
      const step = script[Math.min(index - 1, script.length - 1)];
      if (!step) {
        return json({ error: { code: "EmptyScript" } }, 500);
      }
      return step(
        { url, method: request.method, headers: new Headers(request.headers), body: undefined },
        index
      );
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    hits,
    stop: () => {
      server.stop(true);
    },
  };
}
