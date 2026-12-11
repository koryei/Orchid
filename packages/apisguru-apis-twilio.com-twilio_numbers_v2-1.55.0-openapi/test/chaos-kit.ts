/**
 * Shared harness for the stateful chaos suites: a real local HTTP server whose
 * behaviour is scripted per request, plus small client factories.
 */
import { NumbersClient, type NumbersClientOptions } from "../src/client";

export const AUTH_HEADER = "Basic dGVzdDp0ZXN0";
export const BUNDLE_SID = "BU00000000000000000000000000000001";
export const END_USER_SID = "IT00000000000000000000000000000001";

/** How long a scripted `hang` keeps the connection open. */
export const HANG_MS = 150;

/** One recorded request received by the mock server. */
export interface Hit {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly authorization: string | null;
  readonly body: string | null;
}

/** A scripted reply: a concrete response, or `hang` to stall past a timeout. */
export type MockAction = Response | "hang";

/** Per-request script; `index` is the zero-based request ordinal. */
export type MockScript = (hit: Hit, index: number) => MockAction | Promise<MockAction>;

export interface MockServer {
  readonly baseUrl: string;
  readonly hits: Hit[];
  stop: () => void;
}

/** JSON response helper. */
export function json(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/**
 * Starts a Bun.serve HTTP server on an ephemeral port that records every hit
 * and answers according to `script`, so retry, backoff and timeout behaviour is
 * exercised against real sockets instead of a stubbed fetch.
 */
export function startMockServer(script: MockScript): MockServer {
  const hits: Hit[] = [];
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const hit: Hit = {
        method: request.method,
        path: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
        body: request.body ? await request.text() : null,
      };
      hits.push(hit);
      const action = await script(hit, hits.length - 1);
      if (action === "hang") {
        await new Promise((resolve) => setTimeout(resolve, HANG_MS));
        return new Response("late", { status: 200 });
      }
      return action;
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

/** Runs `body` against a fresh mock server and always shuts the server down. */
export async function withServer<T>(script: MockScript, body: (server: MockServer) => Promise<T>): Promise<T> {
  const server = startMockServer(script);
  try {
    return await body(server);
  } finally {
    server.stop();
  }
}

/** Builds a client pointed at a mock server with fast, explicit defaults. */
export function makeClient(baseUrl: string, extra: Partial<NumbersClientOptions> = {}): NumbersClient {
  return new NumbersClient({
    baseUrl,
    authorization: AUTH_HEADER,
    maxRetries: 0,
    baseDelayMs: 1,
    timeoutMs: 2000,
    ...extra,
  });
}

/** Awaits a promise and returns either its value or the rejection reason. */
export async function settle<T>(promise: Promise<T>): Promise<{ ok: true; value: T } | { ok: false; error: unknown }> {
  try {
    return { ok: true, value: await promise };
  } catch (error: unknown) {
    return { ok: false, error };
  }
}
