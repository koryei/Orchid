import { afterEach } from "bun:test";

/** One request observed by the stateful mock server. */
export interface Recorded {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly auth: string | null;
  readonly apiKey: string | null;
  readonly body: string | null;
}

/** A handler that decides the reply from the request count and the request itself. */
export type ChaosHandler = (call: number, recorded: Recorded) => Response | Promise<Response>;

/** Handle on a running mock server plus everything it served. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly calls: Recorded[];
  stop(): void;
}

const servers: ChaosServer[] = [];

/**
 * Start a real HTTP mock whose behaviour can change on every request, so the
 * SDK is exercised over an actual socket instead of a stubbed function.
 */
export function chaos(handler: ChaosHandler): ChaosServer {
  const calls: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const hasBody = request.method !== "GET" && request.method !== "DELETE";
      const body = hasBody ? await request.text() : null;
      const recorded: Recorded = {
        method: request.method,
        path: url.pathname,
        query: url.search,
        auth: request.headers.get("authorization"),
        apiKey: request.headers.get("api-key"),
        body,
      };
      calls.push(recorded);
      return handler(calls.length, recorded);
    },
  });
  const entry: ChaosServer = {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    stop: (): void => {
      server.stop(true);
    },
  };
  servers.push(entry);
  return entry;
}

/** Stop every mock server started by a test in this file. */
export function stopChaosServers(): void {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
}

afterEach(stopChaosServers);

/** A JSON reply with optional extra headers. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A bodyless reply such as 204 No Content. */
export function empty(status = 204): Response {
  return new Response(null, { status });
}

/** A reply whose body is not valid JSON. */
export function malformed(status = 200): Response {
  return new Response('{"value": [1,', {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** A reply that arrives only after `ms`, used to trigger per-attempt timeouts. */
export function hang(ms: number): Promise<Response> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(json({ late: true })), ms);
  });
}

/** Wait for `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
