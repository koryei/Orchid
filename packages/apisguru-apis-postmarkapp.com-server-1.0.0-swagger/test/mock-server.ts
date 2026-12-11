/**
 * Stateful chaos mock HTTP server used by the chaos and OAuth race suites.
 *
 * Every request is recorded and the handler can answer differently on every
 * call: 429 with `Retry-After`, 502/503/504 outages, slow (hanging) replies,
 * malformed JSON, empty 204 responses and so on.
 */
import { OrchidClient, type ClientOptions } from "../src/client";

/** One request observed by the mock server. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly headers: Headers;
  readonly body: string | null;
}

/** Scripted answer returned by a chaos handler. */
export interface ScriptedResponse {
  status?: number;
  body?: unknown;
  raw?: string;
  headers?: Record<string, string>;
  delayMs?: number;
}

/** Per-request behaviour of the mock server. */
export type ChaosHandler = (request: RecordedRequest, index: number) => ScriptedResponse | Promise<ScriptedResponse>;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** A local Bun HTTP server whose answer changes per request. */
export class ChaosServer {
  readonly requests: RecordedRequest[] = [];
  readonly baseUrl: string;
  private readonly server: ReturnType<typeof Bun.serve>;

  constructor(handler: ChaosHandler) {
    this.server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch: async (request) => {
        const url = new URL(request.url);
        const recorded: RecordedRequest = {
          method: request.method,
          path: url.pathname,
          search: url.search,
          headers: new Headers(request.headers),
          body: await request.text(),
        };
        this.requests.push(recorded);
        const scripted = await handler(recorded, this.requests.length - 1);
        if (scripted.delayMs !== undefined) {
          await wait(scripted.delayMs);
        }
        const headers = { "Content-Type": "application/json", ...scripted.headers };
        if (scripted.raw !== undefined) {
          return new Response(scripted.raw, { status: scripted.status ?? 200, headers });
        }
        const status = scripted.status ?? 200;
        if (status === 204) {
          return new Response(null, { status });
        }
        return new Response(JSON.stringify(scripted.body ?? {}), { status, headers });
      },
    });
    this.baseUrl = `http://127.0.0.1:${this.server.port}`;
  }

  /** Client wired to this server with fast backoff defaults. */
  client(options: Omit<ClientOptions, "baseUrl"> = {}): OrchidClient {
    return new OrchidClient({ baseUrl: this.baseUrl, baseDelayMs: 1, ...options });
  }

  /** Number of requests received so far. */
  get count(): number {
    return this.requests.length;
  }

  stop(): void {
    this.server.stop(true);
  }
}

/** Run `body` against a fresh chaos server and always shut it down. */
export async function withServer<T>(handler: ChaosHandler, body: (server: ChaosServer) => Promise<T>): Promise<T> {
  const server = new ChaosServer(handler);
  try {
    return await body(server);
  } finally {
    server.stop();
  }
}

/** Scripted answer helper. */
export function reply(status: number, body: unknown = {}, headers: Record<string, string> = {}): ScriptedResponse {
  return { status, body, headers };
}
