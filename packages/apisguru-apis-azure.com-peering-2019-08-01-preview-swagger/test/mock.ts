import type { FetchLike } from "../src/client";

/** One request captured by the stateful mock transport. */
export interface RecordedCall {
  readonly index: number;
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

/** Scripted reply returned by a mock transport. */
export interface MockReply {
  readonly status?: number;
  readonly body?: unknown;
  readonly text?: string;
  readonly headers?: Record<string, string>;
  /** Never answer: the request settles only when its signal aborts. */
  readonly hang?: boolean;
  /** Reject the fetch promise with this message instead of answering. */
  readonly networkError?: string;
}

/** Behaviour script: called once per request, may inspect and mutate state. */
export type ReplyFactory = (call: RecordedCall) => MockReply;

/** Mock transport plus the calls it recorded. */
export interface MockTransport {
  readonly fetch: FetchLike;
  readonly calls: RecordedCall[];
}

/** Shortcut for a JSON reply. */
export function jsonReply(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): MockReply {
  return { status, body, headers };
}

/** Build a `Response` for a scripted reply. */
export function toResponse(reply: MockReply): Response {
  const status = reply.status ?? 200;
  const headers = new Headers(reply.headers ?? {});
  if (reply.text !== undefined) {
    if (!headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    return new Response(reply.text, { status, headers });
  }
  if (reply.body === undefined || status === 204 || status === 205) {
    return new Response(null, { status, headers });
  }
  headers.set("Content-Type", "application/json");
  return new Response(JSON.stringify(reply.body), { status, headers });
}

/**
 * Stateful mock HTTP transport.
 *
 * The script decides, per request, whether to rate limit, fail transiently,
 * hang, or answer normally, so a single mock can model a flapping service
 * whose behaviour changes between attempts.
 */
export function createMockTransport(script: ReplyFactory): MockTransport {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const call: RecordedCall = {
      index: calls.length + 1,
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(call);
    const reply = script(call);
    if (reply.networkError !== undefined) {
      throw new Error(reply.networkError);
    }
    if (reply.hang === true) {
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal === null || signal === undefined) {
          return;
        }
        if (signal.aborted) {
          reject(new DOMException("Aborted", "AbortError"));
          return;
        }
        signal.addEventListener(
          "abort",
          () => {
            reject(new DOMException("Aborted", "AbortError"));
          },
          { once: true }
        );
      });
    }
    return toResponse(reply);
  };
  return { fetch: fetchImpl, calls };
}

/** A mock that always answers the same reply. */
export function constantTransport(reply: MockReply): MockTransport {
  return createMockTransport(() => reply);
}

/** Pathname of a recorded call. */
export function pathOf(call: RecordedCall | undefined): string {
  return call?.url.pathname ?? "";
}

/** Query parameter of a recorded call. */
export function queryOf(call: RecordedCall | undefined, key: string): string | null {
  return call?.url.searchParams.get(key) ?? null;
}
