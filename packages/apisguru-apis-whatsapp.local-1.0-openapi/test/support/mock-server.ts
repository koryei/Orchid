import type { Server } from "bun";

/**
 * Stateful local mock HTTP server used by the chaos and OAuth race suites.
 *
 * The handler's behaviour changes per request: a path can be scripted with a
 * queue such as `["503", "200"]` via `state.scripts` (a script wins over the
 * built-in behaviour). Supported steps: `429`, `500`, `502`, `503`, `504`, any
 * numeric status, `hang`, `malformed`, `empty`, `emptyJson`, `jsonText`,
 * `errorText`, `text` and `binary`. Query `retryAfter=<seconds|date|anything>`
 * adds a `Retry-After` header. `POST /users/login` issues a rotating token.
 */

/** Observable state of the mock server, reset between tests. */
export interface MockState {
  hits: Record<string, number>;
  scripts: Map<string, string[]>;
  timeline: number[];
  authorizations: string[];
  bodies: string[];
  tokenRequests: number;
  tokenValue: string;
}

/** Handle returned by {@link startMockServer}. */
export interface MockServer {
  baseUrl: string;
  state: MockState;
  reset: () => void;
  stop: () => void;
}

function freshState(): MockState {
  return {
    hits: {},
    scripts: new Map(),
    timeline: [],
    authorizations: [],
    bodies: [],
    tokenRequests: 0,
    tokenValue: "token-1",
  };
}

function json(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function retryAfterHeaders(raw: string | null): Record<string, string> {
  if (raw === null) {
    return {};
  }
  if (raw === "date") {
    return { "Retry-After": new Date(Date.now() - 1000).toUTCString() };
  }
  return { "Retry-After": raw };
}

function hang(request: Request): Promise<Response> {
  return new Promise<Response>((resolve) => {
    const timer = setTimeout(() => resolve(new Response(null, { status: 504 })), 3000);
    request.signal.addEventListener("abort", () => {
      clearTimeout(timer);
      resolve(new Response(null, { status: 499 }));
    });
  });
}

function respond(step: string | undefined, url: URL): Response | "hang" {
  if (step === undefined || step === "200") {
    return json(200, { ok: true, path: url.pathname });
  }
  if (step === "hang") {
    return "hang";
  }
  if (step === "malformed") {
    return new Response('{"broken": ', { status: 200, headers: { "Content-Type": "application/json" } });
  }
  if (step === "empty") {
    return new Response(null, { status: 204 });
  }
  if (step === "emptyJson") {
    return new Response("", { status: 200, headers: { "Content-Type": "application/json" } });
  }
  if (step === "jsonText") {
    return new Response(JSON.stringify({ db: "ok" }), { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  if (step === "errorText") {
    return new Response("gateway exploded", { status: 502, headers: { "Content-Type": "text/plain" } });
  }
  if (step === "text") {
    return new Response("plain text body", { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  if (step === "binary") {
    return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "Content-Type": "image/png" } });
  }
  const status = Number(step);
  if (Number.isFinite(status)) {
    return json(status, { error: status }, retryAfterHeaders(url.searchParams.get("retryAfter")));
  }
  return json(200, { ok: true });
}

/** Starts the mock server on an ephemeral port. */
export function startMockServer(): MockServer {
  const state = freshState();
  const server: Server<unknown> = Bun.serve<unknown>({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const key = `${request.method} ${url.pathname}`;
      const hit = (state.hits[key] ?? 0) + 1;
      state.hits[key] = hit;
      state.timeline.push(Date.now());
      const auth = request.headers.get("authorization");
      if (auth !== null) {
        state.authorizations.push(auth);
      }
      if (request.method !== "GET" && request.method !== "DELETE") {
        state.bodies.push(await request.text());
      }
      const step = state.scripts.get(url.pathname)?.shift();
      if (url.pathname === "/users/login" && step === undefined) {
        state.tokenRequests += 1;
        await Bun.sleep(2);
        return json(200, { token: state.tokenValue });
      }
      const result = respond(step, url);
      if (result === "hang") {
        return hang(request);
      }
      return result;
    },
  });
  const port = server.port ?? 0;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    state,
    reset: () => {
      const fresh = freshState();
      state.hits = fresh.hits;
      state.scripts = fresh.scripts;
      state.timeline = fresh.timeline;
      state.authorizations = fresh.authorizations;
      state.bodies = fresh.bodies;
      state.tokenRequests = fresh.tokenRequests;
      state.tokenValue = fresh.tokenValue;
    },
    stop: () => {
      server.stop(true);
    },
  };
}
