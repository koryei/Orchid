import type { FetchLike } from "../src/client";

/** One scripted reply from the stateful mock server. */
export interface Reply {
  readonly status?: number;
  readonly body?: string | null;
  readonly headers?: Record<string, string>;
  /** Never answer until the request signal aborts. */
  readonly hang?: boolean;
  /** Build a bespoke Response (truncated stream and alike). */
  readonly response?: () => Response;
}

/** A request observed by the mock server. */
export interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

/** Mock server plus the requests it received. */
export interface Scripted {
  readonly fetch: FetchLike;
  readonly calls: Recorded[];
}

/** JSON reply helper. */
export function jsonReply(body: unknown, status = 200, headers: Record<string, string> = {}): Reply {
  return { status, body: JSON.stringify(body), headers: { "Content-Type": "application/json", ...headers } };
}

/** Empty reply helper (204 / 202 with no payload). */
export function emptyReply(status: number, headers: Record<string, string> = {}): Reply {
  return { status, body: null, headers };
}

/**
 * Stateful mock: the n-th request receives the n-th reply, and the last reply
 * repeats once the script is exhausted, so behaviour changes per request.
 */
export function scriptedFetch(script: readonly Reply[]): Scripted {
  const calls: Recorded[] = [];
  const fallback: Reply = { status: 200, body: "{}", headers: { "Content-Type": "application/json" } };
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    const reply = script[Math.min(calls.length - 1, script.length - 1)] ?? fallback;
    if (reply.response) {
      return reply.response();
    }
    if (reply.hang) {
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) {
          reject(new Error("mock hang without signal"));
          return;
        }
        if (signal.aborted) {
          reject(new Error("aborted"));
          return;
        }
        signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    }
    const payload = reply.body ?? null;
    return new Response(payload, { status: reply.status ?? 200, headers: reply.headers });
  };
  return { fetch: fetchImpl, calls };
}

/** A Response whose body stream errors halfway through, like a dropped connection. */
export function truncatedResponse(): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode('{"value":[{"id":"/subscriptions/'));
      controller.error(new Error("connection reset by peer"));
    },
  });
  return new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } });
}

/** Wait for a number of milliseconds. */
export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
