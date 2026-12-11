/**
 * Shared fixtures for the stateful chaos suites: an in-process recording mock
 * and a real loopback HTTP server whose behaviour changes per request.
 */
import type { FetchLike } from "../src/client";

/** One recorded outbound request. */
export interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

/** Recording mock fetch plus the requests it saw. */
export interface ChaosFetch {
  readonly fetch: FetchLike;
  readonly calls: Recorded[];
}

/** JSON response helper. */
export function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Build a recording fetch whose handler decides each response by hit number. */
export function chaosFetch(
  handler: (url: URL, init: RequestInit | undefined, hit: number) => Response | Promise<Response>
): ChaosFetch {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

/** A loopback server that answers with a per-request stateful behaviour. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly hits: number;
  stop(): void;
}

/** Start a real HTTP server on an ephemeral loopback port. */
export function startChaosServer(
  handler: (request: Request, url: URL, hit: number) => Response | Promise<Response>
): ChaosServer {
  let hits = 0;
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: (request: Request) => {
      hits += 1;
      return handler(request, new URL(request.url), hits);
    },
  });
  return {
    get baseUrl(): string {
      return `http://127.0.0.1:${server.port}`;
    },
    get hits(): number {
      return hits;
    },
    stop(): void {
      void server.stop(true);
    },
  };
}

/** An abort error shaped like the one `fetch` rejects with. */
export function abortError(): Error {
  const error = new Error("The operation was aborted.");
  error.name = "AbortError";
  return error;
}

/** Fetch that never settles unless its signal is aborted (per-attempt hang). */
export function hangingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal?.aborted === true) {
        reject(abortError());
        return;
      }
      signal?.addEventListener("abort", () => reject(abortError()), { once: true });
    });
}

/** Delay helper for concurrency races. */
export function delay(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(() => resolve(), ms);
  });
}
