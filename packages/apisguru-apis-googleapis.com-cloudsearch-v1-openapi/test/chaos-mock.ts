/**
 * Stateful chaos mock HTTP server used by the chaos and OAuth race suites.
 *
 * Each incoming request consumes the next scripted step; the final step
 * repeats forever. Steps can delay, hang until the client disconnects, emit a
 * truncated stream, or return an arbitrary status/body/header combination.
 */

export interface ScriptedStep {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
  /** Delay before answering, in milliseconds. */
  delayMs?: number;
  /** Never answer until the client aborts the request. */
  hang?: boolean;
  /** Answer with a body stream that errors halfway through. */
  truncated?: boolean;
}

export interface MockServer {
  origin: string;
  hits: string[];
  stop: () => void;
}

const encoder = new TextEncoder();

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function startMockServer(script: ScriptedStep[]): MockServer {
  const hits: string[] = [];
  let index = 0;
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      hits.push(`${request.method} ${url.pathname}${url.search}`);
      const step = script[Math.min(index, script.length - 1)] ?? { status: 200, body: "{}" };
      index += 1;
      if (step.delayMs !== undefined) {
        await wait(step.delayMs);
      }
      if (step.hang === true) {
        await new Promise<void>((resolve) => {
          if (request.signal.aborted) {
            resolve();
            return;
          }
          request.signal.addEventListener("abort", () => resolve(), { once: true });
        });
        return new Response("client aborted", { status: 499 });
      }
      if (step.truncated === true) {
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(encoder.encode('{"results": ['));
            controller.error(new Error("stream truncated"));
          },
        });
        return new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } });
      }
      const status = step.status ?? 200;
      const body = status === 204 || status === 304 ? null : (step.body ?? "");
      return new Response(body, {
        status,
        headers: { "Content-Type": "application/json", ...(step.headers ?? {}) },
      });
    },
  });
  return {
    origin: server.url.origin,
    hits,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Runs `fn` against a fresh mock server and always shuts the server down. */
export async function withServer<T>(script: ScriptedStep[], fn: (server: MockServer) => Promise<T>): Promise<T> {
  const server = startMockServer(script);
  try {
    return await fn(server);
  } finally {
    server.stop();
  }
}
