/** Scriptable local Bun HTTP server used by the chaos and OAuth test suites. */

/** One scripted response the server will serve for the next request. */
export type Step =
  | { readonly kind: "ok"; readonly body?: unknown }
  | { readonly kind: "empty" }
  | { readonly kind: "malformed"; readonly status?: number }
  | { readonly kind: "hang" }
  | {
      readonly kind: "status";
      readonly status: number;
      readonly retryAfter?: string;
      readonly body?: unknown;
    };

/** One recorded inbound request. */
export interface Hit {
  readonly method: string;
  readonly pathname: string;
  readonly search: string;
  readonly authorization: string | null;
}

/** Handle over the scriptable server. */
export interface MockServer {
  readonly baseUrl: string;
  readonly hits: Hit[];
  setScript(steps: readonly Step[]): void;
  reset(): void;
  stop(): void;
}

const jsonResponse = (body: unknown, status: number, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

/** Start a server whose behaviour changes request by request. */
export function startMockServer(): MockServer {
  const hits: Hit[] = [];
  let script: Step[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: (request) => {
      const url = new URL(request.url);
      hits.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
      });
      const step: Step = script.shift() ?? { kind: "ok" };
      switch (step.kind) {
        case "hang":
          return new Promise<Response>(() => {
            // Never resolves: the client must abort on its own timeout.
          });
        case "empty":
          return new Response(null, { status: 204 });
        case "malformed":
          return new Response("{not-json", { status: step.status ?? 200 });
        case "status": {
          const headers: Record<string, string> = {};
          if (step.retryAfter !== undefined) {
            headers["Retry-After"] = step.retryAfter;
          }
          return jsonResponse(step.body ?? { code: `HTTP_${step.status}` }, step.status, headers);
        }
        case "ok":
          return jsonResponse(step.body ?? { value: [] }, 200);
      }
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    hits,
    setScript: (steps: readonly Step[]): void => {
      script = [...steps];
    },
    reset: (): void => {
      script = [];
      hits.length = 0;
    },
    stop: (): void => {
      server.stop(true);
    },
  };
}
