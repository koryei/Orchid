import type { FetchLike, TokenProvider } from "../src/client";

/** One request captured by {@link MockHttp}. */
export interface RecordedRequest {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
}

/** Produces the next response for a captured request. */
export type Responder = (request: RecordedRequest, call: number) => Response | Promise<Response>;

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Raw text response helper. */
export function textResponse(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

/** Body-less response helper (204/304 style). */
export function empty(status = 204): Response {
  return new Response(null, { status });
}

/**
 * Stateful mock HTTP transport: queued responders are consumed in order and a
 * fallback responder serves everything after the queue drains.
 */
export class MockHttp {
  readonly requests: RecordedRequest[] = [];
  private readonly queue: Responder[] = [];
  private fallback: Responder = () => json([]);

  readonly fetch: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const request: RecordedRequest = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    };
    this.requests.push(request);
    const next = this.queue.shift();
    const responder = next ?? this.fallback;
    return responder(request, this.requests.length);
  };

  /** Queue responders that are consumed one per request. */
  enqueue(...responders: Responder[]): this {
    this.queue.push(...responders);
    return this;
  }

  /** Serve every request that has no queued responder left. */
  always(responder: Responder): this {
    this.fallback = responder;
    return this;
  }

  /** Number of dispatched requests. */
  get count(): number {
    return this.requests.length;
  }

  /** Drop recorded requests and queued responders. */
  reset(): void {
    this.requests.length = 0;
    this.queue.length = 0;
  }
}

/** Fetch that never settles until its AbortSignal fires (simulates a stalled socket). */
export const hangingFetch: FetchLike = (_input, init) =>
  new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (!signal) {
      reject(new Error("hanging fetch requires an AbortSignal"));
      return;
    }
    if (signal.aborted) {
      reject(new Error("aborted"));
      return;
    }
    signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });

/** Response whose body stream errors midway (truncated chunk). */
export function truncated(firstChunk = '{"games":['): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(firstChunk));
      controller.error(new Error("truncated chunk"));
    },
  });
  return new Response(stream, { status: 200 });
}

/** OAuth-style token provider with observable refresh races. */
export class OAuthMock implements TokenProvider {
  readonly refreshCounts = new Map<string, number>();
  readonly getTokenCounts = new Map<string, number>();
  readonly issued: string[] = [];
  delayMs = 5;
  failNextRefresh = false;
  private readonly current = new Map<string, string>();
  private seq = 0;

  getToken(scope: string): string | undefined {
    this.bump(this.getTokenCounts, scope);
    return this.current.get(scope);
  }

  async refresh(scope: string): Promise<string> {
    this.bump(this.refreshCounts, scope);
    await new Promise<void>((resolve) => {
      setTimeout(resolve, this.delayMs);
    });
    if (this.failNextRefresh) {
      this.failNextRefresh = false;
      throw new Error("refresh rejected");
    }
    this.seq += 1;
    const token = `access-${scope}-${this.seq}`;
    this.current.set(scope, token);
    this.issued.push(token);
    return token;
  }

  /** Is `token` the currently valid access token for `scope`? */
  isCurrent(scope: string, token: string): boolean {
    return this.current.get(scope) === token;
  }

  /** Total refreshes across every scope. */
  totalRefreshes(): number {
    let total = 0;
    for (const count of this.refreshCounts.values()) {
      total += count;
    }
    return total;
  }

  /** Revoke every token so the next request must refresh. */
  revoke(): void {
    this.current.clear();
  }

  private bump(target: Map<string, number>, scope: string): void {
    target.set(scope, (target.get(scope) ?? 0) + 1);
  }
}

/** Responder that enforces a bearer token, returning 401 while it is stale. */
export function requireBearer(oauth: OAuthMock, scope: string, payload: unknown): Responder {
  return (request) => {
    const header = request.headers.get("Authorization") ?? "";
    const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
    if (token.length > 0 && oauth.isCurrent(scope, token)) {
      return json(payload);
    }
    return json({ error: "invalid_token" }, 401, { "WWW-Authenticate": "Bearer" });
  };
}

/** Resolve after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}
