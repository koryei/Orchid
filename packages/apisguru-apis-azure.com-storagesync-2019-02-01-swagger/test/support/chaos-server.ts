/**
 * Stateful chaos mock HTTP server.
 *
 * Routes are scripted per path prefix and consumed request by request, so the
 * server behaviour genuinely changes over time (a 429 with `Retry-After` on the
 * first call, a 503 on the second, a success afterwards). The last scripted
 * behaviour of a route repeats forever, which makes persistent-outage cases
 * trivial to express. The server also keeps a token allow-list so OAuth refresh
 * races can be exercised against real 401 responses.
 */

/** One scripted server behaviour. */
export type Behaviour =
  | {
      readonly kind: "json";
      readonly status?: number;
      readonly body: unknown;
      readonly headers?: Record<string, string>;
    }
  | {
      readonly kind: "text";
      readonly status: number;
      readonly body: string;
      readonly headers?: Record<string, string>;
    }
  | { readonly kind: "empty"; readonly status: number }
  | { readonly kind: "malformed"; readonly status?: number }
  | { readonly kind: "truncated"; readonly status?: number }
  | { readonly kind: "hang"; readonly ms: number }
  | { readonly kind: "authGate" };

/** One recorded inbound request. */
export interface Hit {
  readonly method: string;
  readonly path: string;
  readonly authorization: string | null;
  readonly apiVersion: string | null;
  readonly at: number;
}

/** Running chaos server handle. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly hits: readonly Hit[];
  /** Script the behaviours for every path containing `prefix`. */
  route(prefix: string, behaviours: readonly Behaviour[]): void;
  /** Make the auth gate accept `token`. */
  accept(token: string): void;
  /** Make the auth gate reject `token`. */
  reject(token: string): void;
  /** Drop routes, tokens and recorded hits. */
  reset(): void;
  stop(): void;
}

const JSON_HEADERS = { "content-type": "application/json" } as const;

/** Start a chaos server on an ephemeral port. */
export function startChaosServer(): ChaosServer {
  const routes = new Map<string, Behaviour[]>();
  const accepted = new Set<string>();
  const hits: Hit[] = [];
  const encoder = new TextEncoder();

  function nextBehaviour(pathname: string): Behaviour {
    for (const [prefix, queue] of routes) {
      if (pathname.includes(prefix) && queue.length > 0) {
        return queue.length > 1 ? (queue.shift() as Behaviour) : (queue[0] as Behaviour);
      }
    }
    return { kind: "json", body: { value: [] } };
  }

  async function respond(req: Request, behaviour: Behaviour): Promise<Response> {
    switch (behaviour.kind) {
      case "json":
        return new Response(JSON.stringify(behaviour.body), {
          status: behaviour.status ?? 200,
          headers: { ...JSON_HEADERS, ...behaviour.headers },
        });
      case "text":
        return new Response(behaviour.body, {
          status: behaviour.status,
          headers: behaviour.headers,
        });
      case "empty":
        return new Response(null, { status: behaviour.status });
      case "malformed":
        return new Response('{"value": [1,', {
          status: behaviour.status ?? 200,
          headers: JSON_HEADERS,
        });
      case "truncated": {
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(encoder.encode('{"value": [1,'));
            controller.error(new Error("upstream stream truncated"));
          },
        });
        return new Response(stream, {
          status: behaviour.status ?? 200,
          headers: JSON_HEADERS,
        });
      }
      case "hang":
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, behaviour.ms);
          req.signal.addEventListener(
            "abort",
            () => {
              clearTimeout(timer);
              resolve();
            },
            { once: true }
          );
        });
        return new Response(null, { status: 204 });
      case "authGate": {
        const header = req.headers.get("authorization") ?? "";
        const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
        if (token.length > 0 && accepted.has(token)) {
          return new Response(JSON.stringify({ value: [] }), { status: 200, headers: JSON_HEADERS });
        }
        return new Response(JSON.stringify({ error: { code: "Unauthorized" } }), {
          status: 401,
          headers: JSON_HEADERS,
        });
      }
      default:
        return new Response(null, { status: 204 });
    }
  }

  const server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      const url = new URL(req.url);
      hits.push({
        method: req.method,
        path: url.pathname,
        authorization: req.headers.get("authorization"),
        apiVersion: url.searchParams.get("api-version"),
        at: Date.now(),
      });
      return respond(req, nextBehaviour(url.pathname));
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    get hits(): readonly Hit[] {
      return hits;
    },
    route(prefix, behaviours) {
      routes.set(prefix, [...behaviours]);
    },
    accept(token) {
      accepted.add(token);
    },
    reject(token) {
      accepted.delete(token);
    },
    reset() {
      routes.clear();
      accepted.clear();
      hits.length = 0;
    },
    stop() {
      server.stop(true);
    },
  };
}
