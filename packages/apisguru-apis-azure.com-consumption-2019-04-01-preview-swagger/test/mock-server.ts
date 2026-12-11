/**
 * Stateful chaos mock HTTP server used by the chaos suites.
 * Behaviour changes per request: queued scenarios (429/502/503/504, hangs,
 * malformed JSON, empty 204) plus an in-memory resource store for stateful
 * sequences such as PUT -> GET -> DELETE -> 404.
 */

export interface Scenario {
  status: number;
  body?: string;
  headers?: Record<string, string>;
  delayMs?: number;
}

export interface MockState {
  queue: Scenario[];
  hits: number;
  lastAuthorization: string;
  lastMethod: string;
  lastPath: string;
  lastSearch: string;
  bodies: string[];
  store: Map<string, string>;
  stateful: boolean;
}

export interface MockServer {
  readonly baseUrl: string;
  stop(): void;
}

const JSON_HEADERS: Record<string, string> = { "content-type": "application/json" };

export function createMockState(): MockState {
  return {
    queue: [],
    hits: 0,
    lastAuthorization: "",
    lastMethod: "",
    lastPath: "",
    lastSearch: "",
    bodies: [],
    store: new Map<string, string>(),
    stateful: false,
  };
}

export function resetMockState(state: MockState): void {
  state.queue = [];
  state.hits = 0;
  state.lastAuthorization = "";
  state.lastMethod = "";
  state.lastPath = "";
  state.lastSearch = "";
  state.bodies = [];
  state.store.clear();
  state.stateful = false;
}

export function jsonScenario(body: unknown, status = 200, headers: Record<string, string> = {}): Scenario {
  return { status, body: JSON.stringify(body), headers: { ...JSON_HEADERS, ...headers } };
}

export function rawScenario(body: string, status = 200): Scenario {
  return { status, body, headers: JSON_HEADERS };
}

export function emptyScenario(status: number): Scenario {
  return { status };
}

function notFound(): Response {
  return new Response(JSON.stringify({ error: { code: "NotFound", message: "resource not found" } }), {
    status: 404,
    headers: JSON_HEADERS,
  });
}

function handleStateful(state: MockState, method: string, pathname: string, body: string): Response {
  if (method === "PUT") {
    state.store.set(pathname, body);
    return new Response(body, { status: 201, headers: JSON_HEADERS });
  }
  if (method === "DELETE") {
    if (!state.store.delete(pathname)) return notFound();
    return new Response(null, { status: 204 });
  }
  const existing = state.store.get(pathname);
  if (existing !== undefined) {
    return new Response(existing, { status: 200, headers: JSON_HEADERS });
  }
  const prefix = `${pathname}/`;
  const values: unknown[] = [];
  for (const [key, value] of state.store.entries()) {
    if (key.startsWith(prefix)) values.push(JSON.parse(value) as unknown);
  }
  if (values.length > 0) {
    return new Response(JSON.stringify({ value: values }), { status: 200, headers: JSON_HEADERS });
  }
  return notFound();
}

export function startMockServer(state: MockState): MockServer {
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      state.hits += 1;
      const url = new URL(request.url);
      state.lastAuthorization = request.headers.get("authorization") ?? "";
      state.lastMethod = request.method;
      state.lastPath = url.pathname;
      state.lastSearch = url.search;
      const raw = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      if (raw.length > 0) state.bodies.push(raw);
      if (state.stateful) return handleStateful(state, request.method, url.pathname, raw);
      const scenario = state.queue.shift();
      if (!scenario) return new Response(JSON.stringify({ value: [] }), { status: 200, headers: JSON_HEADERS });
      if (scenario.delayMs && scenario.delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, scenario.delayMs));
      }
      return new Response(scenario.body ?? null, {
        status: scenario.status,
        headers: scenario.headers ?? {},
      });
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    stop: () => {
      server.stop(true);
    },
  };
}
