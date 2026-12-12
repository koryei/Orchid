/**
 * Stateful HTTP mock used by the chaos suite.
 *
 * Each incoming request shifts the next queued behaviour; when the queue is
 * empty the server answers a healthy JSON 200. Because the queue is consumed
 * in order, a test can script a real sequence such as 429 -> 503 -> 200 and
 * assert both the client result and the number of requests that reached the
 * server.
 */

/** One scripted server reaction. */
export type Behaviour = (request: Request) => Response | Promise<Response>;

/** Handle on the running mock server. */
export interface MockServer {
  readonly url: string;
  hits(): number;
  recorded(): Request[];
  enqueue(...behaviours: Behaviour[]): void;
  reset(): void;
  stop(): void;
}

/** Starts a local mock server on an ephemeral port. */
export function startMockServer(): MockServer {
  const queue: Behaviour[] = [];
  const seen: Request[] = [];
  let hits = 0;
  const server = Bun.serve({
    port: 0,
    fetch(request: Request): Response | Promise<Response> {
      hits += 1;
      seen.push(request);
      const next = queue.shift();
      if (next === undefined) {
        return Response.json({ ok: true });
      }
      return next(request);
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}`,
    hits: () => hits,
    recorded: () => seen,
    enqueue: (...behaviours: Behaviour[]) => {
      queue.push(...behaviours);
    },
    reset: () => {
      queue.length = 0;
      seen.length = 0;
      hits = 0;
    },
    stop: () => {
      server.stop(true);
    },
  };
}

/** A JSON response with optional status and extra headers. */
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

/** A plain-text response used for outage simulations. */
export function statusResponse(status: number, headers: Record<string, string> = {}): Response {
  return new Response(`transient failure ${status}`, { status, headers });
}

/** A response whose body never finishes, so the client must time out. */
export function hangResponse(): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode("{"));
    },
  });
  return new Response(stream);
}

/** Resolves after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
