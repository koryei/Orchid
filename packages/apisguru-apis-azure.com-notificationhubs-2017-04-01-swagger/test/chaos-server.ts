/**
 * Stateful chaos mock HTTP server for the NotificationHubs SDK.
 *
 * Every request shifts one scripted behaviour off a queue, so a single server
 * can play an outage, a rate-limit window or a hanging endpoint in order, and
 * then recover. A dedicated `/oauth/token` route issues incrementing bearer
 * tokens so OAuth refresh races can be observed end to end.
 */

/** One scripted HTTP behaviour. */
export type Behaviour =
  | {
      readonly kind: "json";
      readonly status: number;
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
  | { readonly kind: "hang"; readonly ms: number };

/** A request the mock service received. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly authorization: string | null;
  readonly apiVersion: string | null;
  readonly body: string | null;
}

/** Handle on the running chaos service. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
  /** Queue behaviours for the next requests (FIFO). */
  script(behaviours: readonly Behaviour[]): void;
  /** Behaviour used once the scripted queue is empty. */
  fallback(behaviour: Behaviour): void;
  /** Clear the queue, restore the default fallback and forget recorded traffic. */
  reset(): void;
  /** How many times the OAuth token route was hit. */
  tokenRequests(): number;
  /** How many bearer tokens were issued. */
  issuedTokens(): number;
  stop(): void;
}

const DEFAULT_FALLBACK: Behaviour = { kind: "json", status: 200, body: { value: [] } };

async function respond(behaviour: Behaviour): Promise<Response> {
  if (behaviour.kind === "json") {
    return new Response(JSON.stringify(behaviour.body), {
      status: behaviour.status,
      headers: { "Content-Type": "application/json", ...(behaviour.headers ?? {}) },
    });
  }
  if (behaviour.kind === "text") {
    return new Response(behaviour.body, { status: behaviour.status, headers: behaviour.headers });
  }
  if (behaviour.kind === "empty") {
    return new Response(null, { status: behaviour.status });
  }
  await Bun.sleep(behaviour.ms);
  return Response.json({ value: [] });
}

/** Start the chaos service on an ephemeral port. */
export function startChaosServer(tokenDelayMs = 15): ChaosServer {
  const queue: Behaviour[] = [];
  const requests: RecordedRequest[] = [];
  let fallbackBehaviour: Behaviour = DEFAULT_FALLBACK;
  let tokenRequests = 0;
  let issuedTokens = 0;

  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      if (url.pathname === "/oauth/token") {
        tokenRequests += 1;
        await Bun.sleep(tokenDelayMs);
        issuedTokens += 1;
        return Response.json({ access_token: `chaos-token-${issuedTokens}`, token_type: "Bearer" });
      }
      const body =
        request.method === "GET" || request.method === "DELETE" ? null : await request.text();
      requests.push({
        method: request.method,
        path: url.pathname,
        authorization: request.headers.get("Authorization"),
        apiVersion: url.searchParams.get("api-version"),
        body,
      });
      return respond(queue.shift() ?? fallbackBehaviour);
    },
  });

  return {
    baseUrl: `http://localhost:${server.port}`,
    requests,
    script: (behaviours) => {
      queue.push(...behaviours);
    },
    fallback: (behaviour) => {
      fallbackBehaviour = behaviour;
    },
    reset: () => {
      queue.length = 0;
      requests.length = 0;
      fallbackBehaviour = DEFAULT_FALLBACK;
    },
    tokenRequests: () => tokenRequests,
    issuedTokens: () => issuedTokens,
    stop: () => {
      server.stop(true);
    },
  };
}
