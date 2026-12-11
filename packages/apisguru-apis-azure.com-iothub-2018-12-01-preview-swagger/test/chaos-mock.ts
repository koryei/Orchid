/**
 * Stateful in-process HTTP mock used by the chaos suites. Every request is
 * recorded and handed to a per-request handler, so a single server can play a
 * different role on each call (429, 502, hang, malformed JSON, empty 204, ...).
 */
import { OrchidClient, type ClientOptions, type FetchLike } from "../src/client";

/** One request observed by the mock server. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly url: URL;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/**
 * Per-request behaviour. Return a `Response` to answer, or `null` to fall back
 * to the default `{"value":[]}` payload.
 */
export type ChaosHandler = (
  request: RecordedRequest,
  index: number
) => Response | Promise<Response> | null;

/** Handle of a running mock server. */
export interface ChaosServer {
  readonly url: string;
  readonly calls: RecordedRequest[];
  reset(): void;
  stop(): void;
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

/** Bodyless response (204 / 304 style). */
export function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

/** A 200 response whose JSON body is cut in half, like a dropped connection. */
export function truncatedJson(chunk: string): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

/** Promise that settles after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Start a mock server on an ephemeral port. */
export function startChaosServer(handler: ChaosHandler): ChaosServer {
  const calls: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(rawRequest) {
      const url = new URL(rawRequest.url);
      const hasBody = rawRequest.method !== "GET" && rawRequest.method !== "DELETE";
      const body = hasBody ? await rawRequest.text() : undefined;
      const entry: RecordedRequest = {
        method: rawRequest.method,
        path: url.pathname,
        url,
        headers: rawRequest.headers,
        body,
      };
      calls.push(entry);
      const response = await handler(entry, calls.length - 1);
      return response ?? jsonResponse({ value: [] });
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}`,
    calls,
    reset: () => {
      calls.length = 0;
    },
    stop: () => {
      server.stop(true);
    },
  };
}

/** Fetch implementation that talks to the local mock server. */
export const passThroughFetch: FetchLike = (input, init) => fetch(input, init);

/** Client wired to a mock server with fast, deterministic retry settings. */
export function clientFor(
  target: { readonly url: string },
  overrides: ClientOptions = {}
): OrchidClient {
  return new OrchidClient({
    baseUrl: target.url,
    fetch: passThroughFetch,
    baseDelayMs: 1,
    maxRetries: 2,
    ...overrides,
  });
}
