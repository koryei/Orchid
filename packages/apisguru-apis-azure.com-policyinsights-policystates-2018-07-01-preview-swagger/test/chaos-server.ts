/**
 * Stateful local chaos mock HTTP server used by the chaos test suites.
 *
 * Every request pops the next scripted response, so the behaviour of the
 * server changes per request: 429 with Retry-After, 502/503/504 outages,
 * hanging responses for timeout tests, malformed JSON and empty 204 replies.
 */

/** One scripted reply. `hang` keeps the request pending until it is aborted. */
export interface ScriptedResponse {
  status: number;
  body?: string;
  headers?: Record<string, string>;
  hang?: boolean;
}

/** A request the mock server received. */
export interface RecordedRequest {
  method: string;
  pathname: string;
  search: string;
  headers: Headers;
}

/** Handle on one isolated mock server instance. */
export interface Chaos {
  readonly baseUrl: string;
  script(...responses: ScriptedResponse[]): void;
  reset(): void;
  requests(): readonly RecordedRequest[];
  requestAt(index: number): RecordedRequest;
  requestCount(): number;
  stop(): void;
}

/** JSON scripted reply. */
export function jsonScript(value: unknown, status = 200, headers: Record<string, string> = {}): ScriptedResponse {
  return {
    status,
    body: JSON.stringify(value),
    headers: { "Content-Type": "application/json", ...headers },
  };
}

/** Text scripted reply. */
export function textScript(body: string, status = 200, headers: Record<string, string> = {}): ScriptedResponse {
  return { status, body, headers };
}

/** Scripted reply without a body (204 and friends). */
export function emptyScript(status: number, headers: Record<string, string> = {}): ScriptedResponse {
  return { status, headers };
}

/** A reply that never resolves, used to exercise AbortController timeouts. */
export function hangScript(): ScriptedResponse {
  return { status: 200, hang: true };
}

/** Start a fresh mock server on an ephemeral port. */
export function createChaos(): Chaos {
  let queue: ScriptedResponse[] = [];
  let recorded: RecordedRequest[] = [];

  const server = Bun.serve({
    port: 0,
    fetch(request: Request): Response | Promise<Response> {
      const url = new URL(request.url);
      recorded.push({ method: request.method, pathname: url.pathname, search: url.search, headers: request.headers });
      const next = queue.shift();
      if (!next) {
        return Response.json({ value: [] });
      }
      if (next.hang) {
        return new Promise<Response>(() => {});
      }
      return new Response(next.body ?? null, { status: next.status, headers: new Headers(next.headers ?? {}) });
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    script: (...responses: ScriptedResponse[]): void => {
      queue.push(...responses);
    },
    reset: (): void => {
      queue = [];
      recorded = [];
    },
    requests: (): readonly RecordedRequest[] => recorded,
    requestAt: (index: number): RecordedRequest => {
      const entry = recorded[index];
      if (!entry) {
        throw new Error(`no request recorded at index ${index}`);
      }
      return entry;
    },
    requestCount: (): number => recorded.length,
    stop: (): void => {
      server.stop(true);
    },
  };
}
