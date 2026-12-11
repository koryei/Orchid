/**
 * Stateful local HTTP mock used by the chaos suite.
 *
 * A script of {@link Behavior} values is replayed one entry per incoming
 * request; once the script is exhausted the last entry repeats, so an
 * "always unavailable" server and a "429 then 200" server are the same
 * primitive. Every request is recorded so tests can assert on retry counts,
 * headers, bodies and query strings.
 */

export type Behavior =
  | { kind: "json"; payload: unknown; status?: number; headers?: Record<string, string> }
  | { kind: "text"; body: string; status?: number; headers?: Record<string, string> }
  | { kind: "empty"; status?: number }
  | { kind: "hang"; ms: number }
  | { kind: "unauthorized" };

export interface RecordedRequest {
  method: string;
  url: string;
  headers: Headers;
  body: string | null;
}

export interface MockServer {
  baseUrl: string;
  calls: RecordedRequest[];
  script: Behavior[];
  stop: () => void;
}

async function respond(behavior: Behavior): Promise<Response> {
  switch (behavior.kind) {
    case "json":
      return new Response(JSON.stringify(behavior.payload), {
        status: behavior.status ?? 200,
        headers: { "Content-Type": "application/json", ...behavior.headers },
      });
    case "text":
      return new Response(behavior.body, {
        status: behavior.status ?? 200,
        headers: { "Content-Type": "application/json", ...behavior.headers },
      });
    case "empty":
      return new Response(null, { status: behavior.status ?? 204 });
    case "unauthorized":
      return new Response(JSON.stringify({ Message: "unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    case "hang":
      await new Promise((resolve) => setTimeout(resolve, behavior.ms));
      return new Response(null, { status: 504 });
  }
}

/** Starts the mock on an ephemeral port and returns its handle. */
export function startMockServer(script: Behavior[]): MockServer {
  const calls: RecordedRequest[] = [];
  let index = 0;
  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      const body = req.method === "GET" || req.method === "HEAD" ? null : await req.text();
      calls.push({ method: req.method, url: `${url.pathname}${url.search}`, headers: new Headers(req.headers), body });
      const fallback: Behavior = { kind: "empty", status: 204 };
      const behavior = script[index] ?? script[script.length - 1] ?? fallback;
      index += 1;
      return respond(behavior);
    },
  });
  return {
    baseUrl: server.url.origin,
    calls,
    script,
    stop: () => {
      server.stop(true);
    },
  };
}
