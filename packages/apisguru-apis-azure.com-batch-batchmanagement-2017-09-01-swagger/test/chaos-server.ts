/**
 * Stateful mock HTTP server used by the chaos suites. Every request is
 * recorded and handed to a responder that may change its behaviour per call
 * (rate limits, transient outages, hangs, malformed payloads, empty 204s).
 */
import type { FetchLike } from "../src/client";

export interface MockCall {
  readonly method: string;
  readonly url: string;
  readonly pathname: string;
  readonly search: string;
  readonly headers: Headers;
  readonly body: string | null;
}

export type Responder = (call: MockCall, index: number) => Response | Promise<Response>;

export interface MockServer {
  readonly origin: string;
  readonly calls: MockCall[];
  stop(): void;
}

/** Starts a local server on an ephemeral port and records every call. */
export function startMock(responder: Responder): MockServer {
  const calls: MockCall[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const parsed = new URL(request.url);
      const body = request.body === null ? null : await request.text();
      const call: MockCall = {
        method: request.method,
        url: parsed.toString(),
        pathname: parsed.pathname,
        search: parsed.search,
        headers: request.headers,
        body,
      };
      calls.push(call);
      return responder(call, calls.length - 1);
    },
  });
  return {
    origin: server.url.origin,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Wraps `fetch` so the first `failures` calls reject like a dropped socket. */
export function flakyFetch(failures: number): FetchLike {
  let attempts = 0;
  return async (input, init) => {
    attempts += 1;
    if (attempts <= failures) {
      throw new Error("socket hang up");
    }
    return fetch(input as string | URL | Request, init);
  };
}

/** Builds a JSON response with optional extra headers. */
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

/** Waits for a number of milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Resolves to the error thrown by a promise, or `null` when it resolves. */
export async function failure(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => null,
    (error: unknown) => error
  );
}

/** Extracts the message of an unknown error value. */
export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
