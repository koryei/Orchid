/**
 * Stateful mock HTTP server for the chaos suite.
 *
 * Every request advances a script, so the same endpoint can answer 429 with a
 * `Retry-After`, then a 503, then a healthy payload. That exercises retries,
 * timeouts, malformed bodies and empty responses over a real socket instead of
 * a hand-rolled stub.
 */
import { TwilioChatClient, type ClientOptions } from "../src/client";

/** One scripted server reaction. The last entry repeats forever. */
export type Behavior =
  | { readonly kind: "json"; readonly body: unknown; readonly status?: number; readonly headers?: Record<string, string> }
  | { readonly kind: "text"; readonly body: string; readonly status?: number; readonly headers?: Record<string, string> }
  | { readonly kind: "empty"; readonly status: number; readonly headers?: Record<string, string> }
  | { readonly kind: "hang"; readonly ms: number };

/** One request the mock server received. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly body: string;
}

/** Handle on a running mock server. */
export interface MockServer {
  readonly baseUrl: string;
  hits(): number;
  requests(): readonly RecordedRequest[];
  stop(): void;
}

const FALLBACK: Behavior = { kind: "empty", status: 204 };

function respond(behavior: Behavior): Response {
  switch (behavior.kind) {
    case "json":
      return new Response(JSON.stringify(behavior.body), {
        status: behavior.status ?? 200,
        headers: { "Content-Type": "application/json", ...behavior.headers },
      });
    case "text":
      return new Response(behavior.body, {
        status: behavior.status ?? 200,
        headers: { "Content-Type": "text/plain", ...behavior.headers },
      });
    case "empty":
      return new Response(null, { status: behavior.status, headers: behavior.headers });
    default:
      return new Response(JSON.stringify({ late: true }), { status: 200 });
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Start a mock server that replays `script`, one entry per request. */
export function startMockServer(script: readonly Behavior[]): MockServer {
  const recorded: RecordedRequest[] = [];
  let hits = 0;
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      hits += 1;
      const index = hits - 1;
      const behavior = script[index] ?? script[script.length - 1] ?? FALLBACK;
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      recorded.push({ method: request.method, path: new URL(request.url).pathname, body });
      if (behavior.kind === "hang") {
        await delay(behavior.ms);
      }
      return respond(behavior);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    hits: () => hits,
    requests: () => recorded,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Run `body` against a fresh mock server and always shut the server down. */
export async function withServer<T>(script: readonly Behavior[], body: (server: MockServer) => Promise<T>): Promise<T> {
  const server = startMockServer(script);
  try {
    return await body(server);
  } finally {
    server.stop();
  }
}

/** Client wired to the mock server with fast retry settings. */
export function chaosClient(server: MockServer, extra: Partial<ClientOptions> = {}): TwilioChatClient {
  return new TwilioChatClient({
    baseUrl: server.baseUrl,
    maxRetries: 2,
    baseDelayMs: 1,
    timeoutMs: 2000,
    ...extra,
  });
}

/** Settle a promise into a value/error pair so a test can assert on both. */
export async function outcome<T>(run: Promise<T>): Promise<{ readonly value: T | undefined; readonly error: unknown }> {
  try {
    return { value: await run, error: undefined };
  } catch (error) {
    return { value: undefined, error };
  }
}
