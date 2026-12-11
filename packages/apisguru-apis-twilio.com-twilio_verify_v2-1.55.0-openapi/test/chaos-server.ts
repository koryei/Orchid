import type { Server } from "bun";

/**
 * Stateful chaos mock HTTP server.
 *
 * Behaviour is scripted per request: each rule is consumed in order and the
 * last rule repeats forever, so a test can describe an exact outage narrative
 * (429 with `Retry-After`, then 503, then a hang, then a 200) and assert on the
 * request log afterwards. The server also models an OAuth-ish token endpoint
 * with a configurable latency so concurrent refresh races are reproducible.
 */

/** One scripted response. */
export interface ChaosRule {
  /** HTTP status to answer with. */
  status: number;
  /** Response body; an object is JSON-encoded, a string is sent verbatim. */
  body?: unknown;
  /** Extra response headers (for example `Retry-After`). */
  headers?: Record<string, string>;
  /** Milliseconds to wait before answering (a hang for timeout tests). */
  delayMs?: number;
  /** Never answer at all, leaving the request pending until aborted. */
  hang?: boolean;
}

/** A recorded inbound request. */
export interface ChaosRequest {
  readonly method: string;
  readonly path: string;
  readonly query: Record<string, string>;
  readonly headers: Headers;
  readonly body: string;
}

/** Running mock server with a mutable script. */
export interface ChaosMock {
  readonly url: string;
  readonly requests: ChaosRequest[];
  /** Replace the script; the cursor restarts at the first rule. */
  script(rules: readonly ChaosRule[]): void;
  /** Requests received so far, as `METHOD /path` strings. */
  trail(): string[];
  /** Number of requests received so far. */
  count(): number;
  /** Delay applied to the token endpoint, in milliseconds. */
  tokenDelay(ms: number): void;
  /** Number of token-endpoint requests served. */
  tokenHits(): number;
  /** Increment the token generation and return the new token. */
  issueToken(): string;
  /** Stop the server. */
  stop(): void;
}

type ChaosServer = Server<undefined>;

function encode(rule: ChaosRule): { payload: string | null; headers: Headers } {
  const headers = new Headers({ "Content-Type": "application/json" });
  for (const [key, value] of Object.entries(rule.headers ?? {})) {
    headers.set(key, value);
  }
  if (rule.body === undefined) {
    return { payload: null, headers };
  }
  if (typeof rule.body === "string") {
    return { payload: rule.body, headers };
  }
  return { payload: JSON.stringify(rule.body), headers };
}

/** Start a chaos mock on an ephemeral port. */
export function startChaosMock(): ChaosMock {
  const requests: ChaosRequest[] = [];
  let rules: ChaosRule[] = [{ status: 200, body: { ok: true } }];
  let cursor = 0;
  let tokenDelayMs = 0;
  let tokenGeneration = 0;
  let tokenRequests = 0;

  const server: ChaosServer = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      const query: Record<string, string> = {};
      url.searchParams.forEach((value, key) => {
        query[key] = value;
      });
      requests.push({
        method: request.method,
        path: url.pathname,
        query,
        headers: new Headers(request.headers),
        body,
      });

      if (url.pathname === "/oauth/token") {
        tokenRequests += 1;
        if (tokenDelayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, tokenDelayMs));
        }
        tokenGeneration += 1;
        return Response.json({ access_token: `tok-${tokenGeneration}`, expires_in: 60 });
      }

      const rule = rules[Math.min(cursor, rules.length - 1)] ?? { status: 200, body: { ok: true } };
      cursor += 1;
      if (rule.hang) {
        return new Promise<Response>(() => {
          // Intentionally never settles: the client must abort.
        });
      }
      if (rule.delayMs !== undefined && rule.delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, rule.delayMs));
      }
      const { payload, headers } = encode(rule);
      return new Response(payload, { status: rule.status, headers });
    },
  });

  return {
    url: `http://127.0.0.1:${server.port}`,
    requests,
    script: (next) => {
      rules = next.length > 0 ? [...next] : [{ status: 200, body: { ok: true } }];
      cursor = 0;
    },
    trail: () => requests.map((entry) => `${entry.method} ${entry.path}`),
    count: () => requests.length,
    tokenDelay: (ms) => {
      tokenDelayMs = ms;
    },
    tokenHits: () => tokenRequests,
    issueToken: () => {
      tokenGeneration += 1;
      return `tok-${tokenGeneration}`;
    },
    stop: () => {
      server.stop(true);
    },
  };
}
