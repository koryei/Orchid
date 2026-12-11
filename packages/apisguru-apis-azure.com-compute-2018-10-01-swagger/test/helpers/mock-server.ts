/**
 * Stateful chaos mock HTTP server for the Azure Compute SDK test suite.
 *
 * One `Bun.serve` instance whose behaviour changes per request according to a
 * scripted list of fault modes, plus a real single-flight OAuth token endpoint
 * that records concurrent refresh attempts.
 */
import type { Server } from "bun";

/** One scripted response. */
export interface Fault {
  /** HTTP status to answer with. */
  readonly status: number;
  /** Extra response headers (Retry-After, Content-Type ...). */
  readonly headers?: Record<string, string>;
  /** Raw body text; omitted means an empty body. */
  readonly body?: string;
  /** Delay in milliseconds before answering. */
  readonly delayMs?: number;
}

/** Recorded inbound request. */
export interface Hit {
  readonly method: string;
  readonly path: string;
  readonly url: string;
  readonly authorization: string | null;
  readonly contentType: string | null;
  readonly body: string;
  readonly at: number;
}

/** Running mock server handle. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly hits: Hit[];
  readonly tokenIssues: number[];
  tokenLatencyMs: number;
  setScript(faults: readonly Fault[]): void;
  push(fault: Fault): void;
  stop(): void;
}

function jsonFault(status: number, payload: unknown, headers: Record<string, string> = {}): Fault {
  return { status, headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(payload) };
}

/** 429 with a Retry-After header (seconds). */
export function rateLimited(retryAfter: string): Fault {
  return jsonFault(429, { code: "TooManyRequests", message: "slow down" }, { "Retry-After": retryAfter });
}

/** 502/503/504 transient gateway outage. */
export function transient(status: 502 | 503 | 504): Fault {
  return jsonFault(status, { code: "Unavailable", message: `upstream ${status}` });
}

/** A response that never arrives before the client timeout fires. */
export function hang(delayMs = 400): Fault {
  return { status: 200, delayMs, headers: { "Content-Type": "application/json" }, body: "{}" };
}

/** A 200 response with a body that is not valid JSON. */
export function malformed(): Fault {
  return { status: 200, headers: { "Content-Type": "application/json" }, body: "{\"value\": [1, 2," };
}

/** An empty 204 No Content response. */
export function empty(): Fault {
  return { status: 204 };
}

/** A healthy JSON response. */
export function ok(payload: unknown, status = 200): Fault {
  return jsonFault(status, payload);
}

/** Start the mock server on an ephemeral port. */
export function startChaosServer(script: readonly Fault[] = []): ChaosServer {
  const queue: Fault[] = [...script];
  const hits: Hit[] = [];
  const tokenIssues: number[] = [];
  const state = { tokenLatencyMs: 20, last: ok({}) };

  const server: Server<unknown> = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      if (url.pathname === "/oauth2/token") {
        const issued = tokenIssues.length + 1;
        tokenIssues.push(issued);
        await new Promise((resolve) => setTimeout(resolve, state.tokenLatencyMs));
        return new Response(JSON.stringify({ access_token: `token-${issued}`, expires_in: 3600 }), {
          headers: { "Content-Type": "application/json" },
        });
      }
      hits.push({
        method: request.method,
        path: url.pathname,
        url: url.toString(),
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body,
        at: Date.now(),
      });
      const fault = queue.shift();
      if (fault) {
        state.last = fault;
      }
      const current = fault ?? state.last;
      if (current.delayMs) {
        await new Promise((resolve) => setTimeout(resolve, current.delayMs));
      }
      const headers = new Headers(current.headers ?? {});
      if (current.status === 204 || current.body === undefined) {
        return new Response(null, { status: current.status, headers });
      }
      return new Response(current.body, { status: current.status, headers });
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port ?? 0}`,
    hits,
    tokenIssues,
    get tokenLatencyMs(): number {
      return state.tokenLatencyMs;
    },
    set tokenLatencyMs(value: number) {
      state.tokenLatencyMs = value;
    },
    setScript(faults: readonly Fault[]): void {
      queue.length = 0;
      queue.push(...faults);
    },
    push(fault: Fault): void {
      queue.push(fault);
    },
    stop(): void {
      server.stop(true);
    },
  };
}
