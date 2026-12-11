import type { FetchLike } from "../../src/client";

/** One request observed by the chaos server. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly headers: Headers;
  readonly body: string | null;
}

/** A scripted server reaction consumed once, in order. */
export type ChaosStep =
  | { kind: "json"; status: number; body: unknown; headers?: Record<string, string> }
  | { kind: "raw"; status: number; body: string; headers?: Record<string, string> }
  | { kind: "empty"; status: number; headers?: Record<string, string> }
  | { kind: "hang"; delayMs: number }
  | { kind: "truncated"; status: number; prefix: string };

interface Queued {
  readonly match: string;
  readonly steps: ChaosStep[];
}

/** Stateful mock HTTP server whose behaviour changes per request. */
export interface ChaosServer {
  readonly url: string;
  readonly requests: RecordedRequest[];
  /** Queue reactions for every path containing `match` ("" matches all). */
  queue(match: string, ...steps: ChaosStep[]): void;
  /** Number of queued steps still waiting for a request. */
  pending(): number;
  stop(): void;
}

function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function truncatedResponse(status: number, prefix: string): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(prefix));
      controller.error(new Error("stream truncated"));
    },
  });
  return new Response(stream, { status, headers: { "Content-Type": "application/json" } });
}

/** Start a local chaos server on an ephemeral port. */
export function startChaosServer(): ChaosServer {
  const requests: RecordedRequest[] = [];
  const queued: Queued[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body =
        request.method === "GET" || request.method === "HEAD" ? null : await request.text();
      requests.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        headers: request.headers,
        body,
      });
      const entry = queued.find((item) => item.match === "" || url.pathname.includes(item.match));
      const step = entry?.steps.shift();
      if (!step) {
        return jsonResponse(200, { value: [] });
      }
      switch (step.kind) {
        case "json":
          return jsonResponse(step.status, step.body, step.headers);
        case "raw":
          return new Response(step.body, { status: step.status, headers: step.headers });
        case "empty":
          return new Response(null, { status: step.status, headers: step.headers });
        case "hang":
          await Bun.sleep(step.delayMs);
          return jsonResponse(200, { value: [] });
        case "truncated":
          return truncatedResponse(step.status, step.prefix);
      }
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}`,
    requests,
    queue: (match, ...steps) => {
      const existing = queued.find((item) => item.match === match);
      if (existing) {
        existing.steps.push(...steps);
      } else {
        queued.push({ match, steps: [...steps] });
      }
    },
    pending: () => queued.reduce((total, item) => total + item.steps.length, 0),
    stop: () => {
      server.stop(true);
    },
  };
}

/** A fetch implementation that always answers with one canned JSON response. */
export function staticFetch(body: unknown, status = 200): FetchLike {
  return async () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
}
