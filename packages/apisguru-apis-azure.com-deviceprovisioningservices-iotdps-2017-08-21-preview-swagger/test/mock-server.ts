/**
 * Stateful in-process HTTP mock for the chaos suites. Behaviours are queued per
 * request, so one server can replay a 429 -> 503 -> 200 sequence, hang a
 * request to exercise AbortController timeouts, or truncate a stream.
 */

export type Behavior =
  | { kind: "json"; body: unknown; status?: number; headers?: Record<string, string> }
  | { kind: "raw"; text: string; status?: number; headers?: Record<string, string> }
  | { kind: "empty"; status: number }
  | { kind: "hang"; ms: number }
  | { kind: "truncated"; ms: number };

export interface RecordedRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  body: string | undefined;
  headers: Headers;
  authorization: string | null;
}

export interface ChaosServer {
  origin: string;
  requests: RecordedRequest[];
  push(...behaviors: Behavior[]): void;
  reset(): void;
  stop(): void;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export function startChaosServer(): ChaosServer {
  const queue: Behavior[] = [];
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const hasBody = request.method !== "GET" && request.method !== "HEAD";
      const body = hasBody ? await request.text() : undefined;
      requests.push({
        method: request.method,
        path: url.pathname,
        query: url.searchParams,
        body,
        headers: request.headers,
        authorization: request.headers.get("authorization"),
      });
      const behavior: Behavior = queue.shift() ?? { kind: "json", body: {} };
      switch (behavior.kind) {
        case "json":
          return new Response(JSON.stringify(behavior.body), {
            status: behavior.status ?? 200,
            headers: { "Content-Type": "application/json", ...behavior.headers },
          });
        case "raw":
          return new Response(behavior.text, {
            status: behavior.status ?? 200,
            headers: { "Content-Type": "application/json", ...behavior.headers },
          });
        case "empty":
          return new Response(null, { status: behavior.status });
        case "hang":
          await sleep(behavior.ms);
          return new Response(null, { status: 204 });
        case "truncated": {
          const encoder = new TextEncoder();
          const stream = new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(encoder.encode('{"value":['));
              setTimeout(() => {
                try {
                  controller.close();
                } catch {
                  // the client already cancelled the stream
                }
              }, behavior.ms);
            },
          });
          return new Response(stream, {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
      }
    },
  });
  return {
    origin: `http://127.0.0.1:${server.port}`,
    requests,
    push: (...behaviors: Behavior[]): void => {
      queue.push(...behaviors);
    },
    reset: (): void => {
      queue.length = 0;
      requests.length = 0;
    },
    stop: (): void => {
      server.stop(true);
    },
  };
}
