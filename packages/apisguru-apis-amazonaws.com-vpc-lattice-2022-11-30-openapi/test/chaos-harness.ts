/**
 * Shared helpers for the stateful chaos mock suites.
 *
 * `mockFetch` records every request and delegates to a responder whose answer
 * may depend on the request index, which is how the chaos suites model a
 * server that throttles, flaps, hangs or returns garbage.
 */
import { VpcLatticeClient } from "../src/client";

/** One request observed by the mock transport. */
export interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

/** Decides the response for one request. */
export type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/** The mock transport plus everything it recorded. */
export interface MockTransport {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
}

/** Builds a `fetch` stand-in driven by `responder`. */
export function mockFetch(responder: Responder): MockTransport {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    const index = calls.length;
    calls.push(call);
    if (init?.signal?.aborted === true) {
      throw new Error("request aborted before dispatch");
    }
    return responder(call, index);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

/** A JSON response with an optional status and extra headers. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A 204 No Content response, as returned by deletes and puts. */
export function noContent(): Response {
  return new Response(null, { status: 204 });
}

/** A 200 response whose body is not valid JSON. */
export function malformedJson(status = 200): Response {
  return new Response('{"id": "svc-1", "broken":', {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** A transport that never resolves unless the request is aborted. */
export const hangingFetch = (async (
  _input: string | URL | Request,
  init?: RequestInit
): Promise<Response> => {
  const signal = init?.signal;
  if (signal?.aborted === true) {
    throw new Error("aborted");
  }
  return new Promise<Response>((_resolve, reject) => {
    signal?.addEventListener("abort", () => {
      reject(new Error("aborted"));
    });
  });
}) as typeof globalThis.fetch;

/** Captures the rejection of `fn` as an Error. */
export async function captureError(fn: () => Promise<unknown>): Promise<Error> {
  try {
    await fn();
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
  return new Error("expected a rejection");
}

/** A client wired to the mock transport with fast retry settings. */
export function chaosClient(transport: MockTransport, extra: { maxRetries?: number } = {}): VpcLatticeClient {
  return new VpcLatticeClient({
    fetch: transport.fetch,
    maxRetries: extra.maxRetries ?? 2,
  });
}
