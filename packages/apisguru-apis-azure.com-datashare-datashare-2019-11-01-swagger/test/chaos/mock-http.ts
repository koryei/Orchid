/**
 * Stateful mock HTTP transports for the chaos suites.
 *
 * A reply script is consumed one entry per request, so the mock changes
 * behaviour between attempts exactly like a throttling or flapping server. A
 * `hang` reply stays pending until the SDK aborts it, which is how the timeout
 * and cancellation paths are exercised.
 */
import type { FetchLike } from "../../src/client";

/** One scripted HTTP reply. */
export interface MockReply {
  readonly status: number;
  readonly body?: unknown;
  readonly raw?: string;
  readonly headers?: Record<string, string>;
  readonly delayMs?: number;
  readonly hang?: boolean;
}

/** One request observed by the mock. */
export interface RecordedRequest {
  readonly method: string;
  readonly url: string;
  readonly body: string | undefined;
  readonly authorization: string | undefined;
  readonly index: number;
}

/** Mock transport plus everything it saw. */
export interface MockHttp {
  readonly fetch: FetchLike;
  readonly requests: RecordedRequest[];
}

/** Chooses the reply for an observed request. */
export type ReplyFn = (request: RecordedRequest) => MockReply;

function urlOf(input: string | URL | Request): string {
  if (typeof input === "string") {
    return input;
  }
  return input instanceof URL ? input.toString() : input.url;
}

function record(input: string | URL | Request, init: RequestInit | undefined, index: number): RecordedRequest {
  const headers = new Headers(init?.headers);
  return {
    method: init?.method ?? "GET",
    url: urlOf(input),
    body: typeof init?.body === "string" ? init.body : undefined,
    authorization: headers.get("Authorization") ?? undefined,
    index,
  };
}

function respond(reply: MockReply): Response {
  const text = reply.raw ?? (reply.body === undefined ? "" : JSON.stringify(reply.body));
  return new Response(text, {
    status: reply.status,
    headers: { "Content-Type": "application/json", ...(reply.headers ?? {}) },
  });
}

function hangUntilAborted(signal: AbortSignal | null | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    if (signal === null || signal === undefined) {
      return;
    }
    if (signal.aborted) {
      reject(new Error("aborted before send"));
      return;
    }
    signal.addEventListener("abort", () => reject(new Error("aborted by timeout")), { once: true });
  });
}

async function serve(reply: MockReply, init: RequestInit | undefined): Promise<Response> {
  if (reply.hang === true) {
    return hangUntilAborted(init?.signal);
  }
  if ((reply.delayMs ?? 0) > 0) {
    await new Promise((resolve) => setTimeout(resolve, reply.delayMs));
  }
  return respond(reply);
}

/** Mock transport replaying a fixed script, one reply per request. */
export function createMockHttp(script: readonly MockReply[]): MockHttp {
  const requests: RecordedRequest[] = [];
  const queue = [...script];
  const fetchFn: FetchLike = async (input, init) => {
    const request = record(input, init, requests.length);
    requests.push(request);
    const reply = queue.shift() ?? { status: 200, body: { value: [] } };
    return serve(reply, init);
  };
  return { fetch: fetchFn, requests };
}

/** Mock transport whose reply is computed from the request and its history. */
export function createHandlerHttp(handler: ReplyFn): MockHttp {
  const requests: RecordedRequest[] = [];
  const fetchFn: FetchLike = async (input, init) => {
    const request = record(input, init, requests.length);
    requests.push(request);
    return serve(handler(request), init);
  };
  return { fetch: fetchFn, requests };
}

/** Counts requests per URL path, for stateful per-resource behaviour. */
export function createCounter(): (key: string) => number {
  const counts = new Map<string, number>();
  return (key: string) => {
    const next = (counts.get(key) ?? 0) + 1;
    counts.set(key, next);
    return next;
  };
}
