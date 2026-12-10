/**
 * Stateful in-process chaos mock HTTP server used by the chaos and red-team
 * suites. Replies are scripted per route (or globally), recorded calls are kept
 * in order, and arbitrary counters can be shared across concurrent requests.
 */
import type { FetchLike } from "../../src/client";

/** One request observed by the chaos server. */
export interface RecordedCall {
  readonly index: number;
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

/** A scripted reply. */
export type Reply =
  | {
      readonly kind: "json";
      readonly body: unknown;
      readonly status?: number;
      readonly headers?: Record<string, string>;
    }
  | {
      readonly kind: "text";
      readonly text: string;
      readonly status?: number;
      readonly headers?: Record<string, string>;
    }
  | { readonly kind: "network-error"; readonly message?: string }
  | { readonly kind: "hang" }
  | { readonly kind: "delay"; readonly ms: number; readonly then: Reply };

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

function abortable(signal: AbortSignal | null | undefined): Promise<never> {
  return new Promise<never>((_resolve, reject) => {
    if (signal === null || signal === undefined) {
      return;
    }
    if (signal.aborted) {
      reject(abortError());
      return;
    }
    signal.addEventListener("abort", () => reject(abortError()), { once: true });
  });
}

/** A JSON reply, `200` unless a status is given. */
export function jsonReply(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Reply {
  return { kind: "json", body, status, headers };
}

/** A plain text reply, `200` unless a status is given. */
export function textReply(text: string, status = 200, headers: Record<string, string> = {}): Reply {
  return { kind: "text", text, status, headers };
}

/** A transport failure (socket reset, DNS failure, ...). */
export function networkError(message = "socket hang up"): Reply {
  return { kind: "network-error", message };
}

/** A request that never settles unless its AbortSignal fires. */
export function hang(): Reply {
  return { kind: "hang" };
}

/** Delay a reply, useful for racing concurrent requests. */
export function delayed(ms: number, then: Reply): Reply {
  return { kind: "delay", ms, then };
}

/** Route key used for per-endpoint scripting: `"GET /api/v2/ada/feeds"`. */
export function routeKey(method: string, pathname: string): string {
  return `${method.toUpperCase()} ${pathname}`;
}

/** Stateful scripted mock server exposing a {@link FetchLike}. */
export class ChaosServer {
  readonly calls: RecordedCall[] = [];
  private fallbackReply: Reply;
  private readonly script: Reply[] = [];
  private readonly routes = new Map<string, Reply[]>();
  private readonly counters = new Map<string, number>();

  constructor(fallback: Reply = jsonReply([])) {
    this.fallbackReply = fallback;
  }

  /** Queue the next reply regardless of route. */
  reply(next: Reply): this {
    this.script.push(next);
    return this;
  }

  /** Queue the next reply for one route only. */
  replyFor(route: string, next: Reply): this {
    const queue = this.routes.get(route);
    if (queue === undefined) {
      this.routes.set(route, [next]);
    } else {
      queue.push(next);
    }
    return this;
  }

  /** Replace the reply used once every queue is empty. */
  fallbackTo(next: Reply): this {
    this.fallbackReply = next;
    return this;
  }

  /** Increment and read a shared state counter. */
  bump(key: string): number {
    const value = (this.counters.get(key) ?? 0) + 1;
    this.counters.set(key, value);
    return value;
  }

  /** Read a shared state counter. */
  count(key: string): number {
    return this.counters.get(key) ?? 0;
  }

  /** Number of requests received so far. */
  get callCount(): number {
    return this.calls.length;
  }

  /** Requests recorded for a method and pathname prefix. */
  callsMatching(method: string, pathPrefix: string): RecordedCall[] {
    return this.calls.filter(
      (call) => call.method === method.toUpperCase() && call.url.pathname.startsWith(pathPrefix)
    );
  }

  /** The {@link FetchLike} handed to the SDK client. */
  get fetch(): FetchLike {
    return async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const method = (init?.method ?? "GET").toUpperCase();
      this.calls.push({
        index: this.calls.length,
        url,
        method,
        headers: new Headers(init?.headers),
        body: typeof init?.body === "string" ? init.body : null,
      });
      const signal = init?.signal;
      if (signal?.aborted === true) {
        throw abortError();
      }
      return this.execute(this.next(routeKey(method, url.pathname)), signal);
    };
  }

  private next(route: string): Reply {
    const queue = this.routes.get(route);
    if (queue !== undefined) {
      const routed = queue.shift();
      if (routed !== undefined) {
        return routed;
      }
    }
    const queued = this.script.shift();
    return queued ?? this.fallbackReply;
  }

  private async execute(reply: Reply, signal: AbortSignal | null | undefined): Promise<Response> {
    if (reply.kind === "json") {
      return new Response(JSON.stringify(reply.body), {
        status: reply.status ?? 200,
        headers: { "Content-Type": "application/json", ...reply.headers },
      });
    }
    if (reply.kind === "text") {
      const status = reply.status ?? 200;
      const body = status === 204 || status === 205 || status === 304 ? null : reply.text;
      return new Response(body, { status, headers: reply.headers });
    }
    if (reply.kind === "network-error") {
      throw new Error(reply.message ?? "network error");
    }
    if (reply.kind === "delay") {
      await Promise.race([sleep(reply.ms), abortable(signal)]);
      return this.execute(reply.then, signal);
    }
    return abortable(signal);
  }
}
