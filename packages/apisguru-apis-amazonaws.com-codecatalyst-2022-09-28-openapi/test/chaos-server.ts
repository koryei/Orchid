/**
 * Stateful chaos mock HTTP server used by the chaos and OAuth race suites.
 *
 * Every request is recorded and handed to a scripted handler together with its
 * 1-based sequence number, so a test can make the server misbehave on the first
 * request (429 with Retry-After), recover on the second (200), hang on the third
 * and so on.
 */
import { afterEach } from "bun:test";

/** One request as observed by the mock server. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly authorization: string | null;
  readonly contentType: string | null;
  readonly body: string | undefined;
}

/** Scripted behaviour, keyed by the 1-based request sequence number. */
export type ChaosHandler = (
  request: RecordedRequest,
  sequence: number
) => Response | Promise<Response>;

/** Handle to a running mock server. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
  stop: () => Promise<void>;
}

const running: ChaosServer[] = [];

/** Starts a mock server and stops it automatically after the current test. */
export function chaosServer(handler: ChaosHandler): ChaosServer {
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const hasBody = request.method !== "GET" && request.method !== "DELETE";
      const recorded: RecordedRequest = {
        method: request.method,
        path: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body: hasBody ? await request.text() : undefined,
      };
      requests.push(recorded);
      return handler(recorded, requests.length);
    },
  });
  const handle: ChaosServer = {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    stop: async (): Promise<void> => {
      await server.stop(true);
    },
  };
  running.push(handle);
  return handle;
}

afterEach(async () => {
  const active = running.splice(0);
  await Promise.all(active.map((server) => server.stop()));
});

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

/** Response carrying a raw body. */
export function textResponse(
  body: string,
  status = 200,
  contentType = "application/json"
): Response {
  return new Response(body, { status, headers: { "Content-Type": contentType } });
}

/** Body-less response such as 204. */
export function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

/** 429 response carrying a Retry-After header. */
export function rateLimited(retryAfter: string | null, status = 429): Response {
  const headers: Record<string, string> = {};
  if (retryAfter !== null) headers["Retry-After"] = retryAfter;
  return new Response("slow down", { status, headers: { ...headers, "Content-Type": "text/plain" } });
}

/** Truncated JSON document. */
export function malformedJson(status = 200): Response {
  return textResponse('{"items": [1, 2', status);
}

/** A response whose body stream errors halfway through, like a reset socket. */
export function truncatedStream(): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller): void {
      controller.enqueue(encoder.encode('{"items": ['));
      controller.error(new Error("connection reset by peer"));
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

/** A response that never arrives; the client must abort it. */
export function neverResponds(): Promise<Response> {
  return new Promise<Response>(() => {
    // Intentionally never settles: only the client-side abort ends the request.
  });
}

/** Waits `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
