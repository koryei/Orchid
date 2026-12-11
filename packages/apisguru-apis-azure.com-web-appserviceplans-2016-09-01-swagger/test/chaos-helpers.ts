import type { AppServicePlan, FetchLike } from "../src/client";

/** One request observed by the scripted mock. */
export interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

/** Shared state the responders can read and mutate. */
export interface MockState {
  readonly hits: Map<string, number>;
}

/** Everything a responder needs to decide what to answer. */
export interface ResponderContext {
  readonly url: URL;
  readonly init: RequestInit | undefined;
  readonly call: number;
  readonly state: MockState;
}

/** A scripted response, chosen by request order. */
export type Responder = (context: ResponderContext) => Response | Promise<Response>;

/** Scripted fetch plus the calls it observed. */
export interface MockHarness {
  readonly fetch: FetchLike;
  readonly calls: RecordedCall[];
  readonly state: MockState;
}

/**
 * Build a stateful mock fetch.
 *
 * The `n`-th request is answered by the `n`-th responder, and the last
 * responder repeats forever, so a script like `[rateLimited, outage, ok]`
 * models a flaky upstream that recovers.
 */
export function createMock(responders: readonly Responder[]): MockHarness {
  const calls: RecordedCall[] = [];
  const state: MockState = { hits: new Map<string, number>() };
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const key = `${init?.method ?? "GET"} ${url.pathname}`;
    state.hits.set(key, (state.hits.get(key) ?? 0) + 1);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    const call = calls.length;
    const responder = responders[Math.min(call - 1, responders.length - 1)];
    if (responder === undefined) {
      throw new Error("scripted mock has no responder");
    }
    return responder({ url, init, call, state });
  };
  return { fetch: fetchImpl, calls, state };
}

/** JSON response. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Bodyless response, e.g. 204 No Content. */
export function empty(status = 204): Response {
  return new Response(null, { status });
}

/** A 2xx response whose body is not valid JSON. */
export function malformedJson(status = 200): Response {
  return new Response('{"value": [1, 2', {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** 429 with an explicit Retry-After header (seconds, may be fractional). */
export function rateLimited(retryAfter: string): Response {
  return json({ code: 429, message: "rate limited" }, 429, { "Retry-After": retryAfter });
}

/** Transient outage (502/503/504). */
export function outage(status: number): Response {
  return json({ code: status, message: "transient outage" }, status);
}

/** Responder that never settles until the client aborts the request. */
export const hang: Responder = ({ init }) =>
  new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (signal === null || signal === undefined) {
      return;
    }
    signal.addEventListener("abort", () => {
      reject(new DOMException("The operation was aborted.", "AbortError"));
    });
  });

/** Responder that rejects like a dropped connection. */
export const networkFailure: Responder = () => Promise.reject(new TypeError("fetch failed"));

/** A small App Service plan payload. */
export const PLAN: AppServicePlan = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Web/serverfarms/plan",
  location: "East US",
  name: "plan",
  properties: { name: "plan", provisioningState: "Succeeded" },
  sku: { capacity: 1, name: "P1", tier: "Premium" },
};

/** FARM addressing parameters used across the chaos suites. */
export const FARM_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", name: "plan" } as const;
