/**
 * Stateful scripted HTTP mock backed by a real `Bun.serve` listener.
 *
 * Every request consumes the next scripted behaviour, so a test can describe a
 * whole conversation up front (`429` with `Retry-After`, then `503`, then a
 * success) and assert exactly how many attempts the client made. When the
 * script runs dry the mock answers `200 {"value": []}`.
 */
import type { FetchLike } from "../../src/client";

/** One scripted response. */
export type Behaviour =
  | {
      readonly kind: "json";
      readonly status: number;
      readonly body: unknown;
      readonly headers?: Readonly<Record<string, string>>;
    }
  | {
      readonly kind: "text";
      readonly status: number;
      readonly body: string;
      readonly headers?: Readonly<Record<string, string>>;
    }
  | {
      readonly kind: "empty";
      readonly status: number;
      readonly headers?: Readonly<Record<string, string>>;
    }
  | { readonly kind: "hang" };

/** One recorded inbound request. */
export interface Hit {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly authorization: string | null;
  readonly body: string | null;
}

/** Handle over the running mock listener and its script. */
export interface ScriptedMock {
  readonly baseUrl: string;
  readonly fetch: FetchLike;
  readonly hits: Hit[];
  script(...behaviours: readonly Behaviour[]): void;
  reset(): void;
  stop(): void;
}

/** Convenience constructors for the scripted behaviours. */
export const behave = {
  json(status: number, body: unknown, headers?: Record<string, string>): Behaviour {
    return { kind: "json", status, body, headers };
  },
  text(status: number, body: string, headers?: Record<string, string>): Behaviour {
    return { kind: "text", status, body, headers };
  },
  empty(status: number, headers?: Record<string, string>): Behaviour {
    return { kind: "empty", status, headers };
  },
  hang(): Behaviour {
    return { kind: "hang" };
  },
};

function toResponse(behaviour: Behaviour): Response | Promise<Response> {
  if (behaviour.kind === "hang") {
    return new Promise<Response>(() => {
      /* never settles: the client must abort */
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

function listen(handler: (request: Request) => Response | Promise<Response>): ReturnType<typeof Bun.serve> {
  try {
    return Bun.serve({ port: 0, fetch: handler });
  } catch {
    /* port 0 unsupported: fall through to a deterministic scan */
  }
  let lastError: unknown;
  for (let port = 34_100; port < 34_200; port += 1) {
    try {
      return Bun.serve({ port, fetch: handler });
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Could not bind a mock server port");
}

/** Start a stateful mock listener on a free local port. */
export function startMock(): ScriptedMock {
  const queue: Behaviour[] = [];
  const hits: Hit[] = [];
  let cursor = 0;

  const server = listen(async (request) => {
    const url = new URL(request.url);
    const body = request.method === "GET" || request.method === "HEAD" ? null : await request.text();
    hits.push({
      method: request.method,
      path: url.pathname,
      query: url.search,
      authorization: request.headers.get("authorization"),
      body,
    });
    const behaviour = queue[cursor] ?? behave.json(200, { value: [] });
    cursor += 1;
    return toResponse(behaviour);
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    fetch: (input, init) => globalThis.fetch(input, init),
    hits,
    script(...behaviours: readonly Behaviour[]): void {
      queue.push(...behaviours);
    },
    reset(): void {
      queue.length = 0;
      hits.length = 0;
      cursor = 0;
    },
    stop(): void {
      server.stop(true);
    },
  };
}
