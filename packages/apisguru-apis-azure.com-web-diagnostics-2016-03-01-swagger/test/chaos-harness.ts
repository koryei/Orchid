import type { FetchLike } from "../src/client";

/** One recorded request made through the stateful mock. */
export interface MockCall {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly signal: AbortSignal | undefined;
  readonly index: number;
}

/** Behaviour of the mock for a given request; can change on every call. */
export type MockResponder = (call: MockCall) => Response | Promise<Response>;

/** Stateful mock fetch: records every call and lets the responder react to the call count. */
export interface MockFetch {
  readonly fetch: FetchLike;
  readonly calls: MockCall[];
}

export function statefulFetch(responder: MockResponder): MockFetch {
  const calls: MockCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const call: MockCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      signal: init?.signal ?? undefined,
      index: calls.length,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: fetchImpl, calls };
}

export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A request that never settles on its own; it only rejects when the SDK aborts it. */
export function hangUntilAborted(call: MockCall): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = call.signal;
    if (!signal) {
      return;
    }
    if (signal.aborted) {
      reject(new Error("AbortError"));
      return;
    }
    signal.addEventListener("abort", () => reject(new Error("AbortError")), { once: true });
  });
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Live local HTTP mock whose behaviour can change per request. */
export interface ServedMock {
  readonly origin: string;
  readonly hits: () => number;
  readonly stop: () => void;
}

export function serveStateful(
  handler: (request: Request, index: number) => Response | Promise<Response>
): ServedMock {
  let hits = 0;
  const server = Bun.serve({
    port: 0,
    fetch: (request) => {
      const index = hits;
      hits += 1;
      return handler(request, index);
    },
  });
  return {
    origin: server.url.origin,
    hits: () => hits,
    stop: () => {
      server.stop(true);
    },
  };
}
