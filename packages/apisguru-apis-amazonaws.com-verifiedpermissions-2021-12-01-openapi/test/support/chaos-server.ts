/**
 * Stateful chaos mock HTTP server for the Verified Permissions SDK.
 *
 * Every request mutates server state and may answer with a transient failure
 * (429 with Retry-After, 502/503/504), a hang, a truncated stream, malformed
 * JSON or an empty 204, so the SDK retry, timeout and parsing paths are
 * exercised over real sockets instead of stubbed fetch calls.
 */

/** One request observed by the chaos server. */
export interface ChaosRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly target: string;
  readonly headers: Headers;
  readonly body: string;
}

/** Response the chaos server should answer one request with. */
export type ChaosReply =
  | { kind: "json"; status: number; body: unknown; headers?: Record<string, string> }
  | { kind: "text"; status: number; body: string; headers?: Record<string, string> }
  | { kind: "empty"; status: number; headers?: Record<string, string> }
  | { kind: "stream"; status: number; chunks: string[] }
  | { kind: "hang" };

/** Running chaos mock server with scriptable per-request behaviour. */
export interface ChaosServer {
  readonly url: string;
  readonly requests: ChaosRequest[];
  /** Installs the behaviour used for the following requests. */
  setBehaviour(behaviour: (request: ChaosRequest, index: number) => ChaosReply): void;
  /** Number of requests received so far. */
  count(): number;
  /** Targets (`X-Amz-Target`) received so far, in order. */
  targets(): string[];
  stop(): Promise<void>;
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
}

/** Starts a chaos mock server on an ephemeral localhost port. */
export function startChaosServer(
  initial?: (request: ChaosRequest, index: number) => ChaosReply
): ChaosServer {
  const requests: ChaosRequest[] = [];
  let behaviour: (request: ChaosRequest, index: number) => ChaosReply =
    initial ?? (() => ({ kind: "json", status: 200, body: { ok: true } }));

  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      const entry: ChaosRequest = {
        method: request.method,
        path: url.pathname,
        search: url.search,
        target: request.headers.get("X-Amz-Target") ?? "",
        headers: request.headers,
        body,
      };
      const index = requests.length;
      requests.push(entry);
      const reply = behaviour(entry, index);
      switch (reply.kind) {
        case "hang":
          await sleep(1500);
          return new Response("late", { status: 200 });
        case "empty":
          return new Response(null, { status: reply.status, headers: reply.headers ?? {} });
        case "stream":
          return new Response(streamOf(reply.chunks), {
            status: reply.status,
            headers: { "Content-Type": "application/json" },
          });
        case "text":
          return new Response(reply.body, {
            status: reply.status,
            headers: { "Content-Type": "application/json", ...(reply.headers ?? {}) },
          });
        case "json":
          return new Response(JSON.stringify(reply.body), {
            status: reply.status,
            headers: { "Content-Type": "application/json", ...(reply.headers ?? {}) },
          });
      }
    },
  });

  return {
    url: `http://127.0.0.1:${server.port}`,
    requests,
    setBehaviour(next) {
      behaviour = next;
    },
    count() {
      return requests.length;
    },
    targets() {
      return requests.map((entry) => entry.target);
    },
    async stop() {
      await server.stop(true);
    },
  };
}
