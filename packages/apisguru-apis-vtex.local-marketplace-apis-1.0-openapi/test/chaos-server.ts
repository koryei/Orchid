/**
 * Stateful mock of the VTEX Marketplace API plus an OAuth token endpoint.
 *
 * Every route has a script of responses that is consumed one entry per
 * request, so a test can describe a whole outage ("503, 503, then 200") and
 * assert on how many attempts the SDK really made. Routes are declared with
 * the same `{param}` templates as the SDK, so `/sellers/{sellerId}` matches
 * `/sellers/s1`. The server records every request, counts token refreshes and
 * can be told to fail, hang, delay or return malformed payloads.
 */
import { type FetchLike } from "../src/client";

/** One scripted answer of a mock route. */
export interface MockReply {
  /** HTTP status, default 200. */
  status?: number;
  /** JSON body, serialized when present. */
  body?: unknown;
  /** Raw body, used for malformed payloads; wins over `body`. */
  text?: string;
  /** Response headers, e.g. `Retry-After`. */
  headers?: Record<string, string>;
  /** Delay in milliseconds before answering. */
  delayMs?: number;
  /** Never answer; the request only ends through its abort signal. */
  hang?: boolean;
  /** Throw instead of answering, simulating a network failure. */
  networkError?: string;
}

/** One request as the mock saw it. */
export interface MockRequest {
  readonly method: string;
  readonly path: string;
  readonly url: URL;
  readonly headers: Headers;
  readonly body: string | undefined;
  readonly authorization: string | null;
}

interface Route {
  readonly key: string;
  readonly pattern: RegExp;
  replies: MockReply[];
  fallback: MockReply;
  hits: number;
}

const DEFAULT_REPLY: MockReply = { status: 200, body: {} };

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Canonical key of a route template, shared by scripting and lookups. */
function routeKey(method: string, path: string): string {
  return `${method.toUpperCase()} ${path}`;
}

/** `/a/{x}/b` becomes `^/a/[^/]+/b$`, so concrete ids match the template. */
function templatePattern(path: string): RegExp {
  const source = path
    .split(/(\{[^}]+\})/)
    .map((part) => (part.startsWith("{") && part.endsWith("}") ? "[^/]+" : escapeRegExp(part)))
    .join("");
  return new RegExp(`^${source}$`);
}

function toResponse(reply: MockReply): Response {
  const status = reply.status ?? 200;
  const headers = new Headers(reply.headers ?? {});
  let body: string | null = null;
  if (reply.text !== undefined) {
    body = reply.text;
  } else if (reply.body !== undefined) {
    body = JSON.stringify(reply.body);
    if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  }
  if (status === 204 || status === 304) {
    return new Response(null, { status, headers });
  }
  return new Response(body, { status, headers });
}

/** Stateful, scriptable in-process HTTP mock for the SDK. */
export class ChaosServer {
  readonly requests: MockRequest[] = [];
  readonly tokenRequests: MockRequest[] = [];
  private readonly routes: Route[] = [];
  private tokenReplies: MockReply[] = [];
  private tokenFallback: MockReply = {};
  private tokenHits = 0;
  private tokenSeq = 0;

  private route(method: string, path: string): Route {
    const key = routeKey(method, path);
    const found = this.routes.find((route) => route.key === key);
    if (found) return found;
    const created: Route = {
      key,
      pattern: templatePattern(path),
      replies: [],
      fallback: DEFAULT_REPLY,
      hits: 0,
    };
    this.routes.push(created);
    return created;
  }

  /** Script the answers of one route, in order. */
  on(method: string, path: string, ...replies: MockReply[]): this {
    this.route(method, path).replies.push(...replies);
    return this;
  }

  /** Answer used once a route's script is exhausted. */
  always(method: string, path: string, reply: MockReply): this {
    this.route(method, path).fallback = reply;
    return this;
  }

  /** Script the OAuth token endpoint answers, in order. */
  onToken(...replies: MockReply[]): this {
    this.tokenReplies.push(...replies);
    return this;
  }

  /** How many times the token endpoint was called. */
  get tokenCalls(): number {
    return this.tokenHits;
  }

  /** How many requests hit one route template. */
  hits(method: string, path: string): number {
    const key = routeKey(method, path);
    return this.routes.find((route) => route.key === key)?.hits ?? 0;
  }

  /** `METHOD path` of every recorded request, in order. */
  get paths(): string[] {
    return this.requests.map((request) => `${request.method} ${request.path}`);
  }

  /** Fetch implementation bound to this mock. */
  readonly fetch: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const request: MockRequest = {
      method: (init?.method ?? "GET").toUpperCase(),
      path: url.pathname,
      url,
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
      authorization: headers.get("Authorization"),
    };
    const signal = init?.signal ?? undefined;

    if (url.pathname.endsWith("/oauth2/token")) {
      this.tokenRequests.push(request);
      const reply = this.tokenReplies.shift() ?? this.tokenFallback;
      this.tokenHits += 1;
      this.tokenSeq += 1;
      if (reply.hang) {
        return new Promise<Response>((_resolve, reject) => {
          signal?.addEventListener("abort", () => reject(new Error("aborted")));
        });
      }
      if (reply.networkError) {
        throw new Error(reply.networkError);
      }
      if (reply.delayMs) {
        await new Promise((resolve) => setTimeout(resolve, reply.delayMs));
      }
      if (reply.text !== undefined) {
        return toResponse(reply);
      }
      const given = reply.body !== null && typeof reply.body === "object" ? (reply.body as Record<string, unknown>) : {};
      const body = "access_token" in given ? given : { access_token: `token-${this.tokenSeq}`, ...given };
      return toResponse({ ...reply, body });
    }

    this.requests.push(request);
    const route = this.routes.find(
      (candidate) => candidate.key.startsWith(`${request.method} `) && candidate.pattern.test(url.pathname)
    );
    if (!route) {
      return toResponse({ status: 404, body: { message: `no route for ${request.method} ${url.pathname}` } });
    }
    route.hits += 1;
    const reply = route.replies.shift() ?? route.fallback;
    if (reply.hang) {
      return new Promise<Response>((_resolve, reject) => {
        signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }
    if (reply.networkError) {
      throw new Error(reply.networkError);
    }
    if (reply.delayMs) {
      await new Promise((resolve) => setTimeout(resolve, reply.delayMs));
    }
    return toResponse(reply);
  };
}

/** A token source over {@link ChaosServer}'s OAuth endpoint. */
export function oauthTokenSource(server: ChaosServer, baseUrl: string): { getToken(): Promise<string> } {
  return {
    async getToken(): Promise<string> {
      const response = await server.fetch(`${baseUrl}/oauth2/token`, {
        method: "POST",
        body: JSON.stringify({ grant_type: "client_credentials" }),
      });
      if (!response.ok) {
        throw new Error(`token endpoint failed with HTTP ${response.status}`);
      }
      const text = await response.text();
      let payload: { access_token?: string } = {};
      try {
        payload = JSON.parse(text) as { access_token?: string };
      } catch {
        payload = {};
      }
      if (!payload.access_token) {
        throw new Error("token endpoint returned no access_token");
      }
      return payload.access_token;
    },
  };
}
