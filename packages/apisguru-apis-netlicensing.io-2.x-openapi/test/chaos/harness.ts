/**
 * Stateful chaos mock HTTP server for the NetLicensing SDK/MCP suites.
 *
 * Each incoming request is recorded and answered by the next queued phase (or
 * the fallback phase), so a test can script exact outage sequences: 429 with
 * `Retry-After`, 502/503/504 bursts, hangs for timeouts, malformed JSON and
 * empty 204 responses.
 */

/** One request as observed by the mock server. */
export interface RecordedRequest {
  readonly url: string;
  readonly path: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string;
  readonly signal: AbortSignal;
}

/** A scripted server reaction. */
export type Phase = (request: RecordedRequest) => Response | Promise<Response>;

/** Canonical success envelope used across the chaos suite. */
export const ENVELOPE = JSON.stringify({ items: { item: [{ type: "Product", number: "P1" }] } });

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Plain-text response helper (used for non-JSON error bodies). */
export function text(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain", ...headers } });
}

/** Empty body response helper (204 / 200 with no payload). */
export function empty(status = 204): Response {
  return new Response(null, { status });
}

/** Truncated / invalid JSON payload. */
export function malformed(status = 200): Response {
  return new Response('{"items": {"item": [', {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * A response whose body dies half-way through: the client sees a transport
 * failure while reading the payload, exactly like a dropped connection.
 */
export function truncatedStream(status = 200): Phase {
  return () =>
    new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"items":'));
          controller.error(new Error("stream truncated"));
        },
      }),
      { status, headers: { "Content-Type": "application/json" } }
    );
}

/**
 * A phase that never answers in time: it resolves only when the client aborts
 * (releasing the socket) or after a short safety fallback.
 */
export function hanging(fallbackMs = 250): Phase {
  return (request) =>
    new Promise<Response>((resolve) => {
      const timer = setTimeout(() => resolve(json({ late: true })), fallbackMs);
      request.signal.addEventListener(
        "abort",
        () => {
          clearTimeout(timer);
          resolve(new Response(null, { status: 499 }));
        },
        { once: true }
      );
    });
}

/** Stateful mock server with a scripted response queue. */
export class ChaosServer {
  private server: ReturnType<typeof Bun.serve> | null = null;
  private readonly queue: Phase[] = [];
  private fallback: Phase = () => json({ items: {} });
  readonly calls: RecordedRequest[] = [];

  start(): this {
    if (this.server !== null) {
      return this;
    }
    this.server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch: async (request) => {
        const url = new URL(request.url);
        const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
        const recorded: RecordedRequest = {
          url: request.url,
          path: url.pathname,
          method: request.method,
          headers: request.headers,
          body,
          signal: request.signal,
        };
        this.calls.push(recorded);
        const phase = this.queue.shift() ?? this.fallback;
        return await phase(recorded);
      },
    });
    return this;
  }

  stop(): void {
    this.server?.stop(true);
    this.server = null;
  }

  get baseUrl(): string {
    if (this.server === null) {
      throw new Error("ChaosServer is not running");
    }
    return `http://127.0.0.1:${this.server.port}`;
  }

  /** Append scripted reactions, consumed in order. */
  enqueue(...phases: Phase[]): this {
    this.queue.push(...phases);
    return this;
  }

  /** Reaction used once the queue is empty. */
  setFallback(phase: Phase): this {
    this.fallback = phase;
    return this;
  }

  /** Number of requests served so far. */
  get callCount(): number {
    return this.calls.length;
  }

  /** Clear recorded calls and pending scripted reactions. */
  reset(): void {
    this.queue.length = 0;
    this.calls.length = 0;
    this.fallback = () => json({ items: {} });
  }
}
