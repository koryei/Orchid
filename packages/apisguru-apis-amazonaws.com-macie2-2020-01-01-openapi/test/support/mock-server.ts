/**
 * Stateful chaos mock HTTP server for the Macie 2 SDK.
 *
 * A real `Bun.serve` instance whose behaviour is scheduled per request, so the
 * SDK is exercised against genuine sockets: rate limits with `Retry-After`,
 * transient 5xx outages, hangs for the timeout path, malformed JSON, empty 204
 * replies and an OAuth token endpoint with a refresh race.
 */

/** One recorded request seen by the mock. */
export interface MockRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly headers: Headers;
  readonly body: string;
  readonly at: number;
}

/** What the mock does with one request. */
export type Step =
  | { readonly kind: "json"; readonly status: number; readonly body: unknown; readonly headers?: Record<string, string> }
  | { readonly kind: "text"; readonly status: number; readonly body: string; readonly headers?: Record<string, string> }
  | { readonly kind: "empty"; readonly status: number }
  | { readonly kind: "hang"; readonly ms?: number }
  | { readonly kind: "throw" }
  | { readonly kind: "token"; readonly token: string; readonly expiresInMs: number; readonly delayMs?: number };

/** A running chaos mock server. */
export interface MockServer {
  readonly baseUrl: string;
  readonly requests: MockRequest[];
  /** Requests for a path, e.g. `/macie`. */
  hits(path: string): readonly MockRequest[];
  /** Remaining queued steps that were never consumed. */
  readonly pending: number;
  /** Queue more behaviour for the next requests. */
  push(...steps: readonly Step[]): void;
  /** Number of OAuth token requests served so far. */
  readonly tokenRequests: number;
  /** Tokens issued so far, in order. */
  readonly issuedTokens: readonly string[];
  stop(): void;
}

const HANG_MS = 400;

function respond(step: Step): Response | Promise<Response> {
  switch (step.kind) {
    case "json":
      return new Response(JSON.stringify(step.body), {
        status: step.status,
        headers: { "Content-Type": "application/json", ...step.headers },
      });
    case "text":
      return new Response(step.body, {
        status: step.status,
        headers: { "Content-Type": "application/json", ...step.headers },
      });
    case "empty":
      return new Response(null, { status: step.status });
    case "hang":
      return new Promise<Response>((resolve) => {
        setTimeout(() => resolve(new Response("{}", { status: 200 })), step.ms ?? HANG_MS);
      });
    case "throw":
      throw new Error("mock transport exploded");
    case "token":
      return new Promise<Response>((resolve) => {
        setTimeout(
          () =>
            resolve(
              new Response(
                JSON.stringify({ access_token: step.token, expires_in: step.expiresInMs / 1000 }),
                { status: 200, headers: { "Content-Type": "application/json" } }
              )
            ),
          step.delayMs ?? 0
        );
      });
  }
}

/** Start a chaos mock server on an ephemeral port. */
export function startMockServer(initial: readonly Step[] = []): MockServer {
  const queue: Step[] = [...initial];
  const requests: MockRequest[] = [];
  const issuedTokens: string[] = [];
  let tokenRequests = 0;

  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      requests.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        headers: new Headers(request.headers),
        body,
        at: Date.now(),
      });
      const isToken = url.pathname.includes("oauth2/token");
      const step = queue.shift();
      if (step && step.kind === "token") {
        tokenRequests += 1;
        issuedTokens.push(step.token);
        return respond(step);
      }
      if (step) {
        return respond(step);
      }
      if (isToken) {
        tokenRequests += 1;
        const token = `tok-${tokenRequests}`;
        issuedTokens.push(token);
        return new Response(JSON.stringify({ access_token: token, expires_in: 3600 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    hits: (path: string) => requests.filter((entry) => entry.path === path),
    get pending() {
      return queue.length;
    },
    push: (...steps: readonly Step[]) => {
      queue.push(...steps);
    },
    get tokenRequests() {
      return tokenRequests;
    },
    issuedTokens,
    stop: () => {
      server.stop(true);
    },
  };
}
