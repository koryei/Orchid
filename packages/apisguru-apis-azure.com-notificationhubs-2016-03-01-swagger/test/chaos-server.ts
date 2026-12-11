/**
 * Stateful chaos mock HTTP server used by the chaos test suite.
 *
 * Every request is recorded and answered by the registered `plan`, so the
 * response for a given call can change per request (429 with `Retry-After`,
 * 502/503/504 transient outages, hangs for timeouts, malformed JSON, empty 204).
 */
import type { Server } from "bun";

/** One recorded request received by the mock server. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly url: URL;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** What the mock server should answer for a given request. */
export interface ChaosReply {
  readonly status?: number;
  readonly headers?: Record<string, string>;
  readonly body?: string;
  /** Delay in milliseconds before answering (used to force client timeouts). */
  readonly delayMs?: number;
}

/** Plan invoked with the 1-based request number and the recorded request. */
export type ChaosPlan = (call: number, request: RecordedRequest) => ChaosReply | Promise<ChaosReply>;

/** Running chaos mock server. */
export interface ChaosServer {
  readonly origin: string;
  readonly requests: RecordedRequest[];
  readonly hits: () => number;
  readonly stop: () => Promise<void>;
}

/** Start a stateful mock HTTP server on an ephemeral localhost port. */
export async function startChaosServer(plan: ChaosPlan): Promise<ChaosServer> {
  const requests: RecordedRequest[] = [];
  const server: Server<undefined> = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const call = requests.length + 1;
      const body = request.method === "GET" || request.method === "DELETE" ? undefined : await request.text();
      const recorded: RecordedRequest = {
        method: request.method,
        path: new URL(request.url).pathname,
        url: new URL(request.url),
        headers: new Headers(request.headers),
        body: body && body.length > 0 ? body : undefined,
      };
      requests.push(recorded);
      const reply = await plan(call, recorded);
      if (reply.delayMs && reply.delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, reply.delayMs));
      }
      const status = reply.status ?? 200;
      const headers = new Headers(reply.headers ?? {});
      if (reply.body !== undefined && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      if (status === 204) {
        return new Response(null, { status });
      }
      return new Response(reply.body ?? "", { status, headers });
    },
  });
  const origin = `http://127.0.0.1:${server.port}`;
  return {
    origin,
    requests,
    hits: () => requests.length,
    stop: async () => {
      await server.stop(true);
    },
  };
}

/** JSON reply helper. */
export function jsonReply(status: number, payload: unknown, headers: Record<string, string> = {}): ChaosReply {
  return { status, headers, body: JSON.stringify(payload) };
}
