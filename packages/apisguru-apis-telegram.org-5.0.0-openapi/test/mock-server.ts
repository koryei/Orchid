/**
 * Stateful `Bun.serve` chaos mock shared by the chaos test suites.
 *
 * Each incoming request pops the next scripted {@link Reply}, so the server's
 * behaviour changes per request: rate limits, transient outages, hangs,
 * malformed bodies or empty 204 responses. Requests are recorded in
 * {@link MockServer.hits} for assertions on the outgoing HTTP exchange.
 */

/** One scripted response. A `hang` reply stalls until the client gives up. */
export interface Reply {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
  hang?: boolean;
}

/** A recorded request received by the mock. */
export interface Hit {
  path: string;
  method: string;
  body: string;
  contentType: string | null;
}

/** Handle on a running chaos mock. */
export interface MockServer {
  readonly baseUrl: string;
  readonly hits: Hit[];
  /** Queues replies consumed in order; the default reply is `ok(true)`. */
  script(replies: Reply[]): void;
  /** Clears recorded hits and any queued replies. */
  reset(): void;
  stop(): void;
}

/** Milliseconds a `hang` reply stays open before answering on its own. */
const HANG_MS = 500;

/** Builds a successful Bot API envelope. */
export function ok(result: unknown): Reply {
  return { body: JSON.stringify({ ok: true, result }) };
}

/** Builds a Bot API error envelope. */
export function apiError(status: number, description: string, extra: Record<string, unknown> = {}): Reply {
  return { status, body: JSON.stringify({ ok: false, error_code: status, description, ...extra }) };
}

/** Starts the chaos mock on an ephemeral port. */
export function startMock(): MockServer {
  let script: Reply[] = [];
  const hits: Hit[] = [];

  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      hits.push({
        path: new URL(req.url).pathname,
        method: req.method,
        body: await req.clone().text(),
        contentType: req.headers.get("content-type"),
      });
      const reply = script.shift() ?? ok(true);
      if (reply.hang) {
        await new Promise((resolve) => setTimeout(resolve, HANG_MS));
      }
      const status = reply.status ?? 200;
      const body = status === 204 || status === 304 ? null : reply.body ?? "";
      return new Response(body, { status, headers: reply.headers ?? {} });
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    hits,
    script(replies: Reply[]): void {
      script = [...replies];
    },
    reset(): void {
      script = [];
      hits.length = 0;
    },
    stop(): void {
      server.stop(true);
    },
  };
}
