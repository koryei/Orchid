/**
 * Stateful chaos mock HTTP server used by the chaos, OAuth and MCP suites.
 *
 * Every request is recorded and handed to a responder that decides the reply
 * from the request itself and from how many requests came before it, so a
 * test can script sequences such as 429 -> 502 -> 200.
 */

/** One request observed by the mock server. */
export interface RecordedRequest {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

/** A scripted reply. `json` wins over `text` when both are set. */
export interface Reply {
  status: number;
  json?: unknown;
  text?: string;
  headers?: Record<string, string>;
  /** Delay before answering, used to simulate a hanging upstream. */
  delayMs?: number;
}

/** Decides the reply for the n-th request (1-based). */
export type Responder = (request: RecordedRequest, index: number) => Reply | Promise<Reply>;

/** Handle on a running chaos server. */
export interface ChaosServer {
  baseUrl: string;
  requests: RecordedRequest[];
  stop(): void;
}

/** Resolve after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Shorthand for a JSON reply. */
export function jsonReply(json: unknown, status = 200, headers: Record<string, string> = {}): Reply {
  return { status, json, headers };
}

/** Shorthand for a body-less reply such as 204. */
export function emptyReply(status: number, headers: Record<string, string> = {}): Reply {
  return { status, headers };
}

/** Start a chaos server on an ephemeral port. */
export function startChaosServer(responder: Responder): ChaosServer {
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const body = await request.text();
      const recorded: RecordedRequest = {
        url: new URL(request.url),
        method: request.method,
        headers: request.headers,
        body: body.length > 0 ? body : null,
      };
      requests.push(recorded);
      let reply: Reply;
      try {
        reply = await responder(recorded, requests.length);
      } catch {
        return new Response("responder failed", { status: 500 });
      }
      if (reply.delayMs !== undefined && reply.delayMs > 0) {
        await sleep(reply.delayMs);
        if (request.signal.aborted) {
          return new Response(null, { status: 499 });
        }
      }
      const headers = new Headers(reply.headers ?? {});
      let payload: string | null = reply.text ?? null;
      if (reply.json !== undefined) {
        payload = JSON.stringify(reply.json);
        headers.set("Content-Type", "application/json");
      }
      return new Response(payload, { status: reply.status, headers });
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    stop: () => {
      server.stop(true);
    },
  };
}
