/**
 * Stateful local HTTP chaos harness.
 *
 * Every request increments a counter and the handler decides the response from
 * that counter, so a suite can model rate limits, transient outages, hangs,
 * malformed bodies and truncated streams exactly like a hostile upstream.
 */

/** Per-request behaviour of the chaos server. */
export type ChaosHandler = (call: number, request: Request) => Response | Promise<Response>;

/** Running chaos server bound to an ephemeral loopback port. */
export interface ChaosServer {
  readonly baseUrl: string;
  calls(): number;
  stop(): void;
}

/** Start a chaos server whose responses change on every request. */
export function startChaos(handler: ChaosHandler): ChaosServer {
  let count = 0;
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: async (request) => {
      count += 1;
      return handler(count, request);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls: () => count,
    stop: () => {
      server.stop(true);
    },
  };
}

/** JSON response helper with optional status and headers. */
export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Plain-text response helper used for malformed upstream payloads. */
export function textResponse(text: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(text, { status, headers: { "Content-Type": "text/plain", ...headers } });
}

/** An `AbortError`-shaped rejection without depending on the DOMException ctor. */
export function abortError(): Error {
  const error = new Error("The operation was aborted.");
  error.name = "AbortError";
  return error;
}

/**
 * A response that never arrives, used to exercise AbortController timeouts.
 *
 * It honours the request signal exactly like a real socket would, so an abort
 * (client cancellation or per-attempt timeout) rejects instead of hanging.
 */
export function hang(request?: Request): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = request?.signal;
    if (signal === undefined) {
      return;
    }
    if (signal.aborted) {
      reject(abortError());
      return;
    }
    signal.addEventListener("abort", () => reject(abortError()), { once: true });
  });
}

/** A body stream that stops halfway, simulating a reset connection. */
export function truncated(chunk: string): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { "Content-Type": "application/json" } });
}

/** Resolve after the given number of milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
