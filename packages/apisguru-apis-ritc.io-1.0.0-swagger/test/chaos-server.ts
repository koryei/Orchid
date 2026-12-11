/**
 * Stateful chaos mock HTTP server for the Ritc SDK test suite.
 *
 * Each path is scripted with a list of behaviours; the server replays them one
 * per request and repeats the last entry, so a test can model a rate-limited or
 * flapping upstream (429 -> 200, 502 -> 503 -> 504 -> 200, hang, ...) and assert
 * on exactly how many requests the SDK issued.
 */

/** One scripted response of a path. */
export type Behaviour =
  | {
      readonly kind: "json";
      readonly status: number;
      readonly body: unknown;
      readonly headers?: Readonly<Record<string, string>>;
    }
  | {
      readonly kind: "raw";
      readonly status: number;
      readonly text: string;
      readonly headers?: Readonly<Record<string, string>>;
    }
  | { readonly kind: "empty"; readonly status: number }
  | { readonly kind: "hang"; readonly ms: number }
  | { readonly kind: "auth"; readonly token: string; readonly body: unknown };

/** One request observed by the mock server. */
export interface RecordedRequest {
  readonly method: string;
  readonly pathname: string;
  readonly search: string;
  readonly authorization: string | null;
  readonly body: string | null;
  readonly at: number;
}

/** Handle on the running chaos server. */
export interface ChaosServer {
  readonly origin: string;
  readonly requests: readonly RecordedRequest[];
  script(pathname: string, behaviours: readonly Behaviour[]): void;
  hits(pathname: string): number;
  reset(): void;
  stop(): void;
}

interface Script {
  readonly behaviours: readonly Behaviour[];
  hits: number;
}

function jsonResponse(body: unknown, status: number, headers: Readonly<Record<string, string>> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

/** Start the chaos server on an OS-assigned port. */
export function startChaosServer(): ChaosServer {
  const scripts = new Map<string, Script>();
  const requests: RecordedRequest[] = [];
  const startedAt = Date.now();
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const method = request.method.toUpperCase();
      const body = method === "GET" || method === "HEAD" ? null : await request.text();
      requests.push({
        method,
        pathname: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
        body,
        at: Date.now() - startedAt,
      });
      const script = scripts.get(url.pathname);
      if (script === undefined) {
        return jsonResponse({ message: `unscripted path ${url.pathname}` }, 404);
      }
      const index = Math.min(script.hits, script.behaviours.length - 1);
      const behaviour = script.behaviours[index];
      script.hits += 1;
      if (behaviour === undefined) {
        return new Response(null, { status: 204 });
      }
      switch (behaviour.kind) {
        case "json":
          return jsonResponse(behaviour.body, behaviour.status, behaviour.headers);
        case "raw":
          return new Response(behaviour.text, {
            status: behaviour.status,
            headers: { "content-type": "application/json", ...(behaviour.headers ?? {}) },
          });
        case "empty":
          return new Response(null, { status: behaviour.status });
        case "hang":
          await new Promise((resolve) => setTimeout(resolve, behaviour.ms));
          return jsonResponse({ message: "late response" }, 200);
        case "auth":
          return request.headers.get("authorization") === behaviour.token
            ? jsonResponse(behaviour.body, 200)
            : jsonResponse({ message: "token expired" }, 401);
      }
    },
  });
  return {
    origin: `http://127.0.0.1:${server.port}`,
    requests,
    script: (pathname, behaviours) => {
      scripts.set(pathname, { behaviours, hits: 0 });
    },
    hits: (pathname) => scripts.get(pathname)?.hits ?? 0,
    reset: () => {
      scripts.clear();
      requests.length = 0;
    },
    stop: () => {
      server.stop(true);
    },
  };
}
