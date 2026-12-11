/**
 * Stateful local HTTP mock used by the chaos suite. Every request consumes the
 * next scripted step, so a single server can replay 429/502/503/504 outages,
 * hangs, malformed payloads, empty 204 responses and chunked bodies in order.
 */

/** One scripted server behaviour. */
export type Step =
  | { kind: "json"; body: unknown; status?: number; headers?: Record<string, string> }
  | { kind: "raw"; body: string; status?: number; headers?: Record<string, string> }
  | { kind: "empty"; status: number; headers?: Record<string, string> }
  | { kind: "chunks"; chunks: readonly string[]; headers?: Record<string, string> }
  | { kind: "retryAfterDate"; offsetMs: number; body?: unknown }
  | { kind: "hang" };

/** Running mock server handle. */
export interface MockServer {
  readonly baseUrl: string;
  readonly hits: string[];
  /** Replace the remaining script and rewind the cursor to its first step. */
  script(next: readonly Step[]): void;
  stop(): void;
}

function respond(step: Step): Response | Promise<Response> {
  switch (step.kind) {
    case "json":
      return new Response(JSON.stringify(step.body), {
        status: step.status ?? 200,
        headers: { "Content-Type": "application/json", ...step.headers },
      });
    case "raw":
      return new Response(step.body, {
        status: step.status ?? 200,
        headers: { "Content-Type": "application/json", ...step.headers },
      });
    case "empty":
      return new Response(null, { status: step.status, headers: step.headers });
    case "chunks": {
      const parts = step.chunks;
      return new Response(
        new ReadableStream({
          start(controller) {
            const encoder = new TextEncoder();
            for (const part of parts) {
              controller.enqueue(encoder.encode(part));
            }
            controller.close();
          },
        }),
        { headers: { "Content-Type": "application/json", ...step.headers } }
      );
    }
    case "retryAfterDate":
      return new Response(JSON.stringify(step.body ?? { detail: "later" }), {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": new Date(Date.now() + step.offsetMs).toUTCString(),
        },
      });
    case "hang":
      return new Promise<Response>(() => {});
  }
}

/** Start a mock server replaying `steps` (the last step repeats forever). */
export function startMock(steps: readonly Step[] = []): MockServer {
  let current: readonly Step[] = [...steps];
  let cursor = 0;
  const hits: string[] = [];
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      hits.push(`${url.pathname}${url.search}`);
      const step = current[Math.min(cursor, current.length - 1)];
      cursor += 1;
      return respond(step ?? { kind: "json", body: {} });
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    hits,
    script(next) {
      current = [...next];
      cursor = 0;
    },
    stop() {
      server.stop(true);
    },
  };
}
