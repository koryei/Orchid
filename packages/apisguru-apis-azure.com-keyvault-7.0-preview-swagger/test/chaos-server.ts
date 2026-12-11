/**
 * Stateful chaos mock HTTP server for SDK/MCP resilience tests.
 *
 * Every request can return a different behaviour (429 + Retry-After, 502/503/504
 * outages, a slow "hang" for timeout tests, malformed JSON, an empty 204 ...),
 * and every request is recorded so tests can assert retry counts, headers and
 * bodies across attempts.
 */

/** One scripted HTTP behaviour. */
export interface ChaosStep {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  /** Delay before responding, in milliseconds. */
  readonly delayMs?: number;
}

/** A request observed by the chaos server. */
export interface RecordedRequest {
  readonly method: string;
  readonly pathname: string;
  readonly search: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** A running chaos server. */
export interface ChaosServer {
  readonly url: string;
  readonly requests: RecordedRequest[];
  stop(): Promise<void>;
}

/** Script: a fixed list of steps (last one repeats) or a per-request function. */
export type ChaosScript =
  | readonly ChaosStep[]
  | ((index: number, request: RecordedRequest) => ChaosStep | Promise<ChaosStep>);

const DEFAULT_HEADERS: Record<string, string> = { "Content-Type": "application/json" };

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Start a local Bun HTTP server that replays the scripted chaos behaviour. */
export function startChaosServer(script: ChaosScript): ChaosServer {
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const recorded: RecordedRequest = {
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        headers: request.headers,
        body: request.method === "GET" || request.method === "DELETE" ? undefined : await request.text(),
      };
      requests.push(recorded);
      const index = requests.length - 1;
      const step =
        typeof script === "function" ? await script(index, recorded) : (script[Math.min(index, script.length - 1)] ?? {});
      if (step.delayMs && step.delayMs > 0) {
        await wait(step.delayMs);
      }
      const status = step.status ?? 200;
      const headers = { ...DEFAULT_HEADERS, ...(step.headers ?? {}) };
      if (status === 204 || step.body === undefined) {
        return new Response(status === 204 ? null : "", { status, headers });
      }
      return new Response(step.body, { status, headers });
    },
  });
  return {
    url: server.url.toString().replace(/\/$/, ""),
    requests,
    stop: async () => {
      await server.stop(true);
    },
  };
}

/** Run `fn` against a fresh chaos server and always shut the server down. */
export async function withChaosServer(script: ChaosScript, fn: (server: ChaosServer) => Promise<void>): Promise<void> {
  const server = startChaosServer(script);
  try {
    await fn(server);
  } finally {
    await server.stop();
  }
}

/** Convenience: an error envelope body. */
export function errorBody(message: string): string {
  return JSON.stringify({ error: { code: "Chaos", message } });
}

/** Convenience: a successful list envelope body. */
export function listBody(...ids: string[]): string {
  return JSON.stringify({ value: ids.map((id) => ({ id })) });
}
