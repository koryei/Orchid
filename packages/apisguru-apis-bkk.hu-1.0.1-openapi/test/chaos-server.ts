/**
 * Stateful chaos mock HTTP server used by the chaos and OAuth race suites.
 *
 * Every request advances a shared counter so the same URL answers differently
 * on each call: 429 with Retry-After, 502/503/504 outages, hangs for timeout
 * tests, malformed JSON, empty 204 bodies and expiring API keys.
 */
import type { FetchLike } from "../src/client";

export interface ChaosRequest {
  readonly method: string;
  readonly pathname: string;
  readonly search: URLSearchParams;
  readonly headers: Headers;
  readonly body: string | null;
  readonly index: number;
}

export type ChaosPlan = (request: ChaosRequest) => Response | Promise<Response>;

export interface ChaosServer {
  readonly url: string;
  readonly fetch: FetchLike;
  readonly requests: ChaosRequest[];
  readonly plan: { current: ChaosPlan };
  close(): Promise<void>;
}

export interface ChaosServerOptions {
  readonly plan: ChaosPlan;
  readonly port?: number;
  readonly hangSignals?: AbortSignal[];
}

/** Start a real Bun.serve mock whose behaviour changes per request. */
export function startChaosServer(options: ChaosServerOptions): ChaosServer {
  const requests: ChaosRequest[] = [];
  const plan = { current: options.plan };
  const server = Bun.serve({
    port: options.port ?? 0,
    hostname: "127.0.0.1",
    idleTimeout: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const entry: ChaosRequest = {
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: request.headers,
        body: request.body ? await request.text() : null,
        index: requests.length + 1,
      };
      requests.push(entry);
      return plan.current(entry);
    },
    error: (): Response => new Response("mock failure", { status: 500 }),
  });
  const url = `http://127.0.0.1:${server.port}`;
  return {
    url,
    fetch: (input, init) => {
      const target = input instanceof Request ? input.url : String(input);
      return fetch(target, init);
    },
    requests,
    plan,
    close: async () => {
      await server.stop(true);
    },
  };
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

/** Promise that only settles when the given signal aborts. */
export function hangUntilAborted(signal: AbortSignal | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    if (!signal) {
      return;
    }
    if (signal.aborted) {
      reject(new Error("aborted"));
      return;
    }
    signal.addEventListener(
      "abort",
      () => {
        reject(new Error("aborted"));
      },
      { once: true }
    );
  });
}

/** Deterministic pseudo-random generator for repeatable chaos sequences. */
export function seededSequence(seed: number, length: number): number[] {
  const out: number[] = [];
  let state = seed % 2147483647;
  if (state <= 0) {
    state += 2147483646;
  }
  for (let index = 0; index < length; index += 1) {
    state = (state * 16807) % 2147483647;
    out.push(state % 1000);
  }
  return out;
}
