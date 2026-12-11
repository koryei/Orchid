/**
 * Stateful chaos mock HTTP server used by the chaos and OAuth race suites.
 *
 * A real `Bun.serve` socket answers each request through a scripted queue of
 * behaviours, so the SDK is exercised against genuine HTTP status lines,
 * headers and bodies (including truncated JSON and hanging connections).
 */
import type { FetchLike } from "../src/client";

/** One scripted HTTP response, or a hang, returned to the next request. */
export type Behaviour =
  | { kind: "json"; status: number; body: unknown; headers?: Record<string, string> }
  | { kind: "text"; status: number; body: string; headers?: Record<string, string> }
  | { kind: "empty"; status: number; headers?: Record<string, string> }
  | { kind: "hang" };

/** Recorded request as seen by the mock server. */
export interface MockRequest {
  method: string;
  path: string;
  search: string;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

export interface ChaosServer {
  readonly url: string;
  readonly requests: MockRequest[];
  readonly hits: number;
  script(...behaviours: Behaviour[]): void;
  always(behaviour: Behaviour): void;
  reset(): void;
  stop(): void;
}

function respond(behaviour: Behaviour): Response | Promise<Response> {
  if (behaviour.kind === "hang") {
    return new Promise<Response>((resolve) => {
      setTimeout(() => resolve(Response.json({ late: true })), 60_000);
    });
  }
  if (behaviour.kind === "empty") {
    return new Response(null, { status: behaviour.status, headers: behaviour.headers });
  }
  if (behaviour.kind === "text") {
    return new Response(behaviour.body, {
      status: behaviour.status,
      headers: { "Content-Type": "application/json", ...behaviour.headers },
    });
  }
  return new Response(JSON.stringify(behaviour.body), {
    status: behaviour.status,
    headers: { "Content-Type": "application/json", ...behaviour.headers },
  });
}

/** Start a chaos server. Every test must call `stop()` in `afterAll`. */
export function startChaosServer(): ChaosServer {
  const queue: Behaviour[] = [];
  const requests: MockRequest[] = [];
  let fallback: Behaviour = { kind: "json", status: 200, body: { ok: true } };
  let hits = 0;

  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      hits += 1;
      const url = new URL(request.url);
      requests.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        authorization: request.headers.get("Authorization"),
        contentType: request.headers.get("Content-Type"),
        body: await request.text(),
      });
      const next = queue.shift();
      return respond(next ?? fallback);
    },
  });

  return {
    url: `http://127.0.0.1:${server.port}`,
    requests,
    get hits() {
      return hits;
    },
    script(...behaviours: Behaviour[]) {
      queue.push(...behaviours);
    },
    always(behaviour: Behaviour) {
      fallback = behaviour;
    },
    reset() {
      queue.length = 0;
      requests.length = 0;
      hits = 0;
      fallback = { kind: "json", status: 200, body: { ok: true } };
    },
    stop() {
      server.stop(true);
    },
  };
}

/** `fetch` bound to the chaos server (the SDK is pointed at `url` instead). */
export const realFetch: FetchLike = (input, init) => fetch(input, init);
