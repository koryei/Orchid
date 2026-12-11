/**
 * Stateful in-process HTTP mock shared by the chaos suites.
 *
 * The server replays a script of replies, one per request, and repeats the
 * last reply once the script is exhausted. Every request is recorded so tests
 * can assert on method, path, headers and body. The script can be swapped
 * between tests, which is what makes the mock stateful.
 */
import { CloudFrontClient, type CloudFrontClientConfig } from "../src/client";

export type Reply =
  | { kind: "text"; status: number; body: string; headers?: Record<string, string> }
  | { kind: "empty"; status: number }
  | { kind: "hang"; ms: number }
  | { kind: "truncated"; status: number };

export interface RecordedRequest {
  method: string;
  path: string;
  headers: Headers;
  body: string;
}

export interface MockServer {
  baseUrl: string;
  script(replies: Reply[]): void;
  hits(): number;
  requests(): RecordedRequest[];
  stop(): void;
}

export const OK: Reply = { kind: "text", status: 200, body: "<Distribution/>" };

export function textReply(
  status: number,
  body: string,
  headers?: Record<string, string>
): Reply {
  return { kind: "text", status, body, headers };
}

async function toResponse(reply: Reply, request: Request): Promise<Response> {
  if (reply.kind === "empty") {
    return new Response(null, { status: reply.status });
  }
  if (reply.kind === "hang") {
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, reply.ms);
      request.signal.addEventListener(
        "abort",
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true }
      );
    });
    return new Response("<Late/>", { status: 200 });
  }
  if (reply.kind === "truncated") {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("<Distribution>"));
        controller.error(new Error("connection reset"));
      },
    });
    return new Response(stream, { status: reply.status });
  }
  return new Response(reply.body, { status: reply.status, headers: reply.headers });
}

/** Starts the mock server on an ephemeral port. */
export function createMockServer(): MockServer {
  let replies: Reply[] = [OK];
  let hits = 0;
  const requests: RecordedRequest[] = [];

  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      hits += 1;
      const url = new URL(request.url);
      requests.push({
        method: request.method,
        path: `${url.pathname}${url.search}`,
        headers: new Headers(request.headers),
        body: await request.text(),
      });
      const reply = replies[Math.min(hits - 1, replies.length - 1)] ?? OK;
      return toResponse(reply, request);
    },
  });

  return {
    baseUrl: `http://localhost:${server.port}`,
    script(next: Reply[]): void {
      replies = next.length > 0 ? next : [OK];
      hits = 0;
      requests.length = 0;
    },
    hits: () => hits,
    requests: () => requests,
    stop: (): void => {
      server.stop(true);
    },
  };
}

/** Builds a client pointed at the mock server. */
export function clientFor(
  mock: MockServer,
  config: CloudFrontClientConfig = {}
): CloudFrontClient {
  return new CloudFrontClient({ baseUrl: mock.baseUrl, ...config });
}

/** Resolves to the thrown error, or `undefined` when the promise resolved. */
export async function capture(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  return undefined;
}

/** Waits for `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
