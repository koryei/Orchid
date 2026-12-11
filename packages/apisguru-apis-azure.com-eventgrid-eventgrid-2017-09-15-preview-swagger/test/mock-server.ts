/**
 * Stateful in-process HTTP mock used by the chaos suites.
 *
 * The SDK refuses loopback hosts on purpose (SSRF guard), so chaos is injected
 * through the `FetchLike` seam instead of a socket: every recorded request
 * carries the real URL, method, headers, body and abort signal, and the reply
 * handler may change its behaviour per call.
 */
import type { FetchLike } from "../src/client";

/** One request observed by the mock. */
export interface RecordedRequest {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
  readonly signal: AbortSignal | undefined;
}

/** Reply produced for a request, possibly after awaiting the abort signal. */
export type MockReply = Response | Promise<Response>;
/** Per-call behaviour of the mock. */
export type MockHandler = (request: RecordedRequest, call: number) => MockReply;

/** Records requests and answers them with a stateful handler. */
export class StatefulMock {
  readonly calls: RecordedRequest[] = [];
  readonly fetch: FetchLike;
  private readonly handler: MockHandler;

  constructor(handler: MockHandler) {
    this.handler = handler;
    this.fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const headers = new Headers(init?.headers);
      const body = typeof init?.body === "string" ? init.body : undefined;
      const signal = init?.signal ?? undefined;
      const request: RecordedRequest = {
        url,
        method: (init?.method ?? "GET").toUpperCase(),
        headers,
        body,
        signal,
      };
      this.calls.push(request);
      return this.handler(request, this.calls.length);
    };
  }

  /** Number of requests served so far. */
  get count(): number {
    return this.calls.length;
  }

  /** Paths of the served requests, in order. */
  get paths(): string[] {
    return this.calls.map((call) => call.url.pathname);
  }
}

/** JSON response with the given status and extra headers. */
export function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Empty response, e.g. `204 No Content` or `202 Accepted`. */
export function emptyResponse(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

/** Reply from a fixed script; the last entry repeats once the script runs out. */
export function scripted(replies: readonly MockReply[]): MockHandler {
  return (_request, call) => {
    const index = Math.min(call - 1, replies.length - 1);
    const reply = replies[index];
    if (reply === undefined) {
      throw new Error("scripted mock has no reply");
    }
    return reply;
  };
}

/** Never answers until the request signal aborts, then rejects like fetch does. */
export function hang(request: RecordedRequest): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = request.signal;
    if (signal === undefined) {
      throw new Error("hang() requires an abort signal");
    }
    if (signal.aborted) {
      reject(new DOMException("The operation was aborted.", "AbortError"));
      return;
    }
    signal.addEventListener(
      "abort",
      () => {
        reject(new DOMException("The operation was aborted.", "AbortError"));
      },
      { once: true }
    );
  });
}

/** Collect the rejection of a promise without throwing. */
export async function rejection(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof Error) {
      return error;
    }
    throw new Error("non-error rejection");
  }
  throw new Error("expected the promise to reject");
}

/** Resolve after the given number of milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
